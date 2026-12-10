/** @deprecated Usar AppRole en UI; QvacActor en /api/qvac */
export type ActorMode = "prevencion" | "campo" | "familias";

export type RiskLevel = "critico" | "alto" | "medio" | "bajo";

export type PlanMedida = "mitigar" | "reubicar" | "vigilar" | "comunicar";

export interface RiesgoInmueble {
  id_inmueble: string;
  id_zona: string;
  barrio: string;
  localidad: string;
  tipo_amenaza: string;
  latitud: number;
  longitud: number;
  puntaje: number;
  nivel: RiskLevel;
  num_personas: number;
  num_hogares: number;
  menores_5: number;
  adultos_mayores: number;
  personas_discapacidad: number;
  factores_top: string;
  rank: number;
  /** Medida del plan para este inmueble (puede diferir de la medida de la zona). */
  medida?: PlanMedida;
  puntaje_despues?: number;
  nivel_despues?: RiskLevel;
}

export interface PlanZona {
  id_zona: string;
  tipo_amenaza: string;
  medida: PlanMedida;
  orden: number;
  n_inmuebles: number;
  n_hogares: number;
  n_personas: number;
  n_criticos: number;
  puntaje_promedio: number;
  meta_reduccion_criticos: number;
  costo_mitigar_cop: number;
  costo_reubicar_cop: number;
  costo_oportunidad_estimado_cop: number;
  /** Altos de la zona (plan_zonas.n_altos). */
  n_altos?: number;
  /** Costo total del plan de la zona: reubicar + mitigar + visitas (plan_zonas.costo_plan_cop). */
  costo_plan_cop?: number;
  /** Techo de pérdida si no se actúa: críticos + altos × 135 M (plan_zonas.costo_no_actuar_cop). */
  costo_no_actuar_cop?: number;
  justificacion: string;
}

export interface SelectionContext {
  kind: "zona" | "inmueble";
  id_zona: string;
  id_inmueble?: string;
  plan?: PlanZona;
  inmueble?: RiesgoInmueble;
}
