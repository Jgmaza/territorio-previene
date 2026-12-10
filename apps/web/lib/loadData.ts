import Papa from "papaparse";
import type { PlanZona, RiesgoInmueble, RiskLevel, PlanMedida } from "./types";
import type { LluviaSnapshot } from "./lluviaView";

async function fetchText(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`No se pudo cargar ${path}`);
  return res.text();
}

function num(v: string | undefined, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function loadRiesgoInmuebles(): Promise<RiesgoInmueble[]> {
  return parseRiesgoInmueblesCsv(await fetchText("/data/riesgo_inmuebles.csv"));
}

/** También lo usa el servidor (landing) leyendo el mismo CSV del disco. */
export function parseRiesgoInmueblesCsv(text: string): RiesgoInmueble[] {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return parsed.data.map((r) => ({
    id_inmueble: r.id_inmueble,
    id_zona: r.id_zona,
    barrio: r.barrio,
    localidad: r.localidad,
    tipo_amenaza: r.tipo_amenaza,
    latitud: num(r.latitud),
    longitud: num(r.longitud),
    puntaje: num(r.puntaje),
    nivel: (r.nivel || "medio") as RiskLevel,
    num_personas: num(r.num_personas, 1),
    num_hogares: num(r.num_hogares, 1),
    menores_5: num(r.menores_5),
    adultos_mayores: num(r.adultos_mayores),
    personas_discapacidad: num(r.personas_discapacidad),
    factores_top: r.factores_top || "",
    rank: num(r.rank),
    medida: r.medida ? (r.medida as PlanMedida) : undefined,
    puntaje_despues: r.puntaje_despues ? num(r.puntaje_despues) : undefined,
    nivel_despues: r.nivel_despues ? (r.nivel_despues as RiskLevel) : undefined,
  }));
}

export async function loadPlanZonas(): Promise<PlanZona[]> {
  return parsePlanZonasCsv(await fetchText("/data/plan_zonas.csv"));
}

export function parsePlanZonasCsv(text: string): PlanZona[] {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return parsed.data.map((r) => ({
    id_zona: r.id_zona,
    tipo_amenaza: r.tipo_amenaza,
    medida: (r.medida || "comunicar") as PlanMedida,
    orden: num(r.orden, 99),
    n_inmuebles: num(r.n_inmuebles),
    n_hogares: num(r.n_hogares),
    n_personas: num(r.n_personas),
    n_criticos: num(r.n_criticos),
    puntaje_promedio: num(r.puntaje_promedio),
    meta_reduccion_criticos: num(r.meta_reduccion_criticos),
    costo_mitigar_cop: num(r.costo_mitigar_cop),
    costo_reubicar_cop: num(r.costo_reubicar_cop),
    costo_oportunidad_estimado_cop: num(r.costo_oportunidad_estimado_cop),
    n_altos: num(r.n_altos),
    costo_plan_cop: num(r.costo_plan_cop),
    costo_no_actuar_cop: num(r.costo_no_actuar_cop),
    justificacion: r.justificacion || "",
  }));
}

/** Señal de lluvia opcional: si no está publicada, la app sigue funcionando sin badge. */
export async function loadLluviaZonas(): Promise<LluviaSnapshot | null> {
  try {
    const res = await fetch("/data/lluvia_zonas.json");
    if (!res.ok) return null;
    return (await res.json()) as LluviaSnapshot;
  } catch {
    return null;
  }
}

export async function loadZonasGeoJSON(): Promise<{
  type: string;
  features: Array<{
    type: string;
    properties: Record<string, unknown>;
    geometry: object;
  }>;
}> {
  const res = await fetch("/data/zonas_amenaza.geojson");
  if (!res.ok) throw new Error("No se pudo cargar zonas_amenaza.geojson");
  return res.json();
}
