// Ejecutar: node --test apps/web/tests/campo.test.mjs (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  actualizarFotos,
  cargarVisita,
  checklistPara,
  guardarVisita,
  MAX_FOTOS,
  MOTIVOS_SIN_ACCESO,
  progresoChecklist,
  visitaParaQvac,
  visitaVacia,
} from "../lib/visitas.ts";
import {
  contarResumenCampo,
  derivarAlertasBrigada,
  filtrarInmueblesCampo,
} from "../lib/campoFiltros.ts";

const sampleInmuebles = [
  { id_inmueble: "INM-00142", id_zona: "ZI-01", barrio: "La Esperanza", localidad: "Sur", tipo_amenaza: "inundacion", latitud: 10.98, longitud: -74.78, puntaje: 87, nivel: "critico", num_personas: 5, num_hogares: 1, menores_5: 1, adultos_mayores: 1, personas_discapacidad: 0, factores_top: "cauce", rank: 1 },
  { id_inmueble: "INM-00158", id_zona: "ZI-01", barrio: "La Esperanza", localidad: "Sur", tipo_amenaza: "inundacion", latitud: 10.98, longitud: -74.78, puntaje: 84, nivel: "critico", num_personas: 4, num_hogares: 1, menores_5: 0, adultos_mayores: 1, personas_discapacidad: 0, factores_top: "drenaje", rank: 2 },
  { id_inmueble: "INM-00203", id_zona: "ZD-02", barrio: "El Bosque", localidad: "Sur", tipo_amenaza: "deslizamiento", latitud: 10.97, longitud: -74.79, puntaje: 74, nivel: "alto", num_personas: 3, num_hogares: 1, menores_5: 0, adultos_mayores: 0, personas_discapacidad: 0, factores_top: "talud", rank: 3 },
  { id_inmueble: "INM-00304", id_zona: "ZF-01", barrio: "Las Flores", localidad: "Norte", tipo_amenaza: "incendio_forestal", latitud: 11.01, longitud: -74.81, puntaje: 62, nivel: "medio", num_personas: 2, num_hogares: 1, menores_5: 0, adultos_mayores: 0, personas_discapacidad: 0, factores_top: "vegetacion", rank: 4 },
];

const samplePlanes = [
  { id_zona: "ZF-01", tipo_amenaza: "incendio_forestal", medida: "vigilar", orden: 3, n_inmuebles: 30, n_hogares: 30, n_personas: 110, n_criticos: 0, puntaje_promedio: 52, meta_reduccion_criticos: 0, costo_mitigar_cop: 0, costo_reubicar_cop: 0, costo_oportunidad_estimado_cop: 0, justificacion: "Bajo" },
  { id_zona: "ZD-02", tipo_amenaza: "deslizamiento", medida: "reubicar", orden: 2, n_inmuebles: 40, n_hogares: 45, n_personas: 180, n_criticos: 3, puntaje_promedio: 76, meta_reduccion_criticos: 2, costo_mitigar_cop: 100, costo_reubicar_cop: 200, costo_oportunidad_estimado_cop: 300, justificacion: "Ladera" },
  { id_zona: "ZI-01", tipo_amenaza: "inundacion", medida: "mitigar", orden: 1, n_inmuebles: 95, n_hogares: 110, n_personas: 497, n_criticos: 18, puntaje_promedio: 82, meta_reduccion_criticos: 10, costo_mitigar_cop: 100, costo_reubicar_cop: 200, costo_oportunidad_estimado_cop: 500, justificacion: "Arroyo" },
];

test("01. checklistPara incluye socializacion de la medida y los items de inundacion", () => {
  const items = checklistPara("inundacion");
  const ids = items.map((i) => i.id);
  assert.ok(ids.includes("socializacion"));
  assert.ok(ids.includes("drenaje"));
  assert.ok(ids.includes("marcas_agua"));
  assert.ok(ids.includes("foto"));
});

test("02. checklistPara carga items especificos de deslizamiento e incendio_forestal", () => {
  const desl = checklistPara("deslizamiento").map((i) => i.id);
  const inc = checklistPara("incendio_forestal").map((i) => i.id);
  assert.ok(desl.includes("grietas") && desl.includes("muro_drenaje"));
  assert.ok(inc.includes("vegetacion") && inc.includes("acceso"));
});

test("03. checklistPara con amenaza desconocida retorna solo los items comunes", () => {
  const items = checklistPara("desconocida");
  assert.equal(items.length, 4);
  assert.deepEqual(items.map((i) => i.id), ["estructura", "vulnerables", "socializacion", "foto"]);
});

test("04. visitaVacia inicializa estado pendiente, 0 fotos y motivoSinAcceso vacio", () => {
  const v = visitaVacia();
  assert.equal(v.estado, "pendiente");
  assert.equal(v.fotos, 0);
  assert.equal(v.motivoSinAcceso, "");
  assert.deepEqual(v.checklist, {});
});

