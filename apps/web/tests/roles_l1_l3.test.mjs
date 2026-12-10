// Ejecutar: node --test apps/web/tests/roles_l1_l3.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  accionesPreparacion,
  CANALES_OFICIALES_VERIFICADOS,
  canalesParaAmenaza,
  nivelZonaFamilias,
} from "../lib/familiasView.ts";
import {
  ordenarPlanesPrioridad,
  resumenPortafolio,
} from "../lib/monitoreoView.ts";

const planes = [
  {
    id_zona: "ZF-01",
    tipo_amenaza: "incendio_forestal",
    medida: "comunicar",
    orden: 3,
    n_inmuebles: 30,
    n_hogares: 30,
    n_personas: 110,
    n_criticos: 0,
    puntaje_promedio: 48,
    meta_reduccion_criticos: 0,
    costo_mitigar_cop: 0,
    costo_reubicar_cop: 0,
    costo_oportunidad_estimado_cop: 0,
    justificacion: "Seguimiento",
  },
  {
    id_zona: "ZD-02",
    tipo_amenaza: "deslizamiento",
    medida: "vigilar",
    orden: 2,
    n_inmuebles: 45,
    n_hogares: 50,
    n_personas: 190,
    n_criticos: 0,
    puntaje_promedio: 64,
    meta_reduccion_criticos: 2,
    costo_mitigar_cop: 50000000,
    costo_reubicar_cop: 50000000,
    costo_oportunidad_estimado_cop: 250000000,
    justificacion: "Ladera",
  },
  {
    id_zona: "ZI-01",
    tipo_amenaza: "inundacion",
    medida: "mitigar",
    orden: 1,
    n_inmuebles: 95,
    n_hogares: 110,
    n_personas: 497,
    n_criticos: 18,
    puntaje_promedio: 82,
    meta_reduccion_criticos: 10,
    costo_mitigar_cop: 100000000,
    costo_reubicar_cop: 0,
    costo_oportunidad_estimado_cop: 550000000,
    justificacion: "Arroyo",
  },
];

test("01. nivelZonaFamilias clasifica alto, medio y bajo sin exponer puntajes", () => {
  assert.equal(nivelZonaFamilias(planes[2]), "alto");
  assert.equal(nivelZonaFamilias(planes[1]), "medio");
  assert.equal(nivelZonaFamilias(planes[0]), "bajo");
});

test("02. accionesPreparacion devuelve 3 acciones concretas para inundacion", () => {
  const acc = accionesPreparacion("inundacion");
  assert.equal(acc.length, 3);
  assert.ok(acc.some((a) => /drenajes/i.test(a)));
});

test("03. accionesPreparacion devuelve 3 acciones para deslizamiento e incendio_forestal", () => {
  assert.equal(accionesPreparacion("deslizamiento").length, 3);
  assert.equal(accionesPreparacion("incendio_forestal").length, 3);
});

test("04. accionesPreparacion usa acciones generales si la amenaza es desconocida", () => {
  const acc = accionesPreparacion("otra");
  assert.equal(acc.length, 3);
  assert.ok(acc.some((a) => /canales oficiales/i.test(a)));
});

test("05. canalesParaAmenaza incluye 123 y Defensa Civil 144 para inundacion", () => {
  const canales = canalesParaAmenaza("inundacion");
  assert.ok(canales.every((c) => c.verificado === true));
  assert.ok(canales.some((c) => c.contacto === "123"));
  assert.ok(canales.some((c) => c.contacto === "144"));
});

test("06. canalesParaAmenaza excluye Defensa Civil 144 para incendio_forestal", () => {
  const canales = canalesParaAmenaza("incendio_forestal");
  assert.ok(canales.some((c) => c.contacto === "123"));
  assert.ok(!canales.some((c) => c.contacto === "144"));
});

test("07. canalesParaAmenaza nunca retorna canales no verificados", () => {
  const lista = [
    ...CANALES_OFICIALES_VERIFICADOS,
    {
      id: "fake",
      nombre: "Línea no oficial",
      entidad: "Desconocida",
      tipo: "emergencia",
      contacto: "999",
      para_que: "No usar",
      amenazas: ["todas"],
      verificado: false,
    },
  ];
  const canales = canalesParaAmenaza("inundacion", lista);
  assert.ok(!canales.some((c) => c.id === "fake"));
});

test("08. ordenarPlanesPrioridad ordena por orden ascendente sin mutar el arreglo original", () => {
  const copiaIds = planes.map((p) => p.id_zona);
  const ordenados = ordenarPlanesPrioridad(planes);
  assert.deepEqual(ordenados.map((p) => p.id_zona), ["ZI-01", "ZD-02", "ZF-01"]);
  assert.deepEqual(planes.map((p) => p.id_zona), copiaIds);
});

test("09. resumenPortafolio calcula totales de inmuebles, criticos, costos y factor de ahorro", () => {
  const r = resumenPortafolio(planes);
  assert.equal(r.totalZonas, 3);
  assert.equal(r.totalInmuebles, 170);
  assert.equal(r.totalCriticos, 18);
  assert.equal(r.metaReduccionCriticos, 12);
  assert.equal(r.costoPrevencionCop, 200000000);
  assert.equal(r.costoOportunidadCop, 800000000);
  assert.equal(r.factorAhorro, 4);
});

test("10. resumenPortafolio maneja lista vacia con factorAhorro 0 sin NaN", () => {
  const r = resumenPortafolio([]);
  assert.equal(r.totalZonas, 0);
  assert.equal(r.factorAhorro, 0);
  assert.ok(Number.isFinite(r.factorAhorro));
});
