/**
 * Datos del mapa 3D del hero de la landing. Funciones puras (sin three ni DOM) para poder probarlas.
 *
 * Unidades: kilómetros respecto al centro del recuadro de las zonas, x = este, y = norte. El mapa base
 * (public/data/mapa_base.json, de scripts/mapa-base.mjs) usa el mismo origen, en metros.
 *
 * Privacidad (Ley 1581): la landing es pública, así que el modelo solo lleva zonas y sus agregados,
 * nunca viviendas individuales (igual que el mapa ciudadano).
 */
import type { FeatureCollection, Geometry, Position } from "geojson";
import type { PlanZona } from "../types";
import { nivelZonaFamilias, type NivelZonaCiudadano } from "../familiasView.ts";

export type Punto = [number, number];

export interface MapaBase {
  fuente: string;
  origen: { lat: number; lon: number };
  principales: number[][];
  calles: number[][];
  agua: number[][];
  cauces: number[][];
}

export interface ZonaMapa {
  id_zona: string;
  nombre: string;
  amenaza: string;
  barrios: string[];
  /** Nivel ciudadano de la zona (el mismo que ve la familia); null si la zona no tiene plan. */
  nivel: NivelZonaCiudadano | null;
  /** Riesgo promedio de la zona (plan_zonas.puntaje_promedio). */
  puntaje: number;
  /** Prioridad del plan (1 = primera). */
  orden: number;
  /** Altura del bloque de amenaza alta, en km. */
  altura: number;
  /** Anillos exteriores de amenaza alta (el bloque). */
  nucleo: Punto[][];
  /** Anillos exteriores de amenaza media (la placa). */
  borde: Punto[][];
  /** Cauces que la zona sigue. */
  cauces: Punto[][];
  centro: Punto;
}

const KY = 110574;
const kx = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);

/** Centro del recuadro de todas las coordenadas de las zonas (el mismo que usa scripts/mapa-base.mjs). */
export function origenDeZonas(geojson: FeatureCollection): { lat: number; lon: number } {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const recorrer = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number") {
      const [lon, lat] = c as Position;
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      return;
    }
    for (const x of c) recorrer(x);
  };
  for (const f of geojson.features) if (f.geometry && "coordinates" in f.geometry) recorrer(f.geometry.coordinates);
  return { lat: (minLat + maxLat) / 2, lon: (minLon + maxLon) / 2 };
}

const metro = (km: number) => Math.round(km * 1000) / 1000;

/** lon/lat → km respecto al origen, redondeado al metro (las zonas viajan del servidor a la página). */
export function proyector(origen: { lat: number; lon: number }) {
  const KX = kx(origen.lat);
  return ([lon, lat]: Position): Punto => [metro(((lon - origen.lon) * KX) / 1000), metro(((lat - origen.lat) * KY) / 1000)];
}

/** Una línea del mapa base (metros, primer punto absoluto y luego diferencias) → puntos en km. */
export function decodificarLinea(d: number[]): Punto[] {
  const pts: Punto[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < d.length; i += 2) {
    x += d[i];
    y += d[i + 1];
    pts.push([x / 1000, y / 1000]);
  }
  return pts;
}

/** Altura del bloque: el riesgo promedio de las zonas va de ~20 a ~40; se lleva a 0,1–0,6 km. */
export function alturaZona(puntajePromedio: number): number {
  const t = Math.min(Math.max((puntajePromedio - 18) / 22, 0), 1);
  return 0.1 + t * 0.5;
}

function anillosExteriores(g: Geometry): Position[][] {
  if (g.type === "Polygon") return g.coordinates.length ? [g.coordinates[0]] : [];
  if (g.type === "MultiPolygon") return g.coordinates.filter((p) => p.length).map((p) => p[0]);
  return [];
}

function lineas(g: Geometry): Position[][] {
  if (g.type === "LineString") return [g.coordinates];
  if (g.type === "MultiLineString") return g.coordinates;
  return [];
}

