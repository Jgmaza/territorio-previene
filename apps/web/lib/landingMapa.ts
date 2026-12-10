/**
 * Mapa de zonas de la landing: proyecta el GeoJSON de amenaza a coordenadas SVG.
 * Solo zonas y cauces (información pública del POT de muestra): nunca predios ni hogares.
 */
import type { FeatureCollection, Geometry, Position } from "geojson";

export type NivelZonaLanding = "Crítico" | "Alto" | "Medio";

export interface ZonaSvg {
  id: string;
  /** "alta" se dibuja encima de "media", como en el mapa de la app. */
  nivelAmenaza: "alta" | "media";
  d: string;
}

export interface CauceSvg {
  id: string;
  d: string;
}

/** Una entrada por zona del plan, con su centro para insignias y la ruta de visitas. */
export interface ZonaResumenSvg {
  id: string;
  nombre: string;
  tipo: string;
  cx: number;
  cy: number;
  /** Medio ancho de la zona, para poner la etiqueta al lado. */
  rx: number;
  orden: number;
  medida: string;
  nivel: NivelZonaLanding;
}

export interface MapaLanding {
  ancho: number;
  alto: number;
  zonas: ZonaSvg[];
  cauces: CauceSvg[];
  resumen: ZonaResumenSvg[];
}

export interface PlanZonaMapa {
  id_zona: string;
  orden: number;
  medida: string;
  nivel: NivelZonaLanding;
}

function puntos(g: Geometry): Position[][] {
  switch (g.type) {
    case "LineString":
      return [g.coordinates];
    case "Polygon":
      return g.coordinates;
    case "MultiPolygon":
      return g.coordinates.flat();
    case "MultiLineString":
      return g.coordinates;
    default:
      return [];
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Proyección equirectangular con corrección de latitud (a esta escala, unos 15 km, la distorsión es despreciable).
 * El alto sale de la proporción real del área; el ancho es fijo.
 */
export function proyectarZonas(
  geojson: FeatureCollection,
  planes: PlanZonaMapa[],
  ancho = 480,
  margen = 28,
): MapaLanding {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const f of geojson.features) {
    if (!f.geometry) continue;
    for (const anillo of puntos(f.geometry))
      for (const [lon, lat] of anillo) {
        minLon = Math.min(minLon, lon);
        maxLon = Math.max(maxLon, lon);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
  }
  if (!Number.isFinite(minLon)) return { ancho, alto: ancho, zonas: [], cauces: [], resumen: [] };

  const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const escala = (ancho - 2 * margen) / ((maxLon - minLon) * kx);
  const alto = Math.round((maxLat - minLat) * escala + 2 * margen);
  const x = (lon: number) => r1(margen + (lon - minLon) * kx * escala);
  const y = (lat: number) => r1(margen + (maxLat - lat) * escala);

  const zonas: ZonaSvg[] = [];
  const cauces: CauceSvg[] = [];
  const caja = new Map<string, { nombre: string; tipo: string; x0: number; y0: number; x1: number; y1: number }>();

  for (const f of geojson.features) {
    if (!f.geometry) continue;
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = String(p.id_zona ?? "");
    const anillos = puntos(f.geometry);
    const esLinea = f.geometry.type === "LineString" || f.geometry.type === "MultiLineString";
    const d = anillos
      .map((a) => a.map(([lon, lat], i) => `${i ? "L" : "M"}${x(lon)} ${y(lat)}`).join("") + (esLinea ? "" : "Z"))
      .join("");

    if (p.elemento === "cauce" || esLinea) {
      cauces.push({ id, d });
      continue;
    }
    zonas.push({ id, nivelAmenaza: p.nivel_amenaza === "alta" ? "alta" : "media", d });

    const c = caja.get(id) ?? {
      nombre: String(p.nombre_zona ?? id),
      tipo: String(p.tipo_amenaza ?? ""),
      x0: Infinity,
      y0: Infinity,
      x1: -Infinity,
      y1: -Infinity,
    };
    for (const a of anillos)
      for (const [lon, lat] of a) {
        c.x0 = Math.min(c.x0, x(lon));
        c.x1 = Math.max(c.x1, x(lon));
        c.y0 = Math.min(c.y0, y(lat));
        c.y1 = Math.max(c.y1, y(lat));
      }
    caja.set(id, c);
  }

  zonas.sort((a, b) => (a.nivelAmenaza === b.nivelAmenaza ? 0 : a.nivelAmenaza === "media" ? -1 : 1));

  const planPorZona = new Map(planes.map((pl) => [pl.id_zona, pl]));
  const resumen: ZonaResumenSvg[] = [...caja.entries()]
    .map(([id, c]) => {
      const pl = planPorZona.get(id);
      return {
        id,
        nombre: c.nombre,
        tipo: c.tipo,
        cx: r1((c.x0 + c.x1) / 2),
        cy: r1((c.y0 + c.y1) / 2),
        rx: r1((c.x1 - c.x0) / 2),
        orden: pl?.orden ?? 99,
        medida: pl?.medida ?? "comunicar",
        nivel: pl?.nivel ?? "Medio",
      };
    })
    .sort((a, b) => a.orden - b.orden);

  return { ancho, alto, zonas, cauces, resumen };
}

/** Recorrido de la brigada: une los centros de las primeras zonas del plan, en orden de prioridad. */
export function rutaPrioridad(resumen: ZonaResumenSvg[], cuantas = 5): string {
  return resumen
    .slice(0, cuantas)
    .map((z, i) => `${i ? "L" : "M"}${z.cx} ${z.cy}`)
    .join("");
}
