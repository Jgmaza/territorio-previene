/**
 * Señales del worker por zona para la vista de monitoreo (#89): lluvia IDEAM vs umbral (lluvia_zonas.json)
 * e incidente_potencial vigentes (solo con BD). Solo agregados por zona: sin datos de hogares.
 */

export type EstadoLluvia = "sobre_umbral" | "vigilancia" | "normal" | "sin_umbral" | "sin_dato";

export interface SenalZona {
  lluvia: EstadoLluvia;
  /** Máximo de 1 h en las últimas 24 h publicadas, mm. */
  mm_1h_max: number | null;
  umbral_mm_h: number | null;
  incidentes: number;
}

export interface SenalesTerritorio {
  generado_en: string | null;
  retraso_horas: number | null;
  tiempo_real: boolean;
  zonas: Record<string, SenalZona>;
}

/** Nivel del badge en tabla y mapa. "alerta" = sobre umbral o con incidente vigente. */
export type NivelSenal = "alerta" | "vigilancia" | "normal" | "sin_dato";

const ESTADOS: EstadoLluvia[] = ["sobre_umbral", "vigilancia", "normal", "sin_umbral", "sin_dato"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any> | null | undefined;

const numOrNull = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function senalesDesdeWorker(
  lluviaZonas: Json,
  incidentes: { id_zona: string | null }[] = [],
): SenalesTerritorio {
  const zonas: Record<string, SenalZona> = {};
  for (const z of (lluviaZonas?.zonas ?? []) as Json[]) {
    const id = String(z?.id_zona ?? "");
    if (!id) continue;
    const estado = ESTADOS.includes(z?.estado) ? (z!.estado as EstadoLluvia) : "sin_dato";
    zonas[id] = {
      lluvia: estado,
      mm_1h_max: numOrNull(z?.mm_1h_max_24h),
      umbral_mm_h: numOrNull(z?.umbral_mm_h),
      incidentes: 0,
    };
  }
  for (const i of incidentes) {
    if (!i.id_zona) continue;
    zonas[i.id_zona] ??= { lluvia: "sin_dato", mm_1h_max: null, umbral_mm_h: null, incidentes: 0 };
    zonas[i.id_zona].incidentes += 1;
  }
  return {
    generado_en: lluviaZonas?.generado_en ?? null,
    retraso_horas: numOrNull(lluviaZonas?.retraso_horas),
    tiempo_real: lluviaZonas?.tiempo_real === true,
    zonas,
  };
}

export function nivelSenal(s: SenalZona | undefined): NivelSenal {
  if (!s) return "sin_dato";
  if (s.incidentes > 0 || s.lluvia === "sobre_umbral") return "alerta";
  if (s.lluvia === "vigilancia") return "vigilancia";
  if (s.lluvia === "normal" || s.lluvia === "sin_umbral") return "normal";
  return "sin_dato";
}

/** Texto corto del badge, p. ej. "Lluvia sobre umbral", "2 incidentes". */
export function etiquetaSenal(s: SenalZona | undefined): string {
  if (!s) return "Sin señal";
  const partes: string[] = [];
  if (s.lluvia === "sobre_umbral") partes.push("Lluvia sobre umbral");
  else if (s.lluvia === "vigilancia") partes.push("Lluvia en vigilancia");
  else if (s.lluvia === "normal") partes.push("Lluvia normal");
  else if (s.lluvia === "sin_umbral") partes.push("Sin umbral de lluvia");
  if (s.incidentes > 0) partes.push(`${s.incidentes} incidente${s.incidentes === 1 ? "" : "s"}`);
  return partes.join(" · ") || "Sin señal";
}

/** Detalle para tooltip: "0 mm/h de 35 mm/h". */
export function detalleLluvia(s: SenalZona | undefined): string | null {
  if (!s || s.mm_1h_max === null || s.umbral_mm_h === null) return null;
  return `${s.mm_1h_max.toLocaleString("es-CO")} mm/h máx. 24 h · umbral ${s.umbral_mm_h} mm/h`;
}

/**
 * Zona con alerta para el badge del mapa: críticos del plan o señal en alerta.
 * Devuelve null si no hay nada que destacar.
 */
export function badgeZona(
  nCriticos: number,
  s: SenalZona | undefined,
): { tono: "alerta" | "vigilancia"; texto: string } | null {
  const n = nivelSenal(s);
  if (n === "alerta") return { tono: "alerta", texto: s!.incidentes > 0 ? "Incidente" : "Lluvia" };
  if (nCriticos > 0) return { tono: "alerta", texto: `${nCriticos} críticos` };
  if (n === "vigilancia") return { tono: "vigilancia", texto: "Vigilancia" };
  return null;
}
