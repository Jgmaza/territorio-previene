// Ejecutar: node --test apps/web/tests/qvacTools.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { construirContexto } from "../lib/qvacContext.ts";
import { definicionTools, ejecutarTool } from "../lib/qvacTools.ts";
import { preguntarFabric } from "../lib/qvacClient.ts";
import { leerConfigDb } from "../lib/db.ts";
import { cargarDatosBD } from "../lib/qvacDb.ts";

const csv = (f) => Papa.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const json = (u) => JSON.parse(readFileSync(new URL(u, import.meta.url), "utf8"));
const base = {
  planes: csv("plan_zonas.csv"), inmuebles: csv("riesgo_inmuebles.csv"), meta: json("../public/data/score_meta.json"),
  lluviaZonas: json("../../../data/raw/ingest/lluvia_zonas.json"), ungrd: json("../../../data/raw/ingest/ungrd_atlantico.json"),
  canales: json("../../../prompts/canales_verificados.json"),
};
const crit = base.inmuebles.find((i) => i.nivel === "critico");
const otraZona = base.planes.find((p) => p.id_zona !== crit.id_zona).id_zona;
const datos = {
  ...base, origen: "bd",
  incidentes: [{ tipo: "alerta_lluvia", severidad: "sobre_umbral", id_zona: crit.id_zona, amenaza_reto: "inundacion",
                 titulo: "Lluvia sobre el umbral", fuente: "ideam_lluvia", iniciado_en: "2026-12-08T23:50:00-05:00" }],
};
const ej = (actor, alcance, nombre, args) => ejecutarTool(actor, datos, alcance, nombre, args);

test("tools por rol: familias no recibe get_inmueble", () => {
  assert.deepEqual(definicionTools("familias").map((t) => t.function.name), ["get_zona", "list_incidentes_zona"]);
  assert.equal(definicionTools("campo").length, 4);
  assert.deepEqual(ej("familias", { id_zona: crit.id_zona }, "get_inmueble", { id_inmueble: crit.id_inmueble }),
    { error: "herramienta no disponible para este rol" });
});

test("familias: get_zona devuelve lo mismo que el contexto inyectado (sin costos ni hogares)", () => {
  const r = ej("familias", { id_zona: crit.id_zona }, "get_zona", { id_zona: crit.id_zona });
  const txt = JSON.stringify(r);
  for (const p of ["costo", "menores_5", "latitud", "criticos_top", crit.id_inmueble]) assert.ok(!txt.includes(p), p);
  assert.equal(r.zona.id_zona, crit.id_zona);
});

test("alcance: familias y campo no pueden saltar a otra zona; prevención sí", () => {
  for (const actor of ["familias", "campo"]) {
    assert.match(ej(actor, { id_zona: crit.id_zona }, "get_zona", { id_zona: otraZona }).error, /fuera de alcance/);
    assert.match(ej(actor, { id_zona: crit.id_zona }, "list_incidentes_zona", { id_zona: otraZona }).error, /fuera de alcance/);
  }
  assert.equal(ej("prevencion", {}, "get_zona", { id_zona: otraZona }).zona.id_zona, otraZona);
});

test("campo: solo el inmueble de la visita; sin coordenadas ni costos", () => {
  const otro = base.inmuebles.find((i) => i.id_inmueble !== crit.id_inmueble && i.id_zona === crit.id_zona).id_inmueble;
  assert.match(ej("campo", { id_inmueble: crit.id_inmueble }, "get_inmueble", { id_inmueble: otro }).error, /fuera de alcance/);
  const f = ej("campo", { id_inmueble: crit.id_inmueble }, "get_inmueble", { id_inmueble: crit.id_inmueble });
  assert.equal(f.id_inmueble, crit.id_inmueble);
  assert.ok(!/latitud|longitud|costo/.test(JSON.stringify(f)));
});

test("validación de argumentos: ids, fecha y herramientas inexistentes", () => {
  assert.match(ej("prevencion", {}, "get_zona", { id_zona: "'; DROP TABLE zona;--" }).error, /inválido/);
  assert.match(ej("prevencion", {}, "get_inmueble", { id_inmueble: "INM-1" }).error, /inválido/);
  assert.match(ej("prevencion", {}, "list_incidentes_zona", { id_zona: crit.id_zona, desde: "ayer" }).error, /AAAA-MM-DD/);
  assert.equal(ej("prevencion", {}, "get_zona", { id_zona: "ZI-99" }).error, "zona no encontrada");
  assert.equal(ej("prevencion", {}, "ejecutar_sql", { q: "select 1" }).error, "herramienta no disponible para este rol");
  assert.equal(ej("prevencion", {}, "get_zona", null).error.slice(0, 7), "id_zona");
});

