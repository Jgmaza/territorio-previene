import test from "node:test";
import assert from "node:assert/strict";
import {
  detectarCodigosZonaSospechosos,
  normalizarNotasDictadas,
} from "../lib/dictadoValidacion.ts";

test("01. detectarCodigosZonaSospechosos marca FI01 como sospechoso y acepta ZI-01", () => {
  const r = detectarCodigosZonaSospechosos(
    "Vista al predio en la zona FI01, junto a ZI-01, grieta en muro norte.",
  );
  assert.deepEqual(r.sospechosos, ["FI01"]);
  assert.deepEqual(r.validos, ["ZI-01"]);
});

test("02. detectarCodigosZonaSospechosos normaliza códigos sin guion si existen en el plan", () => {
  const r = detectarCodigosZonaSospechosos("Visita en ZD03 y ZF02 sin novedad.");
  assert.deepEqual(r.sospechosos, []);
  assert.deepEqual(r.validos, ["ZD-03", "ZF-02"]);
});

test("03. detectarCodigosZonaSospechosos respeta lista personalizada de zonas", () => {
  const r = detectarCodigosZonaSospechosos("Zona AB-99 y ZI-01", ["AB-99"]);
  assert.deepEqual(r.validos, ["AB-99"]);
  assert.deepEqual(r.sospechosos, ["ZI-01"]);
});

test("04. normalizarNotasDictadas concatena con espacio, limpia saltos y respeta el máximo", () => {
  assert.equal(
    normalizarNotasDictadas("Grieta norte.", "  Humedad\nen   patio. "),
    "Grieta norte. Humedad en patio.",
  );
  assert.equal(normalizarNotasDictadas("", "a".repeat(600), 500).length, 500);
});
