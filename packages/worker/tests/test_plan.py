"""python3 packages/worker/tests/test_plan.py"""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import plan as P  # noqa: E402

COSTOS = {P.COSTO_REUBICAR: 135_000_000, P.COSTO_MEJORAR: 28_000_000, P.COSTO_VISITA: 350_000}


def caso(medida, amenaza="inundacion", **inm):
    base_inm = {"distancia_cauce_m": "120", "distancia_vegetacion_m": "", "pendiente_terreno_pct": "5", "material_predominante": "Madera",
                "estado_estructural": "Malo", "tiene_alcantarillado": "True", "tiene_muro_contencion": "", "menores_5": "0",
                "adultos_mayores": "0", "personas_discapacidad": "0", "material_faltante": "False", "estado_estructural_faltante": "False",
                "nunca_visitado": "False", "nueva_sin_visita": "False"}
    r = {"id_inmueble": "INM-00001", "id_zona": "ZI-01", "barrio": "Centro", "tipo_amenaza": amenaza, "puntaje": "61.5", "nivel": "alto",
         "rank": "7", "medida": medida, "puntaje_despues": "44.2", "nivel_despues": "medio", "factores_top": "amenaza alta +20|a 30 m del cauce +9",
         "menores_5": "1", "adultos_mayores": "0", "personas_discapacidad": "0", "model_version": "ponderado-v1"}
    return P.construir_plan({**base_inm, **inm}, r, COSTOS)


def ids(p):
    return [a["id"] for a in p["acciones"]]


class PruebasPlan(unittest.TestCase):
    def test_mitigar_inundacion_con_reglas_por_condicion(self):
        p = caso("mitigar", distancia_cauce_m="30", tiene_alcantarillado="False")
        self.assertEqual(ids(p)[:3], ["mejoramiento", "cauce", "drenaje_predio"])
        self.assertEqual(p["costo_estimado_cop"], 28_000_000)
        self.assertTrue(all("costo_ref_cop" not in a and a["costo_nota"] for a in p["acciones"] if a["id"] == "cauce"), "obra colectiva sin costo inventado")
        self.assertNotIn("cauce", ids(caso("mitigar", distancia_cauce_m="120")))

    def test_deslizamiento_e_incendio(self):
        self.assertIn("muro", ids(caso("mitigar", "deslizamiento", tiene_muro_contencion="False")))
        self.assertNotIn("muro", ids(caso("mitigar", "deslizamiento", tiene_muro_contencion="True")))
        self.assertIn("drenaje_ladera", ids(caso("mitigar", "deslizamiento", pendiente_terreno_pct="40")))
        self.assertIn("cortafuego", ids(caso("mitigar", "incendio_forestal", distancia_vegetacion_m="10")))
        self.assertNotIn("cortafuego", ids(caso("mitigar", "incendio_forestal", distancia_vegetacion_m="200")))

    def test_reubicar_vigilar_comunicar(self):
        r = caso("reubicar")
        self.assertEqual((ids(r)[0], r["costo_estimado_cop"]), ("verificar_reubicar", 135_000_000))
        v = caso("vigilar", nueva_sin_visita="True")
        self.assertEqual((ids(v)[:2], v["costo_estimado_cop"]), (["visita", "ocupacion"], 350_000))
        c = caso("comunicar")
        self.assertEqual((ids(c), c["costo_estimado_cop"]), (["comunicar"], 0))
        self.assertNotIn("vulnerables", ids(c))

    def test_vulnerables_y_datos_faltantes(self):
        p = caso("mitigar", menores_5="2", material_faltante="True")
        self.assertIn("vulnerables", ids(p))
        self.assertIn("completar_datos", ids(p))

    def test_perfil_con_rasgos_del_caso_y_sin_datos_sensibles(self):
        p = caso("mitigar", distancia_cauce_m="30", tiene_muro_contencion="")
        self.assertEqual((p["perfil"]["material"], p["perfil"]["estado_estructural"], p["perfil"]["distancia_cauce_m"]), ("Madera", "malo", 30))
        self.assertIsNone(p["perfil"]["muro_contencion"])
        self.assertIn("perfil", P.contexto_llm(p))
        otro = caso("mitigar", material_predominante="Bahareque", estado_estructural="Regular")
        self.assertNotEqual(P.contexto_llm(p)["perfil"], P.contexto_llm(otro)["perfil"], "cada caso lleva su propio perfil")

    def test_forma_y_privacidad(self):
        p = caso("mitigar")
        self.assertEqual((p["prioridad"], p["narrativa_origen"]), ("alta", "plantilla"))
        self.assertEqual(p["por_que"], ["amenaza alta +20", "a 30 m del cauce +9"])
        txt = json.dumps(p)
        for prohibido in ("direccion", "predial", "avaluo", "latitud"):
            self.assertNotIn(prohibido, txt)
        self.assertEqual(P.contexto_llm(p).keys() & {"narrativa", "generado_en"}, set())

    def test_narrativa_valida(self):
        p = caso("mitigar")
        bueno = ("Su vivienda de madera en el barrio Centro tiene nivel alto por la amenaza y por estar a 30 m del cauce; se mejorará la "
                 "estructura con un costo de referencia de 28 millones y se espera bajar a 44.2 puntos.")
        self.assertEqual(P.narrativa_valida(bueno, p), (True, ""))
        self.assertEqual(P.narrativa_valida(bueno.replace("28 millones", "90 millones"), p)[1][:23], "cifras_no_verificadas:9")
        self.assertEqual(P.narrativa_valida("Su vivienda de madera en el barrio Centro bajaría a 44,2 puntos tras mejorar la estructura.", p)[0], True, "coma decimal equivale a punto")
        self.assertEqual(P.narrativa_valida("Su vivienda necesita mejoras para reducir el riesgo que tiene hoy; se aplicará el plan y se espera bajar a 44.2 puntos.", p)[1], "generica")
        self.assertFalse(P.narrativa_valida("Llame al 3001234567 para más información sobre su caso de riesgo.", p)[0])
        self.assertEqual(P.narrativa_valida("Mira https://x.co " + "a" * 60, p)[1], "contiene_enlace")
        self.assertEqual(P.narrativa_valida("corto", p)[1], "largo_fuera_de_rango")


if __name__ == "__main__":
    unittest.main()
