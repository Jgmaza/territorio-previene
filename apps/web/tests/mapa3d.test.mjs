// Ejecutar: node --test apps/web/tests/mapa3d.test.mjs   (Node >= 22: carga .ts con type-stripping)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { alturaZona, decodificarLinea, origenDeZonas, zonasDesdeGeojson } from "../lib/mapa3d/datos.ts";

const leer = (f) => readFileSync(new URL(`../public/data/${f}`, import.meta.url), "utf8");
const geojson = JSON.parse(leer("zonas_amenaza.geojson"));
const base = JSON.parse(leer("mapa_base.json"));
const NUM = ["orden", "n_inmuebles", "n_criticos", "n_altos", "puntaje_promedio"];
const planes = Papa.parse(leer("plan_zonas.csv"), { header: true, skipEmptyLines: true }).data.map((p) => {
  const q = { ...p };
  for (const k of NUM) q[k] = Number(p[k]);
  return q;
});

test("mapa base: mismo origen que las zonas (si no, las zonas quedan corridas sobre las calles)", () => {
  const o = origenDeZonas(geojson);
  assert.ok(Math.abs(o.lat - base.origen.lat) < 1e-5, `lat ${o.lat} vs ${base.origen.lat}`);
  assert.ok(Math.abs(o.lon - base.origen.lon) < 1e-5, `lon ${o.lon} vs ${base.origen.lon}`);
});

test("mapa base: las líneas se decodifican en km y quedan dentro del recuadro de la ciudad", () => {
  assert.deepEqual(decodificarLinea([1000, -2000, 500, 0, -250, 1000]), [[1, -2], [1.5, -2], [1.25, -1]]);
  for (const capa of ["principales", "calles", "agua", "cauces"]) {
    assert.ok(base[capa].length > 0, `capa ${capa} vacía`);
    for (const l of base[capa]) {
      for (const [x, y] of decodificarLinea(l)) {
        assert.ok(Math.abs(x) < 12 && Math.abs(y) < 12, `${capa}: punto fuera del recuadro (${x}, ${y})`);
      }
    }
  }
});

test("zonas: una por plan, con bloque, placa, nivel y altura; ordenadas por prioridad", () => {
  const zonas = zonasDesdeGeojson(geojson, planes);
  assert.equal(zonas.length, planes.length);
  assert.deepEqual(zonas.map((z) => z.orden), [...zonas.map((z) => z.orden)].sort((a, b) => a - b));
  for (const z of zonas) {
    assert.ok(z.nucleo.length > 0, `${z.id_zona} sin bloque de amenaza alta`);
    assert.ok(z.borde.length > 0, `${z.id_zona} sin placa de amenaza media`);
    assert.ok(["alto", "medio", "bajo"].includes(z.nivel), `${z.id_zona} sin nivel`);
    assert.ok(z.altura >= 0.1 && z.altura <= 0.6, `${z.id_zona} altura ${z.altura}`);
    assert.ok(z.barrios.length > 0, `${z.id_zona} sin barrios`);
    if (z.amenaza === "inundacion") assert.ok(z.cauces.length > 0, `${z.id_zona} sin cauce`);
  }
  // Más riesgo promedio, bloque más alto.
  assert.ok(alturaZona(37.8) > alturaZona(21.6));
});

test("zonas: la maqueta pública no lleva datos por vivienda (Ley 1581)", () => {
  const txt = JSON.stringify(zonasDesdeGeojson(geojson, planes));
  for (const prohibido of ["INM-", "latitud", "longitud", "cedula", "menores_5", "adultos_mayores", "costo"]) {
    assert.ok(!txt.includes(prohibido), `la maqueta no debe contener "${prohibido}"`);
  }
});

test("zonas: sin plan la zona queda sin nivel pero se dibuja", () => {
  const zonas = zonasDesdeGeojson(geojson, []);
  assert.ok(zonas.length > 0);
  assert.ok(zonas.every((z) => z.nivel === null && z.altura === alturaZona(18)));
});

test("zonas: coordenadas redondeadas al metro (viajan del servidor a la página)", () => {
  const zonas = zonasDesdeGeojson(geojson, planes);
  const todos = zonas.flatMap((z) => [...z.nucleo.flat(), ...z.borde.flat(), ...z.cauces.flat(), z.centro]).flat();
  assert.ok(todos.length > 100);
  assert.ok(todos.every((v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6));
  assert.ok(JSON.stringify(zonas).length < 120_000, `pesa ${JSON.stringify(zonas).length} bytes`);
});

test("suavizar: redondea los polígonos sin sacarlos de su recuadro y deja los cauces igual", async () => {
  const { suavizar, suavizarPoligonos } = await import("../lib/mapa3d/datos.ts");
  const cuadro = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]];
  const s = suavizar(cuadro);
  assert.equal(s.length, 16); // 4 lados, dos vueltas de Chaikin
  assert.ok(s.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1));

  const suave = suavizarPoligonos(geojson);
  assert.equal(suave.features.length, geojson.features.length);
  suave.features.forEach((f, i) => {
    const g = f.geometry;
    if (g.type === "Polygon" || g.type === "MultiPolygon") {
      const anillos = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
      for (const r of anillos) assert.deepEqual(r[0], r.at(-1), "anillo cerrado");
    } else {
      assert.deepEqual(g, geojson.features[i].geometry, "las líneas no cambian");
    }
  });
});

test("suavizarLinea: curva que conserva los extremos y no se sale del trazo original", async () => {
  const { suavizarLinea, suavizarLineas } = await import("../lib/mapa3d/datos.ts");
  const quebrada = [[0, 0], [1, 1], [2, 0], [3, 1]];
  const c = suavizarLinea(quebrada);
  assert.deepEqual(c[0], quebrada[0]);
  assert.deepEqual(c.at(-1), quebrada.at(-1));
  assert.ok(c.length > quebrada.length * 4);
  assert.ok(c.every(([x, y]) => x >= 0 && x <= 3 && y >= 0 && y <= 1));

  const suave = suavizarLineas(geojson);
  suave.features.forEach((f, i) => {
    if (f.geometry.type === "LineString") assert.ok(f.geometry.coordinates.length > geojson.features[i].geometry.coordinates.length);
    else assert.deepEqual(f.geometry, geojson.features[i].geometry, "los polígonos no cambian");
  });
});
