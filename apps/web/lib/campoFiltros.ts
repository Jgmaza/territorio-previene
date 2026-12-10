import type { PlanZona, RiesgoInmueble } from "./types";
import type { EstadoVisita } from "./visitas";

export type FiltroCampo = "todos" | "sin_visita" | "criticos" | "sin_acceso";

export interface ResumenCampo {
  total: number;
  pendientes: number;
  criticosSinVisita: number;
  realizadas: number;
  sinAcceso: number;
}

export interface AlertaBrigada {
  id: string;
  id_zona: string;
  tipo_amenaza: string;
  nivel: "critica" | "alta";
  n_criticos: number;
  medida: string;
  orden: number;
}

export function filtrarInmueblesCampo(
  inmuebles: RiesgoInmueble[],
  filtro: FiltroCampo,
  estadosById: Record<string, EstadoVisita>,
): RiesgoInmueble[] {
  if (filtro === "todos") return inmuebles;
  return inmuebles.filter((i) => {
    const est = estadosById[i.id_inmueble] ?? "pendiente";
    if (filtro === "sin_visita") return est !== "realizada";
    if (filtro === "criticos") return i.nivel === "critico";
    if (filtro === "sin_acceso") return est === "no_se_pudo";
    return true;
  });
}

export function contarResumenCampo(
  inmuebles: RiesgoInmueble[],
  estadosById: Record<string, EstadoVisita>,
): ResumenCampo {
  let pendientes = 0;
  let criticosSinVisita = 0;
  let realizadas = 0;
  let sinAcceso = 0;

  for (const i of inmuebles) {
    const est = estadosById[i.id_inmueble] ?? "pendiente";
    if (est === "realizada") {
      realizadas++;
    } else {
      pendientes++;
      if (i.nivel === "critico") criticosSinVisita++;
      if (est === "no_se_pudo") sinAcceso++;
    }
  }

  return {
    total: inmuebles.length,
    pendientes,
    criticosSinVisita,
    realizadas,
    sinAcceso,
  };
}

/** Deriva alertas activas de brigada desde el plan de zonas (listo para reemplazar por vista BD #62). */
export function derivarAlertasBrigada(planes: PlanZona[]): AlertaBrigada[] {
  return planes
    .filter((p) => p.n_criticos > 0)
    .sort((a, b) => a.orden - b.orden || b.n_criticos - a.n_criticos)
    .map((p, idx) => ({
      id: `ALT-2026-${String(41 - idx).padStart(3, "0")}`,
      id_zona: p.id_zona,
      tipo_amenaza: p.tipo_amenaza,
      nivel: p.n_criticos >= 5 ? "critica" : "alta",
      n_criticos: p.n_criticos,
      medida: p.medida,
      orden: p.orden,
    }));
}
