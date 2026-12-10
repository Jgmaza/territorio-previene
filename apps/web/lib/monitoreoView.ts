import type { PlanZona } from "./types";

export interface ResumenPortafolio {
  totalZonas: number;
  totalInmuebles: number;
  totalCriticos: number;
  metaReduccionCriticos: number;
  costoPrevencionCop: number;
  costoOportunidadCop: number;
  factorAhorro: number;
}

export function ordenarPlanesPrioridad(planes: PlanZona[]): PlanZona[] {
  return [...planes].sort((a, b) => a.orden - b.orden || b.n_criticos - a.n_criticos);
}

export function resumenPortafolio(planes: PlanZona[]): ResumenPortafolio {
  let totalInmuebles = 0;
  let totalCriticos = 0;
  let metaReduccionCriticos = 0;
  let costoPrevencionCop = 0;
  let costoOportunidadCop = 0;

  for (const p of planes) {
    totalInmuebles += p.n_inmuebles;
    totalCriticos += p.n_criticos;
    metaReduccionCriticos += p.meta_reduccion_criticos;
    costoPrevencionCop += p.costo_mitigar_cop + p.costo_reubicar_cop;
    costoOportunidadCop += p.costo_oportunidad_estimado_cop;
  }

  const factorAhorro =
    costoPrevencionCop > 0 ? Math.round((costoOportunidadCop / costoPrevencionCop) * 10) / 10 : 0;

  return {
    totalZonas: planes.length,
    totalInmuebles,
    totalCriticos,
    metaReduccionCriticos,
    costoPrevencionCop,
    costoOportunidadCop,
    factorAhorro,
  };
}
