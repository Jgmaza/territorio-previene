"""Pruebas de persistir.py contra un servidor PostgREST falso (stdlib, sin red ni Supabase real).

    python3 packages/worker/tests/test_persistir.py
"""
import json
import sys
import threading
import unittest
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bd import BDError, Supabase  # noqa: E402
from persistir import _uids, persistir, persistir_planes  # noqa: E402

KEY = "service-key-secreta"
LLUVIA = {
    "generado_en": "2026-12-10T03:59:37+00:00", "retraso_horas": 23.2, "tiempo_real": False, "nota": "n",
    "fuente": {"dataset": "s54a-sgyg"}, "consulta": {"horas": 24}, "ultima_observacion_dataset": "2026-12-08T23:50",
    "estaciones": [{"codigo": "E1", "nombre": "Uno", "latitud": 10.9, "longitud": -74.8, "ultima_observacion": "2026-12-08T23:50",
                    "mm_1h": 1, "mm_3h": 2, "mm_24h": 3, "mm_1h_max_24h": 22, "serie_10min": [[1, 2]]}],
}
ZONAS = {
    "generado_en": "2026-12-10T03:59:37+00:00", "retraso_horas": 23.2, "tiempo_real": False,
    "zonas": [
        {"id_zona": "ZI-01", "tipo_amenaza": "inundacion", "estacion_ideam": "E1", "estacion_nombre": "Uno", "distancia_km": 1.0,
         "umbral_mm_h": 20, "mm_1h": 1, "mm_1h_max_24h": 22, "ratio_umbral": 1.1, "estado": "sobre_umbral",
         "ultima_observacion": "2026-12-08T23:50"},
        {"id_zona": "ZI-02", "tipo_amenaza": "inundacion", "estacion_ideam": "E1", "estacion_nombre": "Uno", "distancia_km": 2.0,
         "umbral_mm_h": 25, "mm_1h": 0, "mm_1h_max_24h": 0, "ratio_umbral": 0, "estado": "normal", "ultima_observacion": "2026-12-08T23:50"},
        {"id_zona": "ZF-01", "tipo_amenaza": "incendio_forestal", "estacion_ideam": "E1", "estacion_nombre": "Uno", "distancia_km": 3.0,
         "umbral_mm_h": None, "mm_1h": 0, "mm_1h_max_24h": 0, "ratio_umbral": None, "estado": "sin_umbral", "ultima_observacion": None},
    ],
}
EV = {"fecha": "2026-12-05", "municipio": "SOLEDAD", "evento": "INUNDACION", "amenaza_reto": "inundacion", "personas": 10,
      "familias": 3, "viviendas_destruidas": 0, "viviendas_averiadas": 1, "fallecidos": 0, "dataset": "2343-nuqp"}
UNGRD = {
    "generado_en": "2026-12-10T03:59:42+00:00", "nota": "n", "fuentes": [],
    "agregados": {"total": {"n": 3, "personas": 20, "familias": 6}, "por_amenaza_reto": {"inundacion": {"n": 3, "personas": 20, "familias": 6}},
                  "por_evento": {}, "por_anio": {"2026": {"n": 3}}, "barranquilla_por_evento": {}},
    "eventos": [EV, dict(EV), {**EV, "fecha": "2025-01-01", "municipio": "MALAMBO"}],  # dos idénticos + uno histórico
}


