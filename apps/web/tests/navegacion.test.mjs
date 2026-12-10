// Ejecutar: node --test apps/web/tests/navegacion.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DESTINOS, etiquetaSesion, normalizarSesion, puedeEntrar } from "../lib/navegacion.ts";
import { puedeActuar } from "../lib/acceso.ts";

const sin = { rol: null, abierto: false };
const mon = { rol: "monitoreo", abierto: false };
const cam = { rol: "campo", abierto: false };
const dev = { rol: "monitoreo", abierto: true };

test("tres destinos explícitos y solo ciudadano es público", () => {
  assert.deepEqual(DESTINOS.map((d) => d.id), ["ciudadano", "monitoreo", "campo"]);
  assert.deepEqual(DESTINOS.filter((d) => !d.institucional).map((d) => d.id), ["ciudadano"]);
});

test("sin sesión solo se entra a la consulta ciudadana", () => {
  assert.equal(puedeEntrar("ciudadano", sin), true);
  assert.equal(puedeEntrar("monitoreo", sin), false);
  assert.equal(puedeEntrar("campo", sin), false);
});

test("campo no entra a monitoreo; monitoreo entra a campo", () => {
  assert.equal(puedeEntrar("campo", cam), true);
  assert.equal(puedeEntrar("monitoreo", cam), false);
  assert.equal(puedeEntrar("campo", mon), true);
  assert.equal(puedeEntrar("monitoreo", mon), true);
});

test("la UI usa la misma regla que el servidor (puedeActuar)", () => {
  const actor = { ciudadano: "familias", monitoreo: "prevencion", campo: "campo" };
  for (const rol of [null, "monitoreo", "campo"]) {
    for (const d of DESTINOS) {
      assert.equal(puedeEntrar(d.id, { rol, abierto: false }), puedeActuar(rol, actor[d.id]), `${rol} → ${d.id}`);
    }
  }
});

test("modo desarrollo abierto: todo permitido", () => {
  for (const d of DESTINOS) assert.equal(puedeEntrar(d.id, dev), true);
  assert.match(etiquetaSesion(dev), /abierto/);
});

test("la respuesta de /api/acceso se normaliza: un rol desconocido no da acceso", () => {
  assert.deepEqual(normalizarSesion({ rol: "admin", abierto: "true" }), sin);
  assert.deepEqual(normalizarSesion(null), sin);
  assert.deepEqual(normalizarSesion({ rol: "campo", abierto: false }), cam);
  assert.equal(etiquetaSesion(sin), "Sin sesión institucional");
});
