/**
 * Datos de la landing pública, leídos en el servidor al construir la página.
 * Solo agregados: zonas, plan por zona, nombres de barrio y cifras del modelo. Ningún predio ni hogar sale de aquí.
 */
import { readFile } from "fs/promises";
import path from "path";
import type { FeatureCollection } from "geojson";
import { cargarDatos } from "./qvacData";
import { barriosPorZona, centrosBarrios, statsLanding, type CentroBarrio, type StatsLanding } from "./landingStats";
import { parsePlanZonasCsv, parseRiesgoInmueblesCsv } from "./loadData";
import { nivelZona } from "./l1Ui";
import { proyectarZonas, type MapaLanding } from "./landingMapa";
import { zonasDesdeGeojson, type ZonaMapa } from "./mapa3d/datos";
import type { PlanZona } from "./types";

const DATA = path.join(process.cwd(), "public", "data");

export interface ConteosLanding {
  zonas: number;
  predios: number;
  barrios: number;
  personas: number;
  porNivel: { critico: number; alto: number; medio: number; bajo: number };
  medidas: { reubicar: number; mitigar: number; vigilar: number; comunicar: number };
  cortes: { critico: number; alto: number; medio: number };
}

export interface DatosLanding {
  mapa: MapaLanding | null;
  /** Zonas en km para la maqueta 3D del hero (solo zonas y agregados, como el plano). */
  zonas3d: ZonaMapa[];
  planes: PlanZona[];
  barrios: { barrio: string; id_zona: string }[];
  /** Un punto por barrio para el mapa de la consulta (agregado, nunca predios). */
  centrosBarrio: CentroBarrio[];
  stats: StatsLanding;
  conteos: ConteosLanding | null;
}

async function leer(archivo: string): Promise<string | null> {
  try {
    return await readFile(path.join(DATA, archivo), "utf8");
  } catch {
    return null;
  }
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function conteosDesdeMeta(meta: Record<string, unknown> | null | undefined, zonas: number, barrios: number): ConteosLanding | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ind = (meta as any)?.indicadores;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cortes = (meta as any)?.cortes;
  if (!ind?.inmuebles_por_nivel) return null;
  const n = ind.inmuebles_por_nivel;
  const p = ind.personas_por_nivel ?? {};
  const m = ind.medidas_por_inmueble ?? {};
  const porNivel = { critico: num(n.critico), alto: num(n.alto), medio: num(n.medio), bajo: num(n.bajo) };
  return {
    zonas,
    barrios,
    predios: porNivel.critico + porNivel.alto + porNivel.medio + porNivel.bajo,
    personas: num(p.critico) + num(p.alto) + num(p.medio) + num(p.bajo),
    porNivel,
    medidas: { reubicar: num(m.reubicar), mitigar: num(m.mitigar), vigilar: num(m.vigilar), comunicar: num(m.comunicar) },
    cortes: { critico: num(cortes?.critico ?? 55), alto: num(cortes?.alto ?? 40), medio: num(cortes?.medio ?? 25) },
  };
}

export async function cargarDatosLanding(): Promise<DatosLanding> {
  const [geoTxt, planTxt, inmTxt, datos] = await Promise.all([
    leer("zonas_amenaza.geojson"),
    leer("plan_zonas.csv"),
    leer("riesgo_inmuebles.csv"),
    cargarDatos().catch(() => null),
  ]);

  const planes = planTxt ? parsePlanZonasCsv(planTxt) : [];
  // Del CSV de predios solo se conserva barrio → zona y un punto promedio por barrio, para la consulta.
  const inmuebles = inmTxt ? parseRiesgoInmueblesCsv(inmTxt) : [];
  const barrios = barriosPorZona(inmuebles);
  const centrosBarrio = centrosBarrios(inmuebles);

  let mapa: MapaLanding | null = null;
  let zonas3d: ZonaMapa[] = [];
  try {
    if (geoTxt) {
      const geo = JSON.parse(geoTxt) as FeatureCollection;
      mapa = proyectarZonas(
        geo,
        planes.map((p) => ({ id_zona: p.id_zona, orden: p.orden, medida: p.medida, nivel: nivelZona(p) })),
      );
      if (planes.length) zonas3d = zonasDesdeGeojson(geo, planes);
    }
  } catch {
    mapa = null;
    zonas3d = [];
  }

  return {
    mapa,
    zonas3d,
    planes,
    barrios,
    centrosBarrio,
    stats: statsLanding(datos?.meta, datos?.ungrd),
    conteos: conteosDesdeMeta(datos?.meta, planes.length, barrios.length),
  };
}