test("list_incidentes_zona: lee incidentes vigentes y respeta `desde`", () => {
  const todos = ej("familias", { id_zona: crit.id_zona }, "list_incidentes_zona", { id_zona: crit.id_zona });
  assert.equal(todos.incidentes.length, 1);
  assert.equal(todos.origen, "bd");
  const tarde = ej("familias", { id_zona: crit.id_zona }, "list_incidentes_zona", { id_zona: crit.id_zona, desde: "2026-12-10" });
  assert.equal(tarde.incidentes.length, 0);
});

test("el contexto inyectado incluye incidentes de la zona y el origen de los datos", () => {
  const r = construirContexto("familias", datos, { id_zona: crit.id_zona });
  assert.equal(r.context.senales.incidentes[0].tipo, "alerta_lluvia");
  assert.equal(r.fuentes.origen, "bd");
  assert.equal(construirContexto("familias", base, { id_zona: crit.id_zona }).fuentes.origen, "archivos");
});

// --- Bucle de tool calling contra un Fabric falso -------------------------------------------------------
function fabricFalso(respuestas) {
  const pedidos = [];
  const srv = http.createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      pedidos.push(JSON.parse(b));
      const r = respuestas[Math.min(pedidos.length - 1, respuestas.length - 1)];
      res.writeHead(r.status ?? 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(r.body ?? {}));
    });
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({
    pedidos, cierra: () => srv.close(),
    cfg: { mode: "fabric", url: `http://127.0.0.1:${srv.address().port}/v1/chat/completions`, token: "", fallbackUrl: "", fallbackToken: "", timeoutMs: 3000, maxTokens: 100 },
  })));
}
const llamadaTool = { choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: null, reasoning_content: "SECRETO",
  tool_calls: [{ id: "t1", type: "function", function: { name: "list_incidentes_zona", arguments: JSON.stringify({ id_zona: crit.id_zona }) } }] } }] };
const final = { model: "qwen4-mtp", choices: [{ finish_reason: "stop", message: { content: "Hay una alerta de lluvia en la zona." } }] };
const opciones = (actor = "familias") => ({
  defs: definicionTools(actor), ejecutar: (n, a) => ejecutarTool(actor, datos, { id_zona: crit.id_zona }, n, a),
});

test("bucle de tools: ejecuta la tool, devuelve el resultado al modelo y responde", async () => {
  const f = await fabricFalso([{ body: llamadaTool }, { body: final }]);
  try {
    const r = await preguntarFabric("sys", "user", f.cfg, opciones());
    assert.equal(r.ok, true);
    assert.equal(r.message, "Hay una alerta de lluvia en la zona.");
    assert.deepEqual(r.herramientas, ["list_incidentes_zona"]);
    assert.equal(f.pedidos.length, 2);
    assert.ok(f.pedidos[0].tools.length === 2 && f.pedidos[0].tool_choice === "auto");
    const m = f.pedidos[1].messages;
    assert.equal(m.at(-1).role, "tool");
    assert.equal(m.at(-1).tool_call_id, "t1");
    assert.match(m.at(-1).content, /alerta_lluvia/);
    assert.ok(!JSON.stringify(f.pedidos[1]).includes("SECRETO"), "no se reenvía reasoning_content");
  } finally { f.cierra(); }
});

test("bucle de tools: tras maxRondas fuerza respuesta final sin tools", async () => {
  const f = await fabricFalso([{ body: llamadaTool }, { body: llamadaTool }, { body: final }]);
  try {
    const r = await preguntarFabric("sys", "user", f.cfg, { ...opciones(), maxRondas: 2 });
    assert.equal(r.ok, true);
    assert.equal(f.pedidos.length, 3);
    assert.equal(f.pedidos[2].tools, undefined);
  } finally { f.cierra(); }
});

test("si el servidor rechaza tools (400) se repite sin tools", async () => {
  const f = await fabricFalso([{ status: 400, body: { error: "tools no soportadas" } }, { body: final }]);
  try {
    const r = await preguntarFabric("sys", "user", f.cfg, opciones());
    assert.equal(r.ok, true);
    assert.equal(f.pedidos[0].tools.length, 2);
    assert.equal(f.pedidos[1].tools, undefined);
  } finally { f.cierra(); }
});

test("un modelo que pide una tool prohibida o fuera de alcance recibe el error, no los datos", async () => {
  const mala = { choices: [{ finish_reason: "tool_calls", message: { content: null, tool_calls: [
    { id: "a", type: "function", function: { name: "get_zona", arguments: JSON.stringify({ id_zona: otraZona }) } },
    { id: "b", type: "function", function: { name: "ejecutar_sql", arguments: "{no es json" } }] } }] };
  const f = await fabricFalso([{ body: mala }, { body: final }]);
  try {
    const r = await preguntarFabric("sys", "user", f.cfg, opciones());
    assert.equal(r.ok, true);
    const [a, b] = f.pedidos[1].messages.slice(-2).map((x) => JSON.parse(x.content));
    assert.match(a.error, /fuera de alcance/);
    assert.match(b.error, /JSON/);
  } finally { f.cierra(); }
});

