// Ejecutar: node --test apps/web/tests/pdf.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { armarFicha } from "../lib/pdfFicha.ts";
import { renderizarPdf } from "../lib/pdfRender.ts";

const csv = (f) => Papa.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const json = (u) => JSON.parse(readFileSync(new URL(u, import.meta.url), "utf8"));
const d = {
  planes: csv("plan_zonas.csv"), inmuebles: csv("riesgo_inmuebles.csv"), meta: json("../public/data/score_meta.json"),
  lluviaZonas: json("../../../data/raw/ingest/lluvia_zonas.json"), ungrd: json("../../../data/raw/ingest/ungrd_atlantico.json"),
  canales: json("../../../prompts/canales_verificados.json"),
};
const crit = d.inmuebles.find((i) => i.nivel === "critico");
const incendio = d.planes.find((p) => p.tipo_amenaza === "incendio_forestal");
const txt = (f) => JSON.stringify(f);
const ok = (r) => { assert.equal(r.ok, true, r.error); return r.ficha; };

test("ficha de inmueble: datos del CSV, sin coordenadas ni costos", () => {
  const f = ok(armarFicha("inmueble", "campo", d, { id_inmueble: crit.id_inmueble }));
  const t = txt(f);
  assert.match(f.titulo, new RegExp(crit.id_inmueble));
  assert.ok(t.includes(crit.barrio) && t.includes(crit.puntaje));
  assert.ok(!/latitud|longitud|costo|\$/i.test(t), "sin coordenadas ni costos");
  assert.ok(!t.includes(crit.latitud), "no filtra la latitud");
  assert.equal(f.bloques.find((b) => b.t === "checklist").items.every((i) => i.estado === "sin"), true);
});

test("ficha de inmueble con visita: refleja ok / problema / sin revisar", () => {
  const visita = { estado: "realizada", notas: "Grieta en muro norte", checklist: [{ id: "estructura", ok: true }, { id: "foto", ok: false }] };
  const f = ok(armarFicha("inmueble", "campo", d, { id_inmueble: crit.id_inmueble, visita }));
  const items = f.bloques.find((b) => b.t === "checklist").items;
  assert.equal(items.find((i) => /estructural/.test(i.label)).estado, "ok");
  assert.equal(items.find((i) => /Foto/.test(i.label)).estado, "problema");
  assert.ok(items.some((i) => i.estado === "sin"));
  assert.ok(txt(f).includes("Grieta en muro norte"));
});

test("plan de zona: costos y críticos solo para prevención", () => {
  const p = ok(armarFicha("zona", "prevencion", d, { id_zona: crit.id_zona }));
  assert.ok(p.bloques.some((b) => b.titulo === "Costos (COP)"));
  assert.ok(p.bloques.some((b) => b.t === "tabla" && b.titulo.startsWith("Críticos")));
  const c = ok(armarFicha("zona", "campo", d, { id_zona: crit.id_zona }));
  assert.ok(!/Costos \(COP\)|costo de|\$/i.test(txt(c)), "campo no ve costos");
  assert.ok(!c.bloques.some((b) => b.titulo?.startsWith("Críticos por")), "ni el listado de críticos");
});

test("ficha de familia: solo agregados y canales verificados", () => {
  const f = ok(armarFicha("familia", "familias", d, { id_zona: crit.id_zona, id_inmueble: crit.id_inmueble }));
  const t = txt(f);
  for (const prohibido of [crit.id_inmueble, "Costos", "$", "menores", "hogares", "Puntaje", "/ 100", "latitud", "Críticos"]) {
    assert.ok(!t.includes(prohibido), `no debe contener "${prohibido}"`);
  }
  assert.ok(t.includes("123"));
  const inc = ok(armarFicha("familia", "familias", d, { id_zona: incendio.id_zona }));
  assert.ok(!txt(inc).includes("Defensa Civil"), "Defensa Civil no aplica a incendio");
  const sin = ok(armarFicha("familia", "familias", { ...d, canales: null }, { id_zona: crit.id_zona }));
  assert.match(txt(sin), /No use números no verificados/);
});

test("permisos y validación", () => {
  assert.equal(armarFicha("inmueble", "familias", d, { id_inmueble: crit.id_inmueble }).status, 403);
  assert.equal(armarFicha("zona", "familias", d, { id_zona: crit.id_zona }).status, 403);
  assert.equal(armarFicha("inmueble", "campo", d, { id_inmueble: "INM-1" }).status, 400);
  assert.equal(armarFicha("inmueble", "campo", d, { id_inmueble: "INM-99999" }).status, 404);
  assert.equal(armarFicha("zona", "prevencion", d, { id_zona: "ZI-99" }).status, 404);
  assert.equal(armarFicha("zona", "prevencion", d, {}).status, 400);
  assert.equal(armarFicha("otro", "prevencion", d, { id_zona: crit.id_zona }).status, 403);
});

test("render: PDF válido, varias páginas si hace falta y caracteres raros no lo rompen", async () => {
  for (const [tipo, actor] of [["inmueble", "campo"], ["zona", "prevencion"], ["familia", "familias"]]) {
    const f = ok(armarFicha(tipo, actor, d, { id_zona: crit.id_zona, id_inmueble: crit.id_inmueble }));
    const pdf = await renderizarPdf(f);
    assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
    assert.ok(pdf.length > 1500);
  }
  const largo = ok(armarFicha("inmueble", "campo", d, { id_inmueble: crit.id_inmueble, visita: { notas: "ñandú ≥ 5 → ✓ ".repeat(300) } }));
  const pdf = await renderizarPdf(largo);
  assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
});
