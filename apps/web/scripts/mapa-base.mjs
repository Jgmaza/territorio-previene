#!/usr/bin/env node
/**
 * Hornea el mapa base del hero 3D de la landing (public/data/mapa_base.json) desde OpenStreetMap.
 * Se corre a mano, una vez: la página no llama a ningún servicio de mapas en vivo.
 *
 *   node scripts/mapa-base.mjs                 # consulta Overpass y escribe public/data/mapa_base.json
 *   node scripts/mapa-base.mjs --in osm.json   # reusa una respuesta guardada (sin red)
 *   node scripts/mapa-base.mjs --save osm.json # guarda la respuesta cruda de Overpass
 *
 * Salida en metros enteros respecto al centro de las zonas (x = este, y = norte), con las líneas
 * simplificadas y codificadas como diferencias (primer punto absoluto). Datos © OpenStreetMap contributors (ODbL): la landing lo acredita en el pie.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(AQUI, "..");
const args = process.argv.slice(2);
const opt = (k, d = "") => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d;
};

// Centro del recuadro de las zonas: el hero proyecta los polígonos con el mismo origen.
const zonas = JSON.parse(fs.readFileSync(path.join(WEB, "public/data/zonas_amenaza.geojson"), "utf8"));
const lons = [];
const lats = [];
const recorrer = (c) => (typeof c[0] === "number" ? (lons.push(c[0]), lats.push(c[1])) : c.forEach(recorrer));
zonas.features.forEach((f) => recorrer(f.geometry.coordinates));
const LAT0 = (Math.min(...lats) + Math.max(...lats)) / 2;
const LON0 = (Math.min(...lons) + Math.max(...lons)) / 2;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110574;
const proyectar = (lat, lon) => [(lon - LON0) * KX, (lat - LAT0) * KY];

// Recuadro: las zonas más ~2 km por lado, para que la ciudad siga más allá de ellas.
const MARGEN_M = 2000;
const S = Math.min(...lats) - MARGEN_M / KY;
const N = Math.max(...lats) + MARGEN_M / KY;
const W = Math.min(...lons) - MARGEN_M / KX;
const E = Math.max(...lons) + MARGEN_M / KX;
const bb = [S, W, N, E].map((v) => v.toFixed(5)).join(",");

const QUERY = `[out:json][timeout:120];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link)$"](${bb});
  way["highway"~"^(residential|unclassified|living_street)$"](${bb});
  way["waterway"~"^(river|canal|stream)$"](${bb});
  way["natural"="water"](${bb});
  relation["natural"="water"](${bb});
  way["natural"="coastline"](${bb});
);
out geom qt;`;

async function overpass() {
  const entrada = opt("in");
  if (entrada) return JSON.parse(fs.readFileSync(entrada, "utf8"));
  const servidores = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];
  for (let intento = 0; intento < 6; intento++) {
    const url = servidores[intento % servidores.length];
    let r;
    let texto;
    try {
      r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": "mapa-base-bake/1.0" },
        body: `data=${encodeURIComponent(QUERY)}`,
        signal: AbortSignal.timeout(150_000),
      });
      texto = await r.text();
    } catch (e) {
      console.error(`overpass ${url}: ${e.cause?.code ?? e.name}, reintento`);
      continue;
    }
    if (r.ok) {
      try {
        const j = JSON.parse(texto);
        if (opt("save")) fs.writeFileSync(opt("save"), texto);
        return j;
      } catch {
        // Overpass responde XML cuando se agota o está saturado, aun con HTTP 200.
      }
    }
    console.error(`overpass ${url}: HTTP ${r.status} ${texto.replace(/\s+/g, " ").slice(0, 160)}… reintento`);
    await new Promise((ok) => setTimeout(ok, 5000 * (intento + 1)));
  }
  throw new Error("Overpass no respondió");
}

/** Douglas-Peucker sobre puntos en metros. */
function simplificar(pts, tol) {
  if (pts.length < 3) return pts;
  const marca = new Uint8Array(pts.length);
  marca[0] = marca[pts.length - 1] = 1;
  const pila = [[0, pts.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy) || 1;
    let max = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L;
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (max > tol) {
      marca[idx] = 1;
      pila.push([a, idx], [idx, b]);
    }
  }
  return pts.filter((_, i) => marca[i]);
}