// --- Cliente Supabase -----------------------------------------------------------------------------------
test("leerConfigDb: exige URL y clave, https (http solo local)", () => {
  assert.equal(leerConfigDb({}), null);
  assert.equal(leerConfigDb({ SUPABASE_URL: "https://x.supabase.co" }), null);
  assert.equal(leerConfigDb({ SUPABASE_URL: "http://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" }), null);
  assert.equal(leerConfigDb({ SUPABASE_URL: "no es url", SUPABASE_SERVICE_ROLE_KEY: "k" }), null);
  assert.ok(leerConfigDb({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" }));
  assert.ok(leerConfigDb({ SUPABASE_URL: "http://127.0.0.1:54321", SUPABASE_SERVICE_ROLE_KEY: "k" }));
});

/** Cliente falso con la misma superficie que usa qvacDb: from().select().eq/in/order/range/limit() -> promesa. */
function dbFalsa(tablas) {
  return {
    from: (t) => {
      let filas = tablas[t];
      const q = {
        select: () => q, eq: (c, v) => { filas = filas?.filter((f) => f[c] === v); return q; },
        in: (c, vs) => { filas = filas?.filter((f) => vs.includes(f[c])); return q; },
        order: () => q, limit: (n) => { filas = filas?.slice(0, n); return q; },
        range: (a, b) => { filas = filas?.slice(a, b + 1); return q; },
        then: (ok, ko) => Promise.resolve(filas ? { data: filas, error: null } : { data: null, error: { code: "42P01" } }).then(ok, ko),
      };
      return q;
    },
  };
}

test("cargarDatosBD: mismas formas que los archivos, así el contexto no cambia", async () => {
  const run = { id: "r1", model_version: "ponderado-v1", indicadores: { x: 1 }, is_current: true };
  const db = dbFalsa({
    v_mapa_plan_actual: base.planes.map((p) => ({ ...p, orden: Number(p.orden), puntaje_promedio: Number(p.puntaje_promedio) })),
    v_mapa_inmuebles_actual: base.inmuebles.slice(0, 50).map((i) => ({ ...i, puntaje: Number(i.puntaje), puntaje_despues: null })),
    model_run: [run],
    ingest_run: [
      { id: "l1", fuente: "ideam_lluvia", ok: true, generado_en: "2026-12-10T03:59:37+00:00", retraso_horas: 23.2, tiempo_real: false, nota: "n" },
      { id: "u1", fuente: "ungrd", ok: true, generado_en: "2026-12-10T03:59:42+00:00", nota: "m" },
    ],
    lluvia_zona: base.lluviaZonas.zonas.map((z) => ({ ...z, ingest_run_id: "l1" })),
    ungrd_agregado: [
      { ingest_run_id: "u1", clave: "total", payload: { n: 128 } },
      { ingest_run_id: "u1", clave: "por_amenaza_reto.inundacion", payload: { n: 6, personas: 417, familias: 104 } },
      { ingest_run_id: "u1", clave: "por_anio.2025", payload: { n: 81 } },
    ],
    v_incidentes_zona_vigentes: datos.incidentes,
  });
  const d = await cargarDatosBD(db, base.canales);
  assert.equal(d.origen, "bd");
  assert.equal(d.meta.model_version, "ponderado-v1");
  assert.equal(typeof d.planes[0].orden, "string", "los números se pasan a texto como en el CSV");
  assert.equal(d.inmuebles[0].puntaje_despues, "", "null -> cadena vacía");
  assert.equal(d.lluviaZonas.retraso_horas, 23.2);
  assert.equal(d.ungrd.agregados.por_amenaza_reto.inundacion.personas, 417);
  assert.deepEqual(Object.keys(d.ungrd.agregados.por_anio), ["2025"]);
  const r = construirContexto("prevencion", d, { id_zona: crit.id_zona });
  assert.equal(r.ok, true);
  assert.equal(r.context.senales.historico_ungrd.eventos, 6);
});

test("cargarDatosBD: sin schema o sin corrida vigente lanza (el llamador cae a archivos)", async () => {
  await assert.rejects(cargarDatosBD(dbFalsa({}), null), /42P01/);
  const vacia = dbFalsa({ v_mapa_plan_actual: [], v_mapa_inmuebles_actual: [], model_run: [], ingest_run: [], v_incidentes_zona_vigentes: [] });
  await assert.rejects(cargarDatosBD(vacia, null), /no hay corrida vigente/);
});
