// Ejecutar: node --test apps/web/tests/l1_monitoreo.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alertasDesdePlanes,
  construirCsvPlan,
  contarFiltros,
  copCorto,
  costosZona,
  crearAlertaManual,
  filtrarPlanes,
  mensajeAlertaManual,
  nivelZona,
  resumenEncabezado,
} from "../lib/l1Ui.ts";

const planes = [
  {
    id_zona: "ZI-01",
    tipo_amenaza: "inundacion",
    medida: "reubicar",
    orden: 1,
    n_inmuebles: 120,
    n_hogares: 90,
    n_personas: 300,
    n_criticos: 12,
    puntaje_promedio: 82,
    meta_reduccion_criticos: 8,
    costo_mitigar_cop: 1_000_000,
    costo_reubicar_cop: 500_000,
    costo_oportunidad_estimado_cop: 3_200_000,
    justificacion: "Zona con cauce activo.",
  },
  {
    id_zona: "ZI-02",
    tipo_amenaza: "deslizamiento",
    medida: "mitigar",
    orden: 2,
    n_inmuebles: 80,
    n_hogares: 40,
    n_personas: 120,
    n_criticos: 0,
    puntaje_promedio: 63,
    meta_reduccion_criticos: 3,
    costo_mitigar_cop: 800_000,
    costo_reubicar_cop: 0,
    costo_oportunidad_estimado_cop: 1_600_000,
    justificacion: "Taludes con grietas.",
  },
  {
    id_zona: "ZF-01",
    tipo_amenaza: "incendio_forestal",
    medida: "vigilar",
    orden: 3,
    n_inmuebles: 30,
    n_hogares: 30,
    n_personas: 110,
    n_criticos: 2,
    puntaje_promedio: 48,
    meta_reduccion_criticos: 1,
    costo_mitigar_cop: 200_000,
    costo_reubicar_cop: 0,
    costo_oportunidad_estimado_cop: 0,
    justificacion: "Vigilancia estacional.",
  },
];

const inmuebles = [
  { id_inmueble: "INM-1", id_zona: "ZI-01", nivel: "critico" },
  { id_inmueble: "INM-2", id_zona: "ZI-01", nivel: "alto" },
  { id_inmueble: "INM-3", id_zona: "ZI-02", nivel: "critico" },
];

test("costosZona: prevención suma mitigar y reubicar; ahorro es emergencia / prevención", () => {
  const c = costosZona(planes[0]);
  assert.equal(c.prevencionCop, 1_500_000);
  assert.equal(c.emergenciaCop, 3_200_000);
  assert.equal(c.factor, 2.1);
  assert.equal(c.pctPrevencion, 32);
});

test("costosZona: sin prevención no divide por cero", () => {
  const c = costosZona({ ...planes[2], costo_mitigar_cop: 0, costo_reubicar_cop: 0 });
  assert.equal(c.factor, 0);
  assert.equal(c.pctPrevencion, 0);
});

test("nivelZona: crítico si hay predios críticos, si no alto/medio por puntaje", () => {
  assert.equal(nivelZona(planes[0]), "Crítico");
  assert.equal(nivelZona({ ...planes[1], n_criticos: 0, puntaje_promedio: 63 }), "Alto");
  assert.equal(nivelZona({ ...planes[1], n_criticos: 0, puntaje_promedio: 40 }), "Medio");
});

test("filtrarPlanes: ordena por prioridad y aplica filtro por medida y crítico", () => {
  const todos = filtrarPlanes(planes, "todos", "");
  assert.deepEqual(todos.map((p) => p.id_zona), ["ZI-01", "ZI-02", "ZF-01"]);
  assert.deepEqual(filtrarPlanes(planes, "criticos", "").map((p) => p.id_zona), ["ZI-01", "ZF-01"]);
  assert.deepEqual(filtrarPlanes(planes, "mitigacion", "").map((p) => p.id_zona), ["ZI-01", "ZI-02"]);
  assert.deepEqual(filtrarPlanes(planes, "vigilancia", "").map((p) => p.id_zona), ["ZF-01"]);
});

