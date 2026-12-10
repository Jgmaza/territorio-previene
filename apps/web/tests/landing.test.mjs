// Ejecutar: node --test apps/web/tests/landing.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  barriosPorZona,
  cedulaValida,
  copMilMillones,
  historicoDesdeUngrd,
  proyeccionDesdeMeta,
  statsLanding,
} from "../lib/landingStats.ts";

const meta = JSON.parse(readFileSync(new URL("../public/data/score_meta.json", import.meta.url), "utf8"));
const ungrd = JSON.parse(
  readFileSync(new URL("../../../data/raw/ingest/ungrd_atlantico.json", import.meta.url), "utf8"),
);

test("proyección sale de score_meta, no de cifras fijas", () => {
  const p = proyeccionDesdeMeta(meta);
  const ind = meta.indicadores;
  assert.equal(p.costoPlanCop, ind.costo_plan_cop);
  assert.equal(p.costoNoActuarCop, ind.costo_no_actuar_cop);
  assert.equal(p.ahorroCop, ind.costo_no_actuar_cop - ind.costo_plan_cop);
  assert.equal(p.factor, Math.round((ind.costo_no_actuar_cop / ind.costo_plan_cop) * 10) / 10);
  assert.equal(p.personasEnCritico, ind.personas_por_nivel.critico);
  assert.equal(p.vulnerablesEnCritico, ind.meta_reduccion_vulnerables.total);
  assert.equal(p.modelVersion, meta.model_version);
  assert.ok(p.pctPlan > 0 && p.pctPlan < 100);
});

test("histórico sale del agregado UNGRD con los años ordenados", () => {
  const h = historicoDesdeUngrd(ungrd);
  assert.equal(h.eventos, ungrd.agregados.total.n);
  assert.equal(h.personas, ungrd.agregados.total.personas);
  assert.equal(h.viviendasAveriadas, ungrd.agregados.total.viviendas_averiadas);
  assert.deepEqual(h.anios, [...h.anios].sort((a, b) => a - b));
});

test("sin fuente o con costos en cero el bloque queda vacío (no se inventa)", () => {
  assert.deepEqual(statsLanding(null, null), { historico: null, proyeccion: null });
  assert.equal(proyeccionDesdeMeta({ indicadores: { costo_plan_cop: 0, costo_no_actuar_cop: 5 } }), null);
  assert.equal(historicoDesdeUngrd({ agregados: { total: { n: 0 } } }), null);
});

test("formato en miles de millones", () => {
  assert.equal(copMilMillones(29_295_000_000), "$29,3 mil millones");
});

test("cédula: 6 a 10 dígitos, admite puntos y espacios", () => {
  assert.ok(cedulaValida("1043000000"));
  assert.ok(cedulaValida("1.043.000"));
  assert.ok(!cedulaValida("12345"));
  assert.ok(!cedulaValida("12345678901"));
  assert.ok(!cedulaValida("10A3000"));
});

test("barrios: uno por nombre, asignado a la zona con más inmuebles", () => {
  const r = barriosPorZona([
    { barrio: "Rebolo", id_zona: "ZI-01" },
    { barrio: "Rebolo", id_zona: "ZI-01" },
    { barrio: "Rebolo", id_zona: "ZD-01" },
    { barrio: "Carrizal", id_zona: "ZD-01" },
    { barrio: " ", id_zona: "ZD-01" },
  ]);
  assert.deepEqual(r, [
    { barrio: "Carrizal", id_zona: "ZD-01" },
    { barrio: "Rebolo", id_zona: "ZI-01" },
  ]);
});
