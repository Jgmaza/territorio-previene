// Ejecutar: node --test apps/web/tests/plan.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { construirContexto } from "../lib/qvacContext.ts";
import { definicionTools, ejecutarTool } from "../lib/qvacTools.ts";
import { armarFicha } from "../lib/pdfFicha.ts";
import { vistaPlan } from "../lib/planInmueble.ts";

const csv = (f) => Papa.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const json = (u) => JSON.parse(readFileSync(new URL(u, import.meta.url), "utf8"));
const planes = json("../../../data/raw/ingest/planes_inmueble.json").planes;
const d = {
  planes: csv("plan_zonas.csv"), inmuebles: csv("riesgo_inmuebles.csv"), meta: json("../public/data/score_meta.json"),
  lluviaZonas: json("../../../data/raw/ingest/lluvia_zonas.json"), ungrd: json("../../../data/raw/ingest/ungrd_atlantico.json"),
  canales: json("../../../prompts/canales_verificados.json"), planesInmueble: planes,
};
// plan con narrativa y costos conocidos para comprobar qué se filtra
const idM = Object.keys(planes).find((k) => planes[k].medida === "mitigar");
d.planesInmueble = { ...planes, [idM]: { ...planes[idM], narrativa: "NARRATIVA_DE_OTRO_LLM", narrativa_origen: "qvac-fabric" } };
const inm = d.inmuebles.find((i) => i.id_inmueble === idM);

test("el worker generó un plan por inmueble con acciones y sin datos sensibles", () => {
  assert.equal(Object.keys(planes).length, d.inmuebles.length);
  const crudo = JSON.stringify(planes);
  for (const p of ["direccion", "predial", "avaluo", "latitud"]) assert.ok(!crudo.includes(p), p);
  assert.ok(Object.values(planes).every((p) => p.acciones.length >= 1 && p.model_version === "ponderado-v1"));
});

test("vistaPlan: campo sin costos; narrativa opcional", () => {
  const p = d.planesInmueble[idM];
  const campo = vistaPlan(p, false, true);
  assert.ok(!JSON.stringify(campo).includes("costo_ref_cop") && !("costo_estimado_cop" in campo));
  assert.equal(campo.narrativa, "NARRATIVA_DE_OTRO_LLM");
  const prev = vistaPlan(p, true, false);
  assert.ok("costo_estimado_cop" in prev && !("narrativa" in prev));
});

test("contexto de campo: plan base sin costos y sin la narrativa de otro LLM", () => {
  const r = construirContexto("campo", d, { id_inmueble: idM });
  assert.equal(r.ok, true);
  const plan = r.context.plan_mejoramiento;
  assert.equal(plan.id_inmueble, idM);
  assert.ok(plan.acciones.length >= 1);
  const t = JSON.stringify(r.context);
  assert.ok(!t.includes("NARRATIVA_DE_OTRO_LLM") && !t.includes("costo_ref_cop") && !t.includes("costo_estimado_cop"));
  assert.equal(construirContexto("campo", { ...d, planesInmueble: null }, { id_inmueble: idM }).context.plan_mejoramiento, null);
  assert.ok(!JSON.stringify(construirContexto("familias", d, { id_zona: inm.id_zona, id_inmueble: idM }).context).includes("acciones"));
});

test("tool get_plan_inmueble: por rol, alcance y costos", () => {
  assert.ok(definicionTools("campo").some((t) => t.function.name === "get_plan_inmueble"));
  assert.ok(!definicionTools("familias").some((t) => t.function.name === "get_plan_inmueble"));
  const campo = ejecutarTool("campo", d, { id_inmueble: idM }, "get_plan_inmueble", { id_inmueble: idM });
  assert.equal(campo.id_inmueble, idM);
  assert.ok(!JSON.stringify(campo).includes("costo_ref_cop") && !JSON.stringify(campo).includes("costo_estimado_cop") && !JSON.stringify(campo).includes("NARRATIVA"));
  const otro = d.inmuebles.find((i) => i.id_inmueble !== idM && i.id_zona === inm.id_zona).id_inmueble;
  assert.match(ejecutarTool("campo", d, { id_inmueble: idM }, "get_plan_inmueble", { id_inmueble: otro }).error, /fuera de alcance/);
  assert.ok(JSON.stringify(ejecutarTool("prevencion", d, {}, "get_plan_inmueble", { id_inmueble: idM })).includes("costo_estimado_cop"));
  assert.match(ejecutarTool("familias", d, { id_zona: inm.id_zona }, "get_plan_inmueble", { id_inmueble: idM }).error, /no disponible/);
  assert.match(ejecutarTool("prevencion", { ...d, planesInmueble: null }, {}, "get_plan_inmueble", { id_inmueble: idM }).error, /worker/);
});

test("PDF de inmueble: plantilla con el plan; la explicación de QVAC solo si el worker la validó; costos solo en prevención", () => {
  const campo = armarFicha("inmueble", "campo", d, { id_inmueble: idM }).ficha;
  const t = JSON.stringify(campo);
  assert.ok(t.includes("Plan de mejoramiento") && t.includes("Acciones del plan") && !t.includes("Costo ref."));
  assert.ok(t.includes("NARRATIVA_DE_OTRO_LLM") && t.includes("redactada por QVAC"), "la narrativa de QVAC va en el reporte");
  assert.ok(campo.pie.join(" ").includes("redacta QVAC"));
  const prev = JSON.stringify(armarFicha("inmueble", "prevencion", d, { id_inmueble: idM }).ficha);
  assert.ok(prev.includes("Costo ref.") && prev.includes("NARRATIVA_DE_OTRO_LLM"));
  // sin narrativa de QVAC (plantilla): resumen automático y el pie no dice que hubo IA
  const idP = Object.keys(planes).find((k) => planes[k].narrativa_origen === "plantilla" && k !== idM);
  const plant = armarFicha("inmueble", "campo", d, { id_inmueble: idP }).ficha;
  assert.ok(JSON.stringify(plant).includes("Resumen automático") && plant.pie.join(" ").includes("sin IA"));
  assert.ok(!JSON.stringify(armarFicha("inmueble", "campo", { ...d, planesInmueble: null }, { id_inmueble: idM }).ficha).includes("Plan de mejoramiento"));
});

test("el plan de cada caso lleva su propio perfil (base para que el texto sea de ese inmueble)", () => {
  const perfiles = new Set(Object.values(planes).map((p) => JSON.stringify(p.perfil)));
  assert.ok(perfiles.size > 100, "los perfiles varían por inmueble");
  assert.ok(Object.values(planes).every((p) => p.perfil && "material" in p.perfil && "personas" in p.perfil));
  assert.ok(!JSON.stringify(planes).includes("direccion"));
});
