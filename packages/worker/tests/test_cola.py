"""python3 packages/worker/tests/test_cola.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cola import Cola  # noqa: E402


class PruebasCola(unittest.TestCase):
    def setUp(self):
        self.c = Cola(":memory:")

    def test_prioridad_y_orden(self):
        self.c.encolar("t", "a", {"x": 1}, prioridad=40, ahora=0)
        self.c.encolar("t", "b", {"x": 2}, prioridad=10, ahora=0)
        self.c.encolar("t", "c", {"x": 3}, prioridad=10, ahora=0)
        orden = [self.c.reclamar(ahora=1)["clave"] for _ in range(3)]
        self.assertEqual(orden, ["b", "c", "a"])  # menor número primero; empate por orden de llegada
        self.assertIsNone(self.c.reclamar(ahora=1))

    def test_idempotencia(self):
        self.assertEqual(self.c.encolar("t", "a", {"x": 1}, ahora=0), "nueva")
        self.assertEqual(self.c.encolar("t", "a", {"x": 1}, ahora=0), "igual")
        t = self.c.reclamar(ahora=1)
        self.assertEqual(self.c.encolar("t", "a", {"x": 1}, ahora=1), "en_proceso")
        self.c.completar(t["id"])
        self.assertEqual(self.c.encolar("t", "a", {"x": 1}, ahora=2), "igual")  # hecho y sin cambios: no se rehace
        self.assertIsNone(self.c.reclamar(ahora=3))
        self.assertEqual(self.c.encolar("t", "a", {"x": 2}, ahora=4), "cambiada")  # cambió el insumo: se rehace
        self.assertEqual(self.c.reclamar(ahora=5)["payload"], {"x": 2})

    def test_prioridad_solo_sube_si_no_cambio(self):
        self.c.encolar("t", "a", {"x": 1}, prioridad=40, ahora=0)
        self.c.encolar("t", "a", {"x": 1}, prioridad=10, ahora=0)  # llegó una alerta de lluvia
        self.c.encolar("t", "a", {"x": 1}, prioridad=40, ahora=0)  # y no se degrada
        self.assertEqual(self.c.reclamar(ahora=1)["prioridad"], 10)

    def test_reintentos_con_espera_creciente_y_muerte(self):
        self.c.encolar("t", "a", {}, max_intentos=3, ahora=0)
        esperas = []
        ahora = 0
        for _ in range(3):
            t = self.c.reclamar(ahora=ahora)
            self.assertIsNotNone(t)
            estado = self.c.fallar(t["id"], "boom", ahora=ahora)
            if estado == "pendiente":
                fila = self.c.db.execute("SELECT disponible_en FROM tarea").fetchone()
                esperas.append(fila["disponible_en"] - ahora)
                self.assertIsNone(self.c.reclamar(ahora=ahora + 1), "aún en espera")
                ahora = fila["disponible_en"]
        self.assertEqual(estado, "muerto")
        self.assertEqual(esperas, [30, 60])
        self.assertEqual(self.c.resumen(), {"muerto": 1})
        self.assertEqual(self.c.reintentar_muertas(), 1)
        self.assertIsNotNone(self.c.reclamar(ahora=ahora))

    def test_arriendo_vencido_recupera_tarea_de_worker_caido(self):
        self.c.encolar("t", "a", {}, ahora=0)
        self.assertIsNotNone(self.c.reclamar(ahora=0, arriendo_s=100))
        self.assertIsNone(self.c.reclamar(ahora=50), "sigue arrendada")
        self.assertIsNotNone(self.c.reclamar(ahora=101), "el worker murió: se retoma")

    def test_resultado_parcial_sobrevive_a_fallo(self):
        self.c.encolar("t", "a", {}, ahora=0)
        t = self.c.reclamar(ahora=0)
        self.c.guardar_resultado(t["id"], {"base": True})
        self.c.fallar(t["id"], "x", ahora=0)
        self.assertEqual(self.c.resultados("t"), [{"base": True}])
        self.assertEqual(self.c.reclamar(ahora=1000)["resultado"], {"base": True})

    def test_insumo_cambiado_descarta_el_resultado_viejo(self):
        self.c.encolar("t", "a", {"x": 1}, ahora=0)
        t = self.c.reclamar(ahora=0)
        self.c.guardar_resultado(t["id"], {"viejo": True})
        self.c.completar(t["id"])
        self.c.encolar("t", "a", {"x": 2}, ahora=1)
        self.assertEqual(self.c.resultados("t"), [], "un plan hecho con el insumo anterior no puede seguir sirviendo")
        self.assertIsNone(self.c.reclamar(ahora=2)["resultado"])

    def test_persistencia_en_archivo(self):
        import tempfile
        ruta = Path(tempfile.mkdtemp()) / "sub" / "c.sqlite"
        a = Cola(ruta)
        a.encolar("t", "k", {"v": 1}, ahora=0)
        a.cerrar()
        self.assertEqual(Cola(ruta).resumen(), {"pendiente": 1})


if __name__ == "__main__":
    unittest.main()
