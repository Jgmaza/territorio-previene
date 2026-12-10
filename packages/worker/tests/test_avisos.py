"""Pruebas de avisos.py (disparo del despacho push, #68) contra un servidor falso (stdlib, sin red).

    python3 packages/worker/tests/test_avisos.py
"""
import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from avisos import AvisosError, despachar  # noqa: E402

SECRETO = "secreto-de-despacho-1234567890"


class Web(BaseHTTPRequestHandler):
    peticiones: list = []

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        Web.peticiones.append((self.path, dict(self.headers), self.rfile.read(n)))
        ok = self.headers.get("Authorization") == f"Bearer {SECRETO}"
        self.send_response(200 if ok else 401)
        self.end_headers()
        self.wfile.write(json.dumps({"enviados": 2, "nuevos": 2} if ok else {"error": "no autorizado"}).encode())

    def log_message(self, *a):
        pass


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), Web)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.srv.server_port}/api/push/despachar"

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        Web.peticiones = []

    def test_sin_configurar_no_hace_nada(self):
        self.assertIsNone(despachar({}))
        self.assertIsNone(despachar({"PUSH_DESPACHO_URL": self.url}))
        self.assertEqual(Web.peticiones, [])

    def test_despacha_con_secreto(self):
        r = despachar({"PUSH_DESPACHO_URL": self.url, "PUSH_DESPACHO_SECRETO": SECRETO})
        self.assertEqual(r, {"enviados": 2, "nuevos": 2})
        path, headers, cuerpo = Web.peticiones[0]
        self.assertEqual(path, "/api/push/despachar")
        self.assertEqual(headers["Authorization"], f"Bearer {SECRETO}")
        self.assertEqual(cuerpo, b"{}")

    def test_secreto_malo_da_error_con_pista_y_sin_secreto(self):
        with self.assertRaises(AvisosError) as e:
            despachar({"PUSH_DESPACHO_URL": self.url, "PUSH_DESPACHO_SECRETO": "otro-secreto-que-no-es-1234"})
        self.assertIn("401", str(e.exception))
        self.assertIn("PUSH_DESPACHO_SECRETO", str(e.exception))
        self.assertNotIn("otro-secreto", str(e.exception))

    def test_http_remoto_rechazado(self):
        with self.assertRaises(AvisosError):
            despachar({"PUSH_DESPACHO_URL": "http://ejemplo.com/api/push/despachar", "PUSH_DESPACHO_SECRETO": SECRETO})

    def test_ingest_registra_el_fallo_sin_tumbar_la_corrida(self):
        import ingest
        from unittest import mock
        fallos: list[str] = []
        with mock.patch.dict("os.environ", {"PUSH_DESPACHO_URL": "", "PUSH_DESPACHO_SECRETO": ""}):
            ingest._avisar(fallos)
        self.assertEqual(fallos, [])
        with mock.patch.dict("os.environ", {"PUSH_DESPACHO_URL": self.url, "PUSH_DESPACHO_SECRETO": "malo-malo-malo-malo"}):
            ingest._avisar(fallos)
        self.assertEqual(len(fallos), 1)
        self.assertTrue(fallos[0].startswith("push: "))

    def test_sin_conexion(self):
        with self.assertRaises(AvisosError) as e:
            despachar({"PUSH_DESPACHO_URL": "http://127.0.0.1:9/x", "PUSH_DESPACHO_SECRETO": SECRETO}, timeout=2)
        self.assertIn("sin conexión", str(e.exception))


if __name__ == "__main__":
    unittest.main()
