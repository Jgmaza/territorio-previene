// Ejecutar: node --test apps/web/tests/cola_campo.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { construirCola, motivoPrioridad, siguientePendiente } from "../lib/colaCampo.ts";

const inm = (id, zona, nivel, puntaje, vul = 0) => ({
  id_inmueble: id, id_zona: zona, nivel, puntaje,
  menores_5: vul, adultos_mayores: 0, personas_discapacidad: 0,
  barrio: "B", localidad: "L", tipo_amenaza: "inundacion", latitud: 11, longitud: -74.8,
  num_personas: 3, num_hogares: 1, factores_top: "", rank: 1,
});
const planByZona = { "ZI-01": { orden: 1 }, "ZD-01": { orden: 2 } };
const ids = (cola) => cola.map((c) => c.inmueble.id_inmueble);

test("solo entran críticos y altos", () => {
  const cola = construirCola(
    [inm("A", "ZI-01", "critico", 70), inm("B", "ZI-01", "medio", 30), inm("C", "ZI-01", "bajo", 5), inm("D", "ZI-01", "alto", 45)],
    planByZona, {},
  );
  assert.deepEqual(ids(cola), ["A", "D"]);
});

test("el orden de la zona en el plan manda sobre el puntaje", () => {
  const cola = construirCola([inm("X", "ZD-01", "critico", 90), inm("Y", "ZI-01", "critico", 60)], planByZona, {});
  assert.deepEqual(ids(cola), ["Y", "X"]);
});

test("en la misma zona: críticos, luego más vulnerables, luego puntaje", () => {
  const cola = construirCola(
    [
      inm("ALTO", "ZI-01", "alto", 54, 5),
      inm("CRIT_POCOS", "ZI-01", "critico", 80, 0),
      inm("CRIT_MUCHOS", "ZI-01", "critico", 60, 3),
      inm("CRIT_MUCHOS_MAS_PUNTAJE", "ZI-01", "critico", 65, 3),
    ],
    planByZona, {},
  );
  assert.deepEqual(ids(cola), ["CRIT_MUCHOS_MAS_PUNTAJE", "CRIT_MUCHOS", "CRIT_POCOS", "ALTO"]);
});

test("las visitas realizadas bajan al final; sin acceso sigue en la cola", () => {
  const cola = construirCola(
    [inm("A", "ZI-01", "critico", 80), inm("B", "ZI-01", "critico", 70), inm("C", "ZD-01", "alto", 41)],
    planByZona, { A: "realizada", B: "no_se_pudo" },
  );
  assert.deepEqual(ids(cola), ["B", "C", "A"]);
  assert.equal(siguientePendiente(cola, "B").inmueble.id_inmueble, "C");
  assert.equal(siguientePendiente(cola.filter((c) => c.estado === "realizada")), undefined);
});

test("zona sin plan va al final y el motivo lo explica", () => {
  const cola = construirCola([inm("Z", "ZX-99", "critico", 99, 2), inm("A", "ZI-01", "alto", 41)], planByZona, {});
  assert.deepEqual(ids(cola), ["A", "Z"]);
  assert.equal(motivoPrioridad(cola[1]), "zona prioridad 99 · 2 vulnerables");
});
