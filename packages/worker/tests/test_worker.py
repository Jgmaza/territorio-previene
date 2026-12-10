"""python3 packages/worker/tests/test_worker.py  (Fabric falso en localhost; no toca red ni BD)"""
import json
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fabric  # noqa: E402
import worker as W  # noqa: E402
from cola import Cola  # noqa: E402


class FabricFalso(BaseHTTPRequestHandler):
    modo = "bien"
    llamadas: list = []
    ultimo: dict = {}

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        cuerpo = json.loads(self.rfile.read(n))
        plan = json.loads(cuerpo["messages"][1]["content"])
        FabricFalso.llamadas.append(plan["id_inmueble"])
        FabricFalso.ultimo = plan
        if FabricFalso.modo == "503":
            self.send_response(503); self.end_headers(); return
        texto = (f"Su vivienda de {plan['perfil']['material'].lower()} en el barrio {plan['barrio']} tiene nivel {plan['nivel']} con "
                 f"{plan['puntaje']} puntos y la medida es {plan['medida']}. Se espera bajar a {plan['puntaje_despues']} puntos tras aplicarla.")
        if FabricFalso.modo == "generica":
            texto = f"Se recomienda aplicar la medida {plan['medida']} para reducir el riesgo; se espera bajar a {plan['puntaje_despues']} puntos."
        if FabricFalso.modo == "inventa":
            texto += " Costará 999 millones."
        body = {"model": "qwen4-mtp", "choices": [{"finish_reason": "length" if FabricFalso.modo == "corta" else "stop",
                "message": {"content": f"<think>razono</think>{texto}", "reasoning_content": "SECRETO"}}]}
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def log_message(self, *a):
        pass