test("05. actualizarFotos respeta limites 0..MAX_FOTOS y marca el item foto automaticamente", () => {
  let v = visitaVacia();
  v = actualizarFotos(v, -1);
  assert.equal(v.fotos, 0);
  assert.equal(v.checklist.foto, null);

  v = actualizarFotos(v, 1);
  assert.equal(v.fotos, 1);
  assert.equal(v.checklist.foto, true);

  v = actualizarFotos(v, 10);
  assert.equal(v.fotos, MAX_FOTOS);
  assert.equal(v.checklist.foto, true);

  v = actualizarFotos(v, -MAX_FOTOS);
  assert.equal(v.fotos, 0);
  assert.equal(v.checklist.foto, null);
});

test("06. progresoChecklist cuenta items marcados como true o false e ignora null", () => {
  const items = checklistPara("inundacion");
  const v = {
    ...visitaVacia(),
    checklist: { drenaje: true, estructura: false, socializacion: null },
  };
  const prog = progresoChecklist(v, items);
  assert.equal(prog.completados, 2);
  assert.equal(prog.total, items.length);
});

test("07. visitaParaQvac incluye motivoSinAcceso cuando estado es no_se_pudo", () => {
  const items = checklistPara("inundacion");
  const v = {
    ...visitaVacia(),
    estado: "no_se_pudo",
    motivoSinAcceso: MOTIVOS_SIN_ACCESO[0],
    notas: "Calle cerrada por corriente",
  };
  const payload = visitaParaQvac(v, items);
  assert.equal(payload.estado, "no_se_pudo");
  assert.match(payload.notas, /^\[Sin acceso: Vía inundada\] Calle cerrada/);
});

test("08. visitaParaQvac omite motivoSinAcceso cuando estado es realizada", () => {
  const items = checklistPara("inundacion");
  const v = {
    ...visitaVacia(),
    estado: "realizada",
    motivoSinAcceso: "Vía inundada",
    notas: "Visita completada sin novedad",
  };
  const payload = visitaParaQvac(v, items);
  assert.equal(payload.notas, "Visita completada sin novedad");
});

test("09. filtrarInmueblesCampo filtra correctamente por todos, sin_visita, criticos y sin_acceso", () => {
  const estados = {
    "INM-00142": "pendiente",
    "INM-00158": "no_se_pudo",
    "INM-00203": "realizada",
    "INM-00304": "pendiente",
  };
  assert.equal(filtrarInmueblesCampo(sampleInmuebles, "todos", estados).length, 4);
  assert.deepEqual(
    filtrarInmueblesCampo(sampleInmuebles, "sin_visita", estados).map((i) => i.id_inmueble),
    ["INM-00142", "INM-00158", "INM-00304"],
  );
  assert.deepEqual(
    filtrarInmueblesCampo(sampleInmuebles, "criticos", estados).map((i) => i.id_inmueble),
    ["INM-00142", "INM-00158"],
  );
  assert.deepEqual(
    filtrarInmueblesCampo(sampleInmuebles, "sin_acceso", estados).map((i) => i.id_inmueble),
    ["INM-00158"],
  );
});

test("10. contarResumenCampo calcula totales de pendientes, criticos sin visita, realizadas y sin acceso", () => {
  const estados = {
    "INM-00142": "pendiente",
    "INM-00158": "no_se_pudo",
    "INM-00203": "realizada",
    "INM-00304": "pendiente",
  };
  const r = contarResumenCampo(sampleInmuebles, estados);
  assert.deepEqual(r, {
    total: 4,
    pendientes: 3,
    criticosSinVisita: 2,
    realizadas: 1,
    sinAcceso: 1,
  });
});

test("11. derivarAlertasBrigada excluye zonas sin criticos y ordena por prioridad del plan L1", () => {
  const alertas = derivarAlertasBrigada(samplePlanes);
  assert.equal(alertas.length, 2);
  assert.equal(alertas[0].id, "ALT-2026-041");
  assert.equal(alertas[0].id_zona, "ZI-01");
  assert.equal(alertas[0].nivel, "critica");
  assert.equal(alertas[1].id, "ALT-2026-040");
  assert.equal(alertas[1].id_zona, "ZD-02");
  assert.equal(alertas[1].nivel, "alta");
});

test("12. cargarVisita y guardarVisita no fallan cuando localStorage no existe (entorno SSR/Node)", () => {
  assert.doesNotThrow(() => guardarVisita("INM-00142", visitaVacia()));
  const cargada = cargarVisita("INM-00142");
  assert.equal(cargada.estado, "pendiente");
  assert.equal(cargada.fotos, 0);
});
