// Ejecutar: node --test apps/web/tests/ciudadano.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CEDULAS_DEMO_ZONA,
  construirUrlChatCiudadano,
  explicarMedidaCiudadana,
  hashCedula,
  normalizarCedula,
  resolverConsultaCiudadana,
  sugerenciasSeguimiento,
} from "../lib/ciudadano.ts";

const ZONAS = ["ZI-01", "ZD-01", "ZF-01", "ZI-06"];
const BARRIOS = [
  { barrio: "Villa del Sol", id_zona: "ZI-01" },
  { barrio: "La Esperanza", id_zona: "ZI-01" },
  { barrio: "Alto Bonito", id_zona: "ZD-01" },
];

test("normalizarCedula acepta 6 a 10 dígitos con puntos/espacios/guiones y rechaza letras o largos fuera de rango", () => {
  assert.equal(normalizarCedula("1.043.000.001"), "1043000001");
  assert.equal(normalizarCedula(" 72 123-456 "), "72123456");
  assert.equal(normalizarCedula("12345"), null);
  assert.equal(normalizarCedula("12345678901"), null);
  assert.equal(normalizarCedula("1043A001"), null);
  assert.equal(normalizarCedula(null), null);
});

test("hashCedula es determinista con HMAC-SHA256, exige pepper >= 16 chars y jamás contiene la cédula en claro", () => {
  const pepper = "secreto-territorio-2026";
  const cedula = "1043000001";
  const h1 = hashCedula(cedula, pepper);
  const h2 = hashCedula(cedula, pepper);
  const hOtro = hashCedula(cedula, "otro-secreto-distinto-2026");

  assert.equal(h1, h2);
  assert.notEqual(h1, hOtro);
  assert.equal(h1.length, 64);
  assert.ok(!h1.includes(cedula));
  assert.throws(() => hashCedula(cedula, "corto"), /16 caracteres/);
});

test("resolverConsultaCiudadana: cédulas demo y cédulas arbitrarias resuelven zona sin exponer PII", () => {
  for (const [ced, zonaEsperada] of Object.entries(CEDULAS_DEMO_ZONA)) {
    const r = resolverConsultaCiudadana({ cedula: ced }, { zonasValidas: ZONAS, barrios: BARRIOS });
    assert.equal(r.ok, true);
    assert.equal(r.id_zona, zonaEsperada);
    assert.equal(r.vinculo, "cedula_mock");
    assert.equal(r.modo, "mock");
    const serializado = JSON.stringify(r);
    assert.ok(!serializado.includes(ced), "la respuesta JSON jamás debe incluir la cédula en claro");
    assert.ok(!serializado.includes("INM-"), "no debe exponer id_inmueble");
  }

  // Cualquier otra cédula válida resuelve de forma determinista a una zona válida
  const libre1 = resolverConsultaCiudadana({ cedula: "80123987" }, { zonasValidas: ZONAS, barrios: BARRIOS });
  const libre2 = resolverConsultaCiudadana({ cedula: "80.123.987" }, { zonasValidas: ZONAS, barrios: BARRIOS });
  assert.equal(libre1.ok, true);
  assert.equal(libre1.id_zona, libre2.id_zona);
  assert.ok(ZONAS.includes(libre1.id_zona));
});

test("resolverConsultaCiudadana: vínculo desde BD (#105/#112) tiene prioridad sobre el mock", () => {
  const r = resolverConsultaCiudadana(
    { cedula: "1043000001" },
    { zonasValidas: ZONAS, barrios: BARRIOS, zonaDesdeBd: "ZD-01", modoBdActivo: true },
  );
  assert.equal(r.ok, true);
  assert.equal(r.id_zona, "ZD-01");
  assert.equal(r.vinculo, "cedula_bd");
  assert.equal(r.modo, "bd");
});

test("resolverConsultaCiudadana: rechaza entradas vacías, cédulas inválidas o barrios inexistentes", () => {
  assert.equal(resolverConsultaCiudadana({}, { zonasValidas: ZONAS, barrios: BARRIOS }).ok, false);
  const inv = resolverConsultaCiudadana({ cedula: "abc123" }, { zonasValidas: ZONAS, barrios: BARRIOS });
  assert.equal(inv.ok, false);
  assert.equal(inv.status, 400);

  const sinBarrio = resolverConsultaCiudadana({ barrio: "Inexistente" }, { zonasValidas: ZONAS, barrios: BARRIOS });
  assert.equal(sinBarrio.ok, false);
  assert.equal(sinBarrio.status, 404);
});

test("construirUrlChatCiudadano apunta a /qvac y solo serializa parámetros agregados seguros", () => {
  const url = construirUrlChatCiudadano({
    id_zona: "ZI-01",
    lugar: "Barrio Villa del Sol",
    vinculo: "cedula_mock",
  });
  assert.match(url, /^\/qvac\?/);
  assert.match(url, /zona=ZI-01/);
  assert.match(url, /vinculo=cedula_mock/);
  assert.doesNotMatch(url, /1043000001/);

  // Zona con formato sospechoso se descarta de la query
  const urlInvalida = construirUrlChatCiudadano({ id_zona: "../etc" });
  assert.equal(urlInvalida, "/qvac");
});

test("explicarMedidaCiudadana y sugerenciasSeguimiento adaptan el lenguaje por amenaza y filtran preguntas repetidas", () => {
  const m = explicarMedidaCiudadana("reubicar", "inundacion");
  assert.ok(m.titulo.length > 10);
  assert.match(m.detalle, /inundación/i);

  const s1 = sugerenciasSeguimiento("deslizamiento", [], 3);
  assert.equal(s1.length, 3);
  const s2 = sugerenciasSeguimiento("deslizamiento", [s1[0]], 3);
  assert.ok(!s2.includes(s1[0]), "no debe repetir una pregunta ya realizada por la familia");
});
