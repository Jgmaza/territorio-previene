import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { proyectarZonas, rutaPrioridad } from "../lib/landingMapa.ts";

const geo = JSON.parse(readFileSync(new URL("../public/data/zonas_amenaza.geojson", import.meta.url), "utf8"));
const planes = Papa.parse(readFileSync(new URL("../public/data/plan_zonas.csv", import.meta.url), "utf8"), {
  header: true,
  skipEmptyLines: true,
}).data.map((p) => ({ id_zona: p.id_zona, orden: Number(p.orden), medida: p.medida, nivel: "Medio" }));

const mapa = proyectarZonas(geo, planes);

test("el plano de la landing tiene una entrada por zona del plan, en orden de prioridad", () => {
  assert.equal(mapa.resumen.length, planes.length);
  const ordenes = mapa.resumen.map((z) => z.orden);
  assert.deepEqual(ordenes, [...ordenes].sort((a, b) => a - b));
  assert.equal(mapa.resumen[0].orden, 1);
});

test("todas las coordenadas proyectadas caen dentro del viewBox", () => {
  const nums = [...mapa.zonas, ...mapa.cauces].flatMap((z) => z.d.match(/-?\d+(\.\d+)?/g).map(Number));
  for (let i = 0; i < nums.length; i += 2) {
    assert.ok(nums[i] >= 0 && nums[i] <= mapa.ancho, `x fuera: ${nums[i]}`);
    assert.ok(nums[i + 1] >= 0 && nums[i + 1] <= mapa.alto, `y fuera: ${nums[i + 1]}`);
  }
});

test("la zona alta se dibuja encima de la media y los cauces van aparte", () => {
  const i = mapa.zonas.findIndex((z) => z.nivelAmenaza === "alta");
  assert.ok(mapa.zonas.slice(i).every((z) => z.nivelAmenaza === "alta"));
  assert.ok(mapa.cauces.length > 0);
});

test("el plano solo lleva zonas: ningún dato de predios ni hogares", () => {
  const texto = JSON.stringify(mapa);
  assert.doesNotMatch(texto, /INM-|hogar|persona|cedula/i);
});

test("la ruta une las cinco primeras zonas del plan", () => {
  assert.equal((rutaPrioridad(mapa.resumen, 5).match(/[ML]/g) ?? []).length, 5);
});