def insumos(n_crit=2, n_alto=1, n_bajo=2):
    riesgo, inm = [], {}
    for i, nivel in enumerate(["critico"] * n_crit + ["alto"] * n_alto + ["bajo"] * n_bajo):
        id_ = f"INM-{i + 1:05d}"
        zona = "ZI-01" if i % 2 == 0 else "ZI-02"
        riesgo.append({"id_inmueble": id_, "id_zona": zona, "barrio": "Centro", "tipo_amenaza": "inundacion", "puntaje": "70.5",
                       "nivel": nivel, "rank": str(i + 1), "medida": "mitigar" if nivel != "bajo" else "comunicar",
                       "puntaje_despues": "50.1", "nivel_despues": "medio", "factores_top": "amenaza alta +20", "menores_5": "0",
                       "adultos_mayores": "0", "personas_discapacidad": "0", "model_version": "ponderado-v1"})
        inm[id_] = {"distancia_cauce_m": "20", "tiene_alcantarillado": "True", "material_predominante": "Madera", "estado_estructural": "Malo"}
    return {"riesgo": riesgo, "inmuebles": inm, "costos": {"Mejoramiento estructural de vivienda": 28_000_000}}


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), FabricFalso)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.cfg = {"url": f"http://127.0.0.1:{cls.srv.server_port}/v1/chat/completions", "token": "t0ken-secreto", "model": None,
                   "timeout": 5, "max_tokens": 100, "apagado": False}

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        FabricFalso.modo, FabricFalso.llamadas = "bien", []
        self.cola = Cola(":memory:")
        self.out = Path(tempfile.mkdtemp())
        self.log = lambda *_: None

    def correr(self, **kw):
        W.encolar_planes(self.cola, insumos(), {})
        return W.procesar(self.cola, cfg=self.cfg, log=self.log, **kw)

    def planes(self):
        W.exportar(self.cola, self.out, {})
        return json.loads((self.out / "planes_inmueble.json").read_text())

    def test_narrativa_solo_para_criticos_y_altos_y_sin_razonamiento(self):
        res = self.correr()
        self.assertEqual(res, {"procesadas": 5, "hechas": 5, "falladas": 0})
        self.assertEqual(sorted(FabricFalso.llamadas), ["INM-00001", "INM-00002", "INM-00003"], "los bajos no gastan llamada")
        d = self.planes()
        self.assertEqual(d["con_narrativa_qvac"], 3)
        p = d["planes"]["INM-00001"]
        self.assertEqual(p["narrativa_origen"], "qvac-fabric")
        self.assertNotIn("razono", p["narrativa"])
        self.assertNotIn("SECRETO", json.dumps(d))
        self.assertEqual(d["planes"]["INM-00004"]["narrativa_origen"], "plantilla")

    def test_cifra_inventada_se_descarta_y_queda_plantilla(self):
        FabricFalso.modo = "inventa"
        res = self.correr()
        self.assertEqual(res["falladas"], 3)
        p = self.planes()["planes"]["INM-00001"]
        self.assertEqual(p["narrativa_origen"], "plantilla")
        self.assertIn("cifras_no_verificadas", p["narrativa_descartada"])
        self.assertNotIn("999", p["narrativa"])
        self.assertEqual(self.cola.resumen()["pendiente"], 3, "se reintentará más tarde")
        self.assertEqual(self.planes()["total"], 5, "el plan base de todos sigue disponible")

    def test_texto_generico_se_descarta(self):
        FabricFalso.modo = "generica"
        self.correr()
        p = self.planes()["planes"]["INM-00001"]
        self.assertEqual((p["narrativa_origen"], p["narrativa_descartada"]), ("plantilla", "generica"))

    def test_el_llm_recibe_el_perfil_de_cada_caso(self):
        self.correr()
        self.assertIn("perfil", FabricFalso.ultimo)
        self.assertEqual(FabricFalso.ultimo["perfil"]["material"], "Madera")

    def test_fabric_caido_no_pierde_planes_base(self):
        FabricFalso.modo = "503"
        self.correr()
        self.assertEqual(self.cola.resumen(), {"hecho": 2, "pendiente": 3})
        self.assertEqual(self.planes()["total"], 5)

    def test_respuesta_cortada_se_rechaza(self):
        FabricFalso.modo = "corta"
        self.correr()
        self.assertEqual(self.planes()["con_narrativa_qvac"], 0)

    def test_sin_llm_no_llama_a_fabric(self):
        W.encolar_planes(self.cola, insumos(), {})
        W.procesar(self.cola, usar_llm=False, cfg=self.cfg, log=self.log)
        self.assertEqual(FabricFalso.llamadas, [])
        self.assertEqual(self.cola.resumen(), {"hecho": 5})

    def test_idempotente_y_reanuda_la_narrativa_pendiente(self):
        FabricFalso.modo = "503"
        self.correr()
        FabricFalso.modo, FabricFalso.llamadas = "bien", []
        self.assertEqual(W.encolar_planes(self.cola, insumos(), {})["igual"], 5)
        self.cola.db.execute("UPDATE tarea SET disponible_en=0")  # pasa el tiempo de espera
        W.procesar(self.cola, cfg=self.cfg, log=self.log)
        self.assertEqual(self.planes()["con_narrativa_qvac"], 3)
        self.assertEqual(len(FabricFalso.llamadas), 3, "no se rehicieron los planes base")
        FabricFalso.llamadas.clear()
        W.encolar_planes(self.cola, insumos(), {})
        W.procesar(self.cola, cfg=self.cfg, log=self.log)
        self.assertEqual(FabricFalso.llamadas, [], "nada cambió: nada que rehacer")

    def test_prioridad_lluvia_y_alerta_en_el_export(self):
        W.encolar_planes(self.cola, insumos(n_crit=0, n_alto=2, n_bajo=2), {"ZI-02": "sobre_umbral", "ZI-01": "normal"})
        primero = self.cola.db.execute("SELECT clave FROM tarea ORDER BY prioridad, id LIMIT 1").fetchone()["clave"]
        self.assertEqual(primero, "plan:INM-00002", "el alto de la zona con lluvia sobre el umbral va primero")
        W.procesar(self.cola, usar_llm=False, log=self.log)
        W.exportar(self.cola, self.out, {"ZI-02": "sobre_umbral", "ZI-01": "normal"})
        d = json.loads((self.out / "planes_inmueble.json").read_text())["planes"]
        self.assertEqual((d["INM-00002"]["alerta_lluvia"], d["INM-00001"]["alerta_lluvia"]), ("sobre_umbral", None))

    def test_payload_de_la_cola_sin_datos_sensibles(self):
        W.encolar_planes(self.cola, insumos(), {})
        crudo = " ".join(r["payload"] for r in self.cola.db.execute("SELECT payload FROM tarea"))
        for p in ("direccion", "predial", "avaluo", "latitud", "longitud"):
            self.assertNotIn(p, crudo)

    def test_cliente_fabric_errores_claros_y_sin_token_en_mensajes(self):
        self.assertEqual(self._motivo({**self.cfg, "token": "", "url": "https://64.226.114.64/v1/chat/completions"}), "sin_token")
        self.assertEqual(self._motivo({**self.cfg, "apagado": True}), "desactivado")
        FabricFalso.modo = "503"
        self.assertEqual(self._motivo(self.cfg), "http_503")

    def _motivo(self, cfg):
        try:
            fabric.preguntar("s", json.dumps({"id_inmueble": "INM-1"}), cfg)
        except fabric.FabricError as e:
            self.assertNotIn(cfg["token"] or "-", str(e))
            return e.motivo


if __name__ == "__main__":
    unittest.main()
