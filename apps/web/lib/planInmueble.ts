/**
 * Plan de mejoramiento por inmueble, generado por el worker (packages/worker, docs/WORKER_COLA.md).
 * La base (medida, acciones, puntaje esperado) es determinista; `narrativa` la puede redactar QVAC y solo se
 * guarda si pasó la validación de cifras. Funciones puras: aquí se aplica la privacidad por rol.
 */
export interface AccionPlan {
  id: string;
  titulo: string;
  detalle: string;
  origen: "modelo" | "regla";
  costo_ref_cop?: number;
  costo_nota?: string;
}

export interface PlanInmueble {
  id_inmueble: string;
  id_zona: string;
  barrio: string;
  tipo_amenaza: string;
  model_version: string;
  nivel: string;
  puntaje: number;
  rank: number;
  prioridad: "urgente" | "alta" | "media" | "baja";
  medida: string;
  puntaje_despues: number | null;
  nivel_despues: string | null;
  por_que: string[];
  vulnerables: { menores_5: number; adultos_mayores: number; discapacidad: number };
  /** rasgos de ESTA vivienda y su terreno con los que el plan (y su narrativa) se adaptan al caso */
  perfil?: Record<string, string | number | boolean | null>;
  acciones: AccionPlan[];
  costo_estimado_cop: number;
  narrativa: string;
  narrativa_origen: "plantilla" | "qvac-fabric";
  generado_en: string;
  alerta_lluvia?: string | null;
}

export type PlanesPorInmueble = Record<string, PlanInmueble>;

/** Vista del plan para un rol: sin costos para campo. La narrativa se incluye solo si `conNarrativa`. */
export function vistaPlan(p: PlanInmueble, conCostos: boolean, conNarrativa = true) {
  const { narrativa, narrativa_origen, acciones, costo_estimado_cop, ...resto } = p;
  return {
    ...resto,
    acciones: acciones.map((a) => {
      const { costo_ref_cop, ...sin } = a;
      return conCostos && costo_ref_cop !== undefined ? { ...sin, costo_ref_cop } : sin;
    }),
    ...(conCostos ? { costo_estimado_cop } : {}),
    ...(conNarrativa ? { narrativa, narrativa_origen } : {}),
  };
}
