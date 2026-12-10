import test from "node:test";
import assert from "node:assert/strict";
import {
  GUIA_INICIO_ROL,
  LANDING_ROLE_CARDS,
  LANDING_ROLE_ORDER,
  PASOS_SISTEMA,
} from "../lib/landingData.ts";

test("LANDING_ROLE_ORDER incluye los 3 roles y prioriza ciudadania primero", () => {
  assert.deepEqual(LANDING_ROLE_ORDER, ["ciudadania", "campo", "monitoreo"]);
});

test("ciudadania es libre y anónimo; campo y monitoreo requieren código institucional", () => {
  assert.equal(LANDING_ROLE_CARDS.ciudadania.requiereCodigo, false);
  assert.equal(LANDING_ROLE_CARDS.campo.requiereCodigo, true);
  assert.equal(LANDING_ROLE_CARDS.monitoreo.requiereCodigo, true);
});

test("cada tarjeta de rol tiene título humano, descripción clara y 3 puntos de contenido", () => {
  for (const id of LANDING_ROLE_ORDER) {
    const card = LANDING_ROLE_CARDS[id];
    assert.ok(card.titulo.length > 5);
    assert.ok(card.cuandoElegir.length > 20);
    assert.equal(card.incluye.length, 3);
    assert.doesNotMatch(card.titulo, /\bL[123]\b/);
    assert.doesNotMatch(card.badge, /\bL[123]\b/);
  }
});

test("PASOS_SISTEMA explica el flujo en 3 pasos numerados", () => {
  assert.equal(PASOS_SISTEMA.length, 3);
  assert.deepEqual(
    PASOS_SISTEMA.map((p) => p.numero),
    ["01", "02", "03"],
  );
  for (const paso of PASOS_SISTEMA) {
    assert.ok(paso.titulo.length > 5);
    assert.ok(paso.descripcion.length > 20);
  }
});

test("GUIA_INICIO_ROL ofrece orientación inicial para los 3 roles", () => {
  for (const id of LANDING_ROLE_ORDER) {
    const guia = GUIA_INICIO_ROL[id];
    assert.ok(guia.titulo.length > 5);
    assert.ok(guia.pasoInicial.length > 20);
  }
});
