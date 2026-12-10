import type { PlanMedida, PlanZona, RiesgoInmueble } from "./types";

export type FiltroPlan = "todos" | "criticos" | "mitigacion" | "vigilancia";

export interface CostosZona {
  prevencionCop: number;
  emergenciaCop: number;
  /** Veces que la emergencia cuesta más que la prevención (1 decimal). */
  factor: number;
  /** Ancho (0-100) de la barra de prevención dentro del total prevención + emergencia. */
  pctPrevencion: number;
}

export interface AlertaL1 {
  id: string;
  id_zona: string;
  tipo_amenaza: string;
  nivel: "critica" | "alta";
  n_hogares: number;
  n_personas: number;
  canal: string;
  origen: "plan" | "manual";
  mensaje: string;
}

export const ETIQUETA_MEDIDA: Record<PlanMedida, string> = {
  mitigar: "Mitigar",
  reubicar: "Reubicar",
  vigilar: "Vigilar",
  comunicar: "Comunicar",
};

/** Cálculos de costos por zona: prevención = mitigar + reubicar; emergencia = costo de no actuar. */
export function costosZona(plan: PlanZona): CostosZona {
  const prevencionCop = (plan.costo_mitigar_cop || 0) + (plan.costo_reubicar_cop || 0);
  const emergenciaCop = plan.costo_oportunidad_estimado_cop || 0;
  const total = prevencionCop + emergenciaCop;
  return {
    prevencionCop,
    emergenciaCop,
    factor: prevencionCop > 0 ? Math.round((emergenciaCop / prevencionCop) * 10) / 10 : 0,
    pctPrevencion: total > 0 ? Math.round((prevencionCop / total) * 100) : 0,
  };
}

export function nivelZona(plan: PlanZona): "Crítico" | "Alto" | "Medio" {
  if (plan.n_criticos > 0) return "Crítico";
  if (plan.puntaje_promedio >= 60) return "Alto";
  return "Medio";
}

export function filtrarPlanes(
  planes: PlanZona[],
  filtro: FiltroPlan,
  query: string,
): PlanZona[] {
  const q = query.trim().toLowerCase();
  return [...planes]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => {
      if (filtro === "criticos" && p.n_criticos <= 0) return false;
      if (filtro === "mitigacion" && p.medida !== "mitigar" && p.medida !== "reubicar") return false;
      if (filtro === "vigilancia" && p.medida !== "vigilar" && p.medida !== "comunicar") return false;
      if (!q) return true;
      return (
        p.id_zona.toLowerCase().includes(q) ||
        p.tipo_amenaza.toLowerCase().includes(q) ||
        ETIQUETA_MEDIDA[p.medida].toLowerCase().includes(q)
      );
    });
}

export function contarFiltros(planes: PlanZona[]): Record<FiltroPlan, number> {
  return {
    todos: planes.length,
    criticos: planes.filter((p) => p.n_criticos > 0).length,
    mitigacion: planes.filter((p) => p.medida === "mitigar" || p.medida === "reubicar").length,
    vigilancia: planes.filter((p) => p.medida === "vigilar" || p.medida === "comunicar").length,
  };
}

/** Alertas derivadas del plan: una por zona con inmuebles críticos, en orden de prioridad. */
export function alertasDesdePlanes(planes: PlanZona[]): AlertaL1[] {
  return [...planes]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => p.n_criticos > 0)
    .map((p, i) => ({
      id: `ALT-2026-${String(41 - i).padStart(3, "0")}`,
      id_zona: p.id_zona,
      tipo_amenaza: p.tipo_amenaza,
      nivel: "critica" as const,
      n_hogares: p.n_hogares,
      n_personas: p.n_personas,
      canal: i === 0 ? "Enviada · PWA + línea 123" : "En seguimiento · Brigada L2",
      origen: "plan" as const,
      mensaje: `Alerta por ${p.tipo_amenaza.toLowerCase()} en ${p.id_zona}. Evite cruzar vías inundadas y siga las indicaciones de la brigada.`,
    }));
}

/** Plantilla de mensaje para alertas nuevas. Sin datos personales ni coordenadas. */
export function mensajeAlertaManual(zona: PlanZona, nivel: "critica" | "alta"): string {
  const prefijo = nivel === "critica" ? "Alerta crítica" : "Alerta";
  return `${prefijo} por ${zona.tipo_amenaza.toLowerCase()} en ${zona.id_zona}. Evite cruzar vías inundadas y siga las indicaciones de la brigada.`;
}

export function crearAlertaManual(
  zona: PlanZona,
  nivel: "critica" | "alta",
  canales: string[],
  mensaje: string,
  secuencia: number,
): AlertaL1 {
  return {
    id: `ALT-2026-${String(42 + secuencia).padStart(3, "0")}`,
    id_zona: zona.id_zona,
    tipo_amenaza: zona.tipo_amenaza,
    nivel,
    n_hogares: zona.n_hogares,
    n_personas: zona.n_personas,
    canal: canales.length ? `Enviada · ${canales.join(" + ")}` : "Enviada · sin canal",
    origen: "manual",
    mensaje: mensaje.trim() || mensajeAlertaManual(zona, nivel),
  };
}

/** Formato corto para tablas: $1,4M, $850 mil, etc. */
export function copCorto(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1_000_000) {
    return `$${(n / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })}M`;
  }
  if (Math.abs(n) >= 1_000) {
    return `$${Math.round(n / 1_000).toLocaleString("es-CO")} mil`;
  }
  return `$${Math.round(n).toLocaleString("es-CO")}`;
}

export function resumenEncabezado(inmuebles: RiesgoInmueble[], planes: PlanZona[]) {
  const criticos = inmuebles.filter((i) => i.nivel === "critico").length;
  const prevencionCop = planes.reduce((acc, p) => acc + costosZona(p).prevencionCop, 0);
  return {
    predios: inmuebles.length,
    criticos,
    prevencionCop,
  };
}

function escapeCsv(value: string | number): string {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV de las zonas del plan con costos. `incluirSinCriticos=false` deja solo zonas con críticos. */
export function construirCsvPlan(planes: PlanZona[], incluirSinCriticos = true): string {
  const cabecera = [
    "orden",
    "id_zona",
    "tipo_amenaza",
    "medida",
    "n_inmuebles",
    "n_criticos",
    "n_hogares",
    "n_personas",
    "puntaje_promedio",
    "costo_prevencion_cop",
    "costo_emergencia_cop",
  ];
  const filas = [...planes]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => incluirSinCriticos || p.n_criticos > 0)
    .map((p) => {
      const c = costosZona(p);
      return [
        p.orden,
        p.id_zona,
        p.tipo_amenaza,
        ETIQUETA_MEDIDA[p.medida],
        p.n_inmuebles,
        p.n_criticos,
        p.n_hogares,
        p.n_personas,
        p.puntaje_promedio,
        c.prevencionCop,
        c.emergenciaCop,
      ]
        .map(escapeCsv)
        .join(",");
    });
  return [cabecera.join(","), ...filas].join("\n");
}