/** Agrupa los polígonos y cauces del GeoJSON por zona y les pega el agregado del plan. */
export function zonasDesdeGeojson(geojson: FeatureCollection, planes: PlanZona[]): ZonaMapa[] {
  const p = proyector(origenDeZonas(geojson));
  const planPorZona = new Map(planes.map((x) => [x.id_zona, x]));
  const zonas = new Map<string, ZonaMapa>();

  for (const f of geojson.features) {
    const props = (f.properties ?? {}) as Record<string, unknown>;
    const id = String(props.id_zona ?? "");
    if (!id || !f.geometry) continue;
    let z = zonas.get(id);
    if (!z) {
      const plan = planPorZona.get(id);
      const puntaje = Number(plan?.puntaje_promedio ?? 0);
      z = {
        id_zona: id,
        nombre: String(props.nombre_zona ?? id),
        amenaza: String(props.tipo_amenaza ?? plan?.tipo_amenaza ?? ""),
        barrios: String(props.barrios ?? "")
          .split(",")
          .map((b) => b.trim())
          .filter(Boolean),
        nivel: plan ? nivelZonaFamilias(plan) : null,
        puntaje,
        orden: Number(plan?.orden ?? 99),
        altura: alturaZona(puntaje || 18),
        nucleo: [],
        borde: [],
        cauces: [],
        centro: [0, 0],
      };
      zonas.set(id, z);
    }
    if (props.nombre_zona) z.nombre = String(props.nombre_zona);
    if (props.barrios && !z.barrios.length) z.barrios = String(props.barrios).split(",").map((b) => b.trim()).filter(Boolean);
    const anillos = anillosExteriores(f.geometry).map((r) => r.map(p));
    if (props.nivel_amenaza === "alta") z.nucleo.push(...anillos);
    else z.borde.push(...anillos);
    z.cauces.push(...lineas(f.geometry).map((l) => l.map(p)));
  }

  for (const z of zonas.values()) {
    const pts = [...z.nucleo, ...z.borde].flat();
    if (pts.length) z.centro = [metro(pts.reduce((s, q) => s + q[0], 0) / pts.length), metro(pts.reduce((s, q) => s + q[1], 0) / pts.length)];
  }
  return [...zonas.values()].sort((a, b) => a.orden - b.orden);
}

/** Chaikin sobre un anillo cerrado: redondea las esquinas del polígono sin moverlo de su sitio. Sin cierre repetido. */
export function suavizar(anillo: Punto[], vueltas = 2): Punto[] {
  const ultimo = anillo.at(-1);
  let pts = anillo.length > 1 && ultimo && anillo[0][0] === ultimo[0] && anillo[0][1] === ultimo[1] ? anillo.slice(0, -1) : anillo;
  if (pts.length < 3) return pts;
  for (let v = 0; v < vueltas; v++) {
    const sig: Punto[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      sig.push([0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by], [0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by]);
    }
    pts = sig;
  }
  return pts;
}

/** Copia del GeoJSON con los polígonos de zona suavizados (solo para dibujar; las líneas quedan igual). */
export function suavizarPoligonos(geojson: FeatureCollection, vueltas = 2): FeatureCollection {
  const anillo = (r: Position[]): Position[] => {
    const p = suavizar(r as Punto[], vueltas);
    return p.length ? [...p, p[0]] : r;
  };
  return {
    ...geojson,
    features: geojson.features.map((f) => {
      const g = f.geometry;
      if (g?.type === "Polygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map(anillo) } };
      if (g?.type === "MultiPolygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map((p) => p.map(anillo)) } };
      return f;
    }),
  };
}

/** Chaikin sobre una línea abierta: conserva los extremos y redondea los quiebres. */
export function suavizarLinea(linea: Punto[], vueltas = 3): Punto[] {
  let p = linea;
  for (let v = 0; v < vueltas && p.length > 2; v++) {
    const q: Punto[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i];
      const [bx, by] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** Las líneas (LineString y MultiLineString) en curva suave; el resto de geometrías no cambia. */
export function suavizarLineas(geojson: FeatureCollection, vueltas = 3): FeatureCollection {
  const curva = (l: Position[]) => suavizarLinea(l as Punto[], vueltas);
  return {
    ...geojson,
    features: geojson.features.map((f) => {
      const g = f.geometry;
      if (g?.type === "LineString") return { ...f, geometry: { ...g, coordinates: curva(g.coordinates) } };
      if (g?.type === "MultiLineString") return { ...f, geometry: { ...g, coordinates: g.coordinates.map(curva) } };
      return f;
    }),
  };
}

const AMENAZA: Record<string, string> = {
  inundacion: "Inundación",
  deslizamiento: "Deslizamiento",
  incendio_forestal: "Incendio forestal",
};

export const nombreAmenaza = (a: string) => AMENAZA[a] ?? a.replace(/_/g, " ");

export const NIVEL_TEXTO: Record<NivelZonaCiudadano, string> = {
  alto: "Riesgo alto",
  medio: "Riesgo medio",
  bajo: "Riesgo bajo",
};

/** El hero avisa con este evento qué zona tocó el visitante; la consulta lo escucha y muestra esa zona. */
export const EVENTO_ELEGIR_ZONA = "tp:elegir-zona";

/** Colores de la maqueta y su leyenda: los de riesgo de la landing y el azul de cauce del plano 2D (el mapa base va en grises). */
export const COLOR_NIVEL: Record<NivelZonaCiudadano, string> = { alto: "#b42318", medio: "#ca8a04", bajo: "#0f766e" };
export const COLOR_CAUCE = "#1d4ed8";
