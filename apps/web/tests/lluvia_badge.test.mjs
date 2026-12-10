// Ejecutar: node --test apps/web/tests/lluvia_badge.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoTiempoReal, estadoLluvia } from "../lib/lluviaView.ts";

const base = {
  generado_en: "12/09/2026 22:59:37",
  tiempo_real: false,
  retraso_horas: 23.2,
  zonas: [
    {
      id_zona: "ZI-01",
      estado: "normal",
      umbral_mm_h: 35,
      mm_1h_max_24h: 4.5,
      estacion_nombre: "UNIREFORMADA - AUT",
      distancia_km: 1.8,
      ultima_observacion: "2026-12-08T23:50",
    },
    {
      id_zona: "ZF-02",
      estado: "sin_umbral",
      umbral_mm_h: null,
      mm_1h_max_24h: 0,
      estacion_nombre: "AEROPUERTO",
      distancia_km: 9.1,
      ultima_observacion: "2026-12-08T23:50",
    },
    {
      id_zona: "ZI-02",
      estado: "umbral_superado",
      umbral_mm_h: 30,
      mm_1h_max_24h: 41,
      estacion_nombre: "UNIREFORMADA - AUT",
      distancia_km: 2.4,
      ultima_observacion: "2026-12-09T20:10",
    },
  ],
};

test("zona en estado normal: tono normal y etiqueta 'Lluvia normal'", () => {
  const e = estadoLluvia(base, "ZI-01");
  assert.equal(e.tono, "normal");
  assert.equal(e.etiqueta, "Lluvia normal");
});

test("zona sin umbral: tono sin_umbral, no se presenta como alerta", () => {
  const e = estadoLluvia(base, "ZF-02");
  assert.equal(e.tono, "sin_umbral");
  assert.equal(e.etiqueta, "Sin umbral de lluvia");
});

test("cualquier otro estado del worker se muestra como alerta con el texto del estado", () => {
  const e = estadoLluvia(base, "ZI-02");
  assert.equal(e.tono, "alerta");
  assert.equal(e.etiqueta, "Lluvia: umbral superado");
  assert.ok(e.detalle.includes("umbral 30 mm/h"));
});

test("sin snapshot o zona desconocida: tono sin_datos, nunca normal", () => {
  assert.equal(estadoLluvia(null, "ZI-01").tono, "sin_datos");
  assert.equal(estadoLluvia(base, "ZZ-99").tono, "sin_datos");
});

test("el detalle declara el retraso cuando el dato no es en tiempo real", () => {
  const e = estadoLluvia(base, "ZI-01");
  assert.ok(e.detalle.includes("23 h de retraso"), e.detalle);
  assert.ok(e.detalle.includes("no es tiempo real"));
});

test("con tiempo real no se agrega aviso de retraso", () => {
  const snap = { ...base, tiempo_real: true, retraso_horas: 0.1 };
  assert.equal(avisoTiempoReal(snap), "");
  assert.ok(!estadoLluvia(snap, "ZI-01").detalle.includes("retraso"));
});

test("sin tiempo real y sin horas de retraso se dice explícitamente", () => {
  const snap = { ...base, retraso_horas: null };
  assert.equal(avisoTiempoReal(snap), "Sin tiempo real");
});

test("el detalle incluye máximo 24 h y la estación, sin coordenadas", () => {
  const e = estadoLluvia(base, "ZI-01");
  assert.ok(e.detalle.includes("Máx. 24 h: 4.5 mm/h"));
  assert.ok(e.detalle.includes("UNIREFORMADA - AUT"));
  assert.ok(!/-?\d+\.\d{4,}/.test(e.detalle));
});
