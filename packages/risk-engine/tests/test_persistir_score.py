"""Pruebas de persistir_score.py contra un servidor PostgREST falso (stdlib, sin red ni Supabase real).

    python packages/risk-engine/tests/test_persistir_score.py
"""
import json
import shutil
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from persistir_score import PREFIJO_NOTA, BDError, Supabase, huella, persistir_score  # noqa: E402

KEY = "service-key-secreta"
DERIVED = Path(__file__).resolve().parents[3] / "data" / "derived"


class Falso(BaseHTTPRequestHandler):
    peticiones: list = []
    actual: list = []          # respuesta de GET model_run?is_current=eq.true
    falla_en: str | None = None

    def _atender(self):
        n = int(self.headers.get("Content-Length") or 0)
        cuerpo = json.loads(self.rfile.read(n) or "null")
        u = urlparse(self.path)
        Falso.peticiones.append((self.command, u.path, parse_qs(u.query), dict(self.headers), cuerpo))
        if Falso.falla_en and u.path.endswith("/" + Falso.falla_en):
            self.send_response(400)
            self.end_headers()
            self.wfile.write(json.dumps({"code": "23502", "message": "null value"}).encode())
            return
        if self.command == "GET":
            self._json(200, Falso.actual)
        elif u.path.endswith("/rpc/publicar_model_run"):
            self._json(200, {"model_run_id": cuerpo["p_id"], "riesgo_inmueble": 1, "plan_zona": 1})
        else:
            self.send_response(201 if self.command == "POST" else 204)
            self.end_headers()

    def _json(self, code, data):
        raw = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    do_GET = do_POST = do_PATCH = do_DELETE = _atender

    def log_message(self, *a):
        pass


class PersistirScore(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), Falso)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.db = Supabase(f"http://127.0.0.1:{cls.srv.server_port}", KEY)

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        Falso.peticiones, Falso.actual, Falso.falla_en = [], [], None

    def _llamadas(self):
        return [(m, p.rsplit("/v1/", 1)[1]) for m, p, *_ in Falso.peticiones]

    def test_publica_en_orden_y_cierra_con_rpc(self):
        res = persistir_score(DERIVED, self.db)
        self.assertFalse(res["omitido"])
        self.assertEqual((res["riesgo"], res["plan"]), (910, 14))
        self.assertEqual(self._llamadas(), [
            ("GET", "model_run"), ("POST", "model_run"),
            ("POST", "riesgo_inmueble"), ("POST", "riesgo_inmueble"),  # 910 filas en lotes de 500
            ("POST", "plan_zona"), ("POST", "rpc/publicar_model_run")])
        run = Falso.peticiones[1][4][0]
        self.assertFalse(run["is_current"])
        self.assertEqual(run["model_version"], "ponderado-v1")
        self.assertEqual(run["source_note"], PREFIJO_NOTA + huella(DERIVED))
        self.assertEqual(run["indicadores"]["inmuebles_por_nivel"]["critico"], 64)
        self.assertEqual(Falso.peticiones[-1][4], {"p_id": run["id"]})

    def test_filas_tipadas_sin_model_version(self):
        persistir_score(DERIVED, self.db)
        fila = Falso.peticiones[2][4][0]
        self.assertNotIn("model_version", fila)
        self.assertIsInstance(fila["puntaje"], float)
        self.assertIsInstance(fila["rank"], int)
        plan = Falso.peticiones[4][4][0]
        self.assertIsInstance(plan["orden"], int)
        self.assertEqual({r["model_run_id"] for r in Falso.peticiones[2][4]}, {Falso.peticiones[1][4][0]["id"]})

    def test_omite_si_el_run_actual_tiene_la_misma_huella(self):
        Falso.actual = [{"id": "run-viejo", "source_note": PREFIJO_NOTA + huella(DERIVED)}]
        res = persistir_score(DERIVED, self.db)
        self.assertEqual(res, {"model_run_id": "run-viejo", "riesgo": 0, "plan": 0, "omitido": True})
        self.assertEqual(self._llamadas(), [("GET", "model_run")])

    def test_forzar_publica_aunque_la_huella_sea_igual(self):
        Falso.actual = [{"id": "run-viejo", "source_note": PREFIJO_NOTA + huella(DERIVED)}]
        self.assertFalse(persistir_score(DERIVED, self.db, forzar=True)["omitido"])
        self.assertEqual(self._llamadas()[-1], ("POST", "rpc/publicar_model_run"))

    def test_huella_distinta_publica(self):
        Falso.actual = [{"id": "run-viejo", "source_note": PREFIJO_NOTA + "otra"}]
        self.assertFalse(persistir_score(DERIVED, self.db)["omitido"])

    def test_fallo_borra_el_run_a_medias_y_no_publica(self):
        Falso.falla_en = "plan_zona"
        with self.assertRaises(BDError) as ctx:
            persistir_score(DERIVED, self.db)
        llamadas = self._llamadas()
        self.assertNotIn(("POST", "rpc/publicar_model_run"), llamadas)
        self.assertEqual(llamadas[-1], ("DELETE", "model_run"))
        rid = Falso.peticiones[1][4][0]["id"]
        self.assertEqual(Falso.peticiones[-1][2], {"id": [f"eq.{rid}"], "is_current": ["eq.false"]})
        self.assertNotIn(KEY, str(ctx.exception))

    def test_cabeceras_con_service_key(self):
        persistir_score(DERIVED, self.db)
        for *_, headers, _c in Falso.peticiones:
            h = {k.lower(): v for k, v in headers.items()}
            self.assertEqual(h["apikey"], KEY)
            self.assertEqual(h["authorization"], f"Bearer {KEY}")

    def test_huella_cambia_con_los_archivos(self):
        tmp = Path(tempfile.mkdtemp())
        try:
            for f in ("riesgo_inmuebles.csv", "plan_zonas.csv", "score_meta.json"):
                shutil.copy(DERIVED / f, tmp / f)
            self.assertEqual(huella(tmp), huella(DERIVED))
            (tmp / "score_meta.json").write_text("{}", encoding="utf-8")
            self.assertNotEqual(huella(tmp), huella(DERIVED))
        finally:
            shutil.rmtree(tmp)

    def test_cliente_no_permite_borrar_sin_filtros(self):
        with self.assertRaises(BDError):
            self.db.borrar("model_run", {})


if __name__ == "__main__":
    unittest.main(verbosity=2)