/** Primer punto absoluto y luego diferencias, en metros enteros: comprime mucho mejor. */
const plano = (pts) => {
  const r = [];
  let px = 0;
  let py = 0;
  for (const [x, y] of pts) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    r.push(ix - px, iy - py);
    px = ix;
    py = iy;
  }
  return r;
};
const PRINCIPAL = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$/;

// Recuadro en metros: Overpass devuelve ríos y costas enteros (cientos de km), aquí se recortan.
const [X0, Y0] = proyectar(S, W);
const [X1, Y1] = proyectar(N, E);
const dentro = ([x, y]) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
const mezcla = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/** Liang-Barsky: el tramo [t0, t1] del segmento p-q que cae en el recuadro, o null. */
function tramo(p, q) {
  let t0 = 0;
  let t1 = 1;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  for (const [pp, qq] of [[-dx, p[0] - X0], [dx, X1 - p[0]], [-dy, p[1] - Y0], [dy, Y1 - p[1]]]) {
    if (pp === 0) {
      if (qq < 0) return null;
      continue;
    }
    const r = qq / pp;
    if (pp < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [t0, t1];
}

/** Una polilínea recortada al recuadro: puede partirse en varios pedazos. */
function recortar(pts) {
  const pedazos = [];
  let actual = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const r = tramo(pts[i], pts[i + 1]);
    if (!r) {
      if (actual) pedazos.push(actual);
      actual = null;
      continue;
    }
    if (!actual) actual = [mezcla(pts[i], pts[i + 1], r[0])];
    actual.push(mezcla(pts[i], pts[i + 1], r[1]));
    if (r[1] < 1) {
      pedazos.push(actual);
      actual = null;
    }
  }
  if (actual) pedazos.push(actual);
  return pedazos.filter((x) => x.length > 1);
}

const osm = await overpass();
const salida = { principales: [], calles: [], agua: [], cauces: [] };
let puntos = 0;

const geometrias = (el) => {
  if (el.type === "way" && el.geometry) return [el.geometry];
  if (el.type === "relation") return (el.members ?? []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry);
  return [];
};

for (const el of osm.elements) {
  const t = el.tags ?? {};
  for (const g of geometrias(el)) {
    const pts = g.map((p) => proyectar(p.lat, p.lon));
    const [destino, tol] =
      t.highway && PRINCIPAL.test(t.highway) ? [salida.principales, 4]
      : t.highway ? [salida.calles, 6]
      : t.natural === "water" || t.natural === "coastline" || t.waterway === "river" ? [salida.agua, 8]
      : t.waterway ? [salida.cauces, 6]
      : [null, 0];
    if (!destino) continue;
    for (const pedazo of pts.every(dentro) ? [pts] : recortar(pts)) {
      const s = simplificar(pedazo, tol);
      if (s.length < 2) continue;
      puntos += s.length;
      destino.push(plano(s));
    }
  }
}

const doc = {
  fuente: "© OpenStreetMap contributors (ODbL)",
  generado: new Date().toISOString().slice(0, 10),
  origen: { lat: +LAT0.toFixed(6), lon: +LON0.toFixed(6) },
  unidades: "metros (x este, y norte); cada línea: primer punto absoluto y luego diferencias",
  ...salida,
};
const destino = path.join(WEB, "public/data/mapa_base.json");
fs.writeFileSync(destino, JSON.stringify(doc));
const kb = (fs.statSync(destino).size / 1024).toFixed(0);
console.log(
  `mapa_base.json: ${kb} KB, ${puntos} puntos · principales ${salida.principales.length}, calles ${salida.calles.length}, agua ${salida.agua.length}, cauces ${salida.cauces.length}`,
);
