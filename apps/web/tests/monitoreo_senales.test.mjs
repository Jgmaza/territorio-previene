// Ejecutar: node --test apps/web/tests/monitoreo_senales.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { badgeZona, etiquetaSenal, nivelSenal, senalesDesdeWorker } from "../lib/senales.ts";

const lluvia = JSON.parse(
  readFileSync(new URL("../../../data/raw/ingest/lluvia_zonas.json", import.meta.url), "utf8"),
);
const planCsv = readFileSync(new URL("../public/data/plan_zonas.csv", import.meta.url), "utf8");

test("contrato de columnas: la tabla de monitoreo usa campos reales de plan_zonas", () => {
  const cabecera = planCsv.split(/\r?\n/)[0].split(",");
  for (const col of [
    "id_zona", "tipo_amenaza", "orden", "medida", "puntaje_promedio", "n_criticos",
    "costo_plan_cop", "costo_no_actuar_cop",
  ]) {
    assert.ok(cabecera.includes(col), `falta ${col} en plan_zonas.csv`);
  }
});

test("señales desde lluvia_zonas.json del worker: una por zona con estado conocido", () => {
  const s = senalesDesdeWorker(lluvia);
  assert.equal(Object.keys(s.zonas).length, lluvia.zonas.length);
  assert.equal(s.tiempo_real, lluvia.tiempo_real);
  assert.equal(s.retraso_horas, lluvia.retraso_horas);
  for (const z of Object.values(s.zonas)) {
    assert.ok(["sobre_umbral", "vigilancia", "normal", "sin_umbral", "sin_dato"].includes(z.lluvia));
    assert.equal(z.incidentes, 0);
  }
});

test("incidentes vigentes suman por zona, aunque la zona no tenga estación", () => {
  const s = senalesDesdeWorker(
    { zonas: [{ id_zona: "ZI-01", estado: "normal", mm_1h_max_24h: 2, umbral_mm_h: 40 }] },
    [{ id_zona: "ZI-01" }, { id_zona: "ZI-01" }, { id_zona: "ZF-09" }, { id_zona: null }],
  );
  assert.equal(s.zonas["ZI-01"].incidentes, 2);
  assert.equal(s.zonas["ZF-09"].incidentes, 1);
  assert.equal(s.zonas["ZF-09"].lluvia, "sin_dato");
  assert.equal(etiquetaSenal(s.zonas["ZI-01"]), "Lluvia normal · 2 incidentes");
});

test("nivel de señal: incidente o sobre umbral = alerta", () => {
  const base = { mm_1h_max: 0, umbral_mm_h: 35, incidentes: 0 };
  assert.equal(nivelSenal({ ...base, lluvia: "sobre_umbral" }), "alerta");
  assert.equal(nivelSenal({ ...base, lluvia: "normal", incidentes: 1 }), "alerta");
  assert.equal(nivelSenal({ ...base, lluvia: "vigilancia" }), "vigilancia");
  assert.equal(nivelSenal({ ...base, lluvia: "sin_umbral" }), "normal");
  assert.equal(nivelSenal(undefined), "sin_dato");
  assert.equal(senalesDesdeWorker({ zonas: [{ id_zona: "X", estado: "inventado" }] }).zonas.X.lluvia, "sin_dato");
});

test("badge del mapa: señal en alerta primero, luego críticos, luego vigilancia", () => {
  const normal = { lluvia: "normal", mm_1h_max: 0, umbral_mm_h: 35, incidentes: 0 };
  assert.deepEqual(badgeZona(3, { ...normal, lluvia: "sobre_umbral" }), { tono: "alerta", texto: "Lluvia" });
  assert.deepEqual(badgeZona(3, normal), { tono: "alerta", texto: "3 críticos" });
  assert.deepEqual(badgeZona(0, { ...normal, lluvia: "vigilancia" }), { tono: "vigilancia", texto: "Vigilancia" });
  assert.equal(badgeZona(0, normal), null);
});