class Falso(BaseHTTPRequestHandler):
    peticiones: list = []
    falla_en: str | None = None

    def _atender(self):
        n = int(self.headers.get("Content-Length") or 0)
        cuerpo = json.loads(self.rfile.read(n) or "null")
        Falso.peticiones.append((self.command, self.path, dict(self.headers), cuerpo))
        if Falso.falla_en and f"/{Falso.falla_en}" in self.path:
            self.send_response(409)
            self.end_headers()
            self.wfile.write(json.dumps({"code": "23503", "message": "violates foreign key"}).encode())
            return
        self.send_response(201 if self.command == "POST" else 204)
        self.end_headers()

    do_POST = do_PATCH = _atender

    def log_message(self, *a):
        pass


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), Falso)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.db = Supabase(f"http://127.0.0.1:{cls.srv.server_port}", KEY)

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        Falso.peticiones, Falso.falla_en = [], None
        import tempfile
        self.out = Path(tempfile.mkdtemp())
        for n, d in (("lluvia_ideam", LLUVIA), ("lluvia_zonas", ZONAS), ("ungrd_atlantico", UNGRD)):
            (self.out / f"{n}.json").write_text(json.dumps(d))

    def tablas(self):
        return [(m, p.split("/rest/v1/")[1].split("?")[0]) for m, p, *_ in Falso.peticiones]

    def test_lluvia_orden_y_alertas(self):
        res, fallos = persistir(self.out, "lluvia", self.db)
        self.assertEqual(fallos, [])
        self.assertEqual(res["lluvia"]["incidentes"], 1)  # solo ZI-01; normal y sin_umbral no alertan
        self.assertEqual(self.tablas(), [
            ("POST", "ingest_run"), ("POST", "lluvia_estacion"), ("POST", "lluvia_zona"),
            ("PATCH", "ingest_run"), ("PATCH", "incidente_potencial"), ("POST", "incidente_potencial")])
        run = Falso.peticiones[0][3][0]
        self.assertFalse(run["ok"])  # entra incompleta...
        self.assertEqual(Falso.peticiones[3][3], {"ok": True})  # ...y solo se cierra al final
        inc = Falso.peticiones[5][3][0]
        self.assertEqual((inc["tipo"], inc["severidad"], inc["id_zona"]), ("alerta_lluvia", "sobre_umbral", "ZI-01"))
        self.assertIn("23.2 h de retraso", inc["titulo"])  # no presenta un dato de ayer como actual
        self.assertTrue(inc["iniciado_en"].endswith("-05:00"))
        self.assertEqual(inc["ingest_run_id"], run["id"])

    def test_headers_con_clave(self):
        persistir(self.out, "lluvia", self.db)
        h = {k.lower(): v for k, v in Falso.peticiones[0][2].items()}
        self.assertEqual(h["authorization"], f"Bearer {KEY}")
        self.assertEqual(h["apikey"], KEY)

    def test_ungrd_eventos_identicos_y_vigencia(self):
        res, fallos = persistir(self.out, "ungrd", self.db)
        self.assertEqual(fallos, [])
        ev = next(c for m, p, h, c in Falso.peticiones if p.endswith("/ungrd_evento"))
        self.assertEqual(len({e["evento_uid"] for e in ev}), 3)  # los dos idénticos no se pisan
        self.assertEqual(res["ungrd"]["incidentes"], 2)  # los de 2026-12-05 sí; el de 2025 es histórico
        parche = next(c for m, p, h, c in Falso.peticiones if m == "PATCH" and "incidente_potencial" in p)
        self.assertEqual(parche, {"vigente": False})

    def test_uids_estables(self):
        self.assertEqual(_uids(UNGRD["eventos"]), _uids(json.loads(json.dumps(UNGRD["eventos"]))))

    def test_fallo_de_bd_deja_corrida_incompleta_y_no_toca_json(self):
        Falso.falla_en = "lluvia_zona"
        res, fallos = persistir(self.out, "all", self.db)
        self.assertIn("lluvia", fallos[0])
        self.assertIn("zonas", fallos[0])  # la pista sobre sembrar zonas
        self.assertNotIn(KEY, " ".join(fallos))
        cierres = [c for m, p, h, c in Falso.peticiones if m == "PATCH" and "ingest_run" in p]
        self.assertEqual(len(cierres), 1)  # solo cerró UNGRD; la corrida de lluvia quedó ok=false
        self.assertIn("ungrd", res)  # la otra fuente siguió
        self.assertTrue((self.out / "lluvia_ideam.json").exists())

    def test_planes_upsert_por_llave(self):
        plan = {"id_inmueble": "INM-00001", "id_zona": "ZI-01", "model_version": "ponderado-v1", "prioridad": "alta", "medida": "mitigar",
                "nivel": "alto", "puntaje": 61.5, "puntaje_despues": 44.2, "acciones": [], "costo_estimado_cop": 28000000, "por_que": [],
                "narrativa": "t", "narrativa_origen": "plantilla", "generado_en": "2026-12-10T00:00:00+00:00"}
        ruta = self.out / "planes_inmueble.json"
        ruta.write_text(json.dumps({"planes": {"INM-00001": plan}}))
        self.assertEqual(persistir_planes(self.db, ruta), 1)
        m, p, h, c = Falso.peticiones[0]
        self.assertIn("plan_inmueble?on_conflict=id_inmueble%2Cmodel_version", p)
        self.assertIn("merge-duplicates", {k.lower(): v for k, v in h.items()}["prefer"])
        self.assertEqual(c[0]["id_inmueble"], "INM-00001")

    def test_falta_json(self):
        (self.out / "lluvia_zonas.json").unlink()
        _, fallos = persistir(self.out, "lluvia", self.db)
        self.assertIn("faltan", fallos[0])
        self.assertEqual(Falso.peticiones, [])

    def test_validaciones_cliente(self):
        with self.assertRaises(BDError):
            Supabase("http://ejemplo.com", KEY)  # http remoto: no
        with self.assertRaises(BDError):
            Supabase.desde_env({})
        with self.assertRaises(BDError):
            self.db.actualizar("zona", {}, {"x": 1})  # PATCH sin filtro borraría todo


if __name__ == "__main__":
    unittest.main()