test("filtrarPlanes: búsqueda por zona, amenaza o medida (sin distinguir mayúsculas)", () => {
  assert.deepEqual(filtrarPlanes(planes, "todos", "zi-02").map((p) => p.id_zona), ["ZI-02"]);
  assert.deepEqual(filtrarPlanes(planes, "todos", "INCENDIO").map((p) => p.id_zona), ["ZF-01"]);
  assert.deepEqual(filtrarPlanes(planes, "todos", "reubicar").map((p) => p.id_zona), ["ZI-01"]);
  assert.equal(filtrarPlanes(planes, "todos", "no existe").length, 0);
});

test("contarFiltros coincide con los conteos mostrados en los chips", () => {
  assert.deepEqual(contarFiltros(planes), {
    todos: 3,
    criticos: 2,
    mitigacion: 2,
    vigilancia: 1,
  });
});

test("alertasDesdePlanes: una alerta por zona con críticos, con IDs del plan", () => {
  const alertas = alertasDesdePlanes(planes);
  assert.deepEqual(alertas.map((a) => a.id_zona), ["ZI-01", "ZF-01"]);
  assert.equal(alertas[0].id, "ALT-2026-041");
  assert.equal(alertas[0].nivel, "critica");
  assert.equal(alertas[0].origen, "plan");
  assert.ok(alertas[0].mensaje.includes("ZI-01"));
});

test("crearAlertaManual: ID secuencial y canal o mensaje por defecto", () => {
  const a = crearAlertaManual(planes[1], "alta", ["Línea 123", "Brigada L2"], "", 0);
  assert.equal(a.id, "ALT-2026-042");
  assert.equal(a.origen, "manual");
  assert.equal(a.canal, "Enviada · Línea 123 + Brigada L2");
  assert.equal(a.mensaje, mensajeAlertaManual(planes[1], "alta"));

  const sinCanal = crearAlertaManual(planes[1], "critica", [], "  ", 1);
  assert.equal(sinCanal.id, "ALT-2026-043");
  assert.equal(sinCanal.canal, "Enviada · sin canal");
});

test("mensajes de alerta no incluyen coordenadas ni datos personales", () => {
  const msg = mensajeAlertaManual(planes[0], "critica");
  assert.ok(!/\d+\.\d+/.test(msg), "no debe contener coordenadas decimales");
  assert.ok(!/INM-|cédula|cedula|teléfono|telefono/i.test(msg));
});

test("resumenEncabezado: predios, críticos y prevención total", () => {
  const r = resumenEncabezado(inmuebles, planes);
  assert.equal(r.predios, 3);
  assert.equal(r.criticos, 2);
  assert.equal(r.prevencionCop, 1_500_000 + 800_000 + 200_000);
});

test("copCorto formatea millones y miles en COP", () => {
  assert.equal(copCorto(1_500_000), "$1,5M");
  assert.equal(copCorto(850_000), "$850 mil");
  assert.equal(copCorto(420), "$420");
  assert.equal(copCorto(Number.NaN), "—");
});

test("construirCsvPlan: cabecera, orden por prioridad y escape de comas", () => {
  const csv = construirCsvPlan([
    { ...planes[1], justificacion: "uno, dos" },
    planes[0],
  ]);
  const lineas = csv.split("\n");
  assert.equal(
    lineas[0],
    "orden,id_zona,tipo_amenaza,medida,n_inmuebles,n_criticos,n_hogares,n_personas,puntaje_promedio,costo_prevencion_cop,costo_emergencia_cop",
  );
  assert.ok(lineas[1].startsWith("1,ZI-01,inundacion,Reubicar,"));
  assert.ok(lineas[2].startsWith("2,ZI-02,deslizamiento,Mitigar,"));
  assert.equal(lineas.length, 3);
});

test("construirCsvPlan: excluir zonas sin críticos y escapar comillas", () => {
  const csv = construirCsvPlan(
    [{ ...planes[0], tipo_amenaza: 'inund "fuerte"' }, planes[1]],
    false,
  );
  const lineas = csv.split("\n");
  assert.equal(lineas.length, 2);
  assert.ok(lineas[1].includes('"inund ""fuerte"""'));
});
