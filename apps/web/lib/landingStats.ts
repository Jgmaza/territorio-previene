/**
 * Estadísticas de la landing ciudadana (#87). Solo cifras que existen en el monorepo:
 * - Histórico real: emergencias UNGRD de Atlántico (worker → ungrd_atlantico.json o tabla ungrd_agregado).
 * - Proyección: score `ponderado-v1` (score_meta.json → indicadores), con costos de referencia ficticios.
 * Si falta una fuente, su bloque queda en null y la UI muestra el estado vacío; nunca se rellenan cifras.
 */

export interface HistoricoUngrd {
  eventos: number;
  personas: number;
  familias: number;
  viviendasAveriadas: number;
  fallecidos: number;
  /** Años cubiertos, ascendentes (p. ej. [2019, 2025]). */
  anios: number[];
}

export interface ProyeccionPlan {
  modelVersion: string;
  costoPlanCop: number;
  costoNoActuarCop: number;
  /** costoNoActuar − costoPlan */
  ahorroCop: number;
  /** costoNoActuar / costoPlan, 1 decimal */
  factor: number;
  /** Ancho (0–100) de la barra del plan frente a la de no actuar. */
  pctPlan: number;
  personasEnCritico: number;
  vulnerablesEnCritico: number;
  criticosDespues: number;
  personasBajanNivel: number;
}

export interface StatsLanding {
  historico: HistoricoUngrd | null;
  proyeccion: ProyeccionPlan | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any> | null | undefined;

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function historicoDesdeUngrd(ungrd: Json): HistoricoUngrd | null {
  const total = ungrd?.agregados?.total;
  if (!total || num(total.n) <= 0) return null;
  const anios = Object.keys(ungrd?.agregados?.por_anio ?? {})
    .map(Number)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return {
    eventos: num(total.n),
    personas: num(total.personas),
    familias: num(total.familias),
    viviendasAveriadas: num(total.viviendas_averiadas),
    fallecidos: num(total.fallecidos),
    anios,
  };
}

export function proyeccionDesdeMeta(meta: Json): ProyeccionPlan | null {
  const ind = meta?.indicadores;
  const costoPlanCop = num(ind?.costo_plan_cop);
  const costoNoActuarCop = num(ind?.costo_no_actuar_cop);
  if (!ind || costoPlanCop <= 0 || costoNoActuarCop <= 0) return null;
  return {
    modelVersion: String(meta?.model_version ?? "—"),
    costoPlanCop,
    costoNoActuarCop,
    ahorroCop: costoNoActuarCop - costoPlanCop,
    factor: Math.round((costoNoActuarCop / costoPlanCop) * 10) / 10,
    pctPlan: Math.max(1, Math.round((costoPlanCop / costoNoActuarCop) * 100)),
    personasEnCritico: num(ind.personas_por_nivel?.critico),
    vulnerablesEnCritico: num(ind.meta_reduccion_vulnerables?.total),
    criticosDespues: num(ind.criticos_despues),
    personasBajanNivel: num(ind.personas_bajan_nivel),
  };
}

export function statsLanding(meta: Json, ungrd: Json): StatsLanding {
  return { historico: historicoDesdeUngrd(ungrd), proyeccion: proyeccionDesdeMeta(meta) };
}

/** Miles de millones con 1 decimal: 29295000000 → "29,3 mil millones". */
export function copMilMillones(n: number): string {
  const v = Math.round((n / 1e9) * 10) / 10;
  return `$${v.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil millones`;
}

/** Cédula colombiana: solo dígitos, 6 a 10. Se valida en el navegador y no sale de él. */
export function cedulaValida(raw: string): boolean {
  return /^\d{6,10}$/.test(raw.replace(/[.\s]/g, ""));
}

/** Barrios → zona, a partir de los inmuebles (solo nombres de barrio, sin datos de hogares). */
export function barriosPorZona(
  inmuebles: { barrio: string; id_zona: string }[],
): { barrio: string; id_zona: string }[] {
  const conteo = new Map<string, Map<string, number>>();
  for (const i of inmuebles) {
    const b = i.barrio?.trim();
    if (!b || !i.id_zona) continue;
    const zonas = conteo.get(b) ?? new Map<string, number>();
    zonas.set(i.id_zona, (zonas.get(i.id_zona) ?? 0) + 1);
    conteo.set(b, zonas);
  }
  // Un barrio que cruza zonas se asigna a la zona donde tiene más inmuebles.
  return [...conteo.entries()]
    .map(([barrio, zonas]) => ({
      barrio,
      id_zona: [...zonas.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
    }))
    .sort((a, b) => a.barrio.localeCompare(b.barrio, "es"));
}

export interface CentroBarrio {
  barrio: string;
  lat: number;
  lon: number;
}

/**
 * Un punto por barrio (promedio de sus predios, redondeado a 3 decimales ≈ 100 m) para el mapa de la consulta.
 * Es un agregado: nunca sale la ubicación de un predio.
 */
export function centrosBarrios(
  inmuebles: { barrio: string; latitud: number; longitud: number }[],
): CentroBarrio[] {
  const suma = new Map<string, { lat: number; lon: number; n: number }>();
  for (const i of inmuebles) {
    const b = i.barrio?.trim();
    if (!b || !Number.isFinite(i.latitud) || !Number.isFinite(i.longitud) || (!i.latitud && !i.longitud)) continue;
    const s = suma.get(b) ?? { lat: 0, lon: 0, n: 0 };
    s.lat += i.latitud;
    s.lon += i.longitud;
    s.n += 1;
    suma.set(b, s);
  }
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  return [...suma.entries()]
    .map(([barrio, s]) => ({ barrio, lat: r3(s.lat / s.n), lon: r3(s.lon / s.n) }))
    .sort((a, b) => a.barrio.localeCompare(b.barrio, "es"));
}
