/**
 * Contexto que recibe QVAC por actor. Funciones puras (sin fs ni red) para poder probarlas.
 *
 * El servidor arma el contexto desde los archivos del modelo (`public/data`, `data/raw/ingest`):
 * NO usa el plan ni el inmueble que mande el navegador. Así la privacidad por rol (Ley 1581) se
 * aplica aquí, y un cliente manipulado no puede pedir datos de hogares como "familias".
 */
import type { QvacActor } from "./roles";
import { vistaPlan, type PlanesPorInmueble } from "./planInmueble.ts";

export type Row = Record<string, string>;

export interface Datos {
  planes: Row[];
  inmuebles: Row[];
  /** score_meta.json */
  meta: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** lluvia_zonas.json del worker */
  lluviaZonas: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** ungrd_atlantico.json del worker */
  ungrd: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** prompts/canales_verificados.json */
  canales: Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** incidente_potencial vigentes (solo desde la BD; con archivos queda vacío) */
  incidentes?: Incidente[];
  /** planes_inmueble.json del worker (o tabla plan_inmueble) */
  planesInmueble?: PlanesPorInmueble | null;
  /** de dónde salieron los datos */
  origen?: "bd" | "archivos";
}

export interface Incidente {
  tipo: string;
  severidad: string | null;
  id_zona: string | null;
  amenaza_reto: string | null;
  titulo: string;
  fuente: string;
  iniciado_en: string;
}

export interface Peticion {
  id_zona?: string;
  id_inmueble?: string;
  visita?: unknown;
}

export const ID_ZONA = /^Z[A-Z]-\d{2}$/;
export const ID_INMUEBLE = /^INM-\d{5}$/;
export const ESTADOS_VISITA = ["pendiente", "realizada", "no_se_pudo"] as const;

const n = (v: string | undefined, d = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : d;
};

export interface Visita {
  estado: (typeof ESTADOS_VISITA)[number];
  checklist: { id: string; ok: boolean | null }[];
  notas: string;
}

export interface TurnoChat {
  role: "user" | "assistant";
  content: string;
}

const PATRON_CEDULA_TEXTO = /(?:c[eé]dula|c\.?\s*c\.?|documento|identificaci[oó]n)\s*(?:n[uú]mero|nro\.?|no\.?|#|:|-)?\s*\d[\d.\s-]{4,13}\d/gi;

/** Limpia una pregunta libre del usuario y redacta menciones explícitas de cédula (Ley 1581). */
export function limpiarPregunta(raw: unknown, maxLen = 400): string | null {
  if (typeof raw !== "string") return null;
  const sinControl = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(PATRON_CEDULA_TEXTO, "[documento protegido]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
  return sinControl ? sinControl : null;
}

/** Acota el historial de conversación (máx. 6 turnos previos) sin permitir roles de sistema ni PII explícita. */
export function limpiarHistorial(raw: unknown, maxTurnos = 6): TurnoChat[] {
  if (!Array.isArray(raw)) return [];
  const limpio: TurnoChat[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    if (t.role !== "user" && t.role !== "assistant") continue;
    const texto = limpiarPregunta(t.content, 700);
    if (!texto) continue;
    limpio.push({ role: t.role, content: texto });
  }
  return limpio.slice(-maxTurnos);
}

/** La visita la escribe una persona: se acota y se limpia antes de ir al modelo. */
export function limpiarVisita(raw: unknown): Visita | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const estado = ESTADOS_VISITA.includes(v.estado as never) ? (v.estado as Visita["estado"]) : "pendiente";
  const checklist = (Array.isArray(v.checklist) ? v.checklist : [])
    .slice(0, 20)
    .map((c) => c as Record<string, unknown>)
    .filter((c) => typeof c?.id === "string")
    .map((c) => ({
      id: String(c.id).replace(/[^\w .-]/g, "").slice(0, 40),
      ok: typeof c.ok === "boolean" ? c.ok : null,
    }));
  const notas = String(typeof v.notas === "string" ? v.notas : "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 500);
  return { estado, checklist, notas };
}

export function senalLluvia(d: Datos, idZona: string) {
  const l = d.lluviaZonas;
  const z = l?.zonas?.find((x: Row) => x.id_zona === idZona);
  if (!l || !z) return null;
  return {
    estado: z.estado, umbral_mm_h: z.umbral_mm_h, mm_1h_max: z.mm_1h_max_24h,
    estacion: z.estacion_nombre, distancia_km: z.distancia_km,
    retraso_horas: l.retraso_horas, tiempo_real: l.tiempo_real, generado_en: l.generado_en,
    nota: l.nota,
  };
}

/** Señales vigentes del worker para una zona. Sin PII: título, severidad y fecha. */
export function incidentesZona(d: Datos, idZona: string, desde?: string, max = 8) {
  return (d.incidentes ?? [])
    .filter((i) => i.id_zona === idZona && (!desde || i.iniciado_en >= desde))
    .slice(0, max)
    .map((i) => ({ tipo: i.tipo, severidad: i.severidad, titulo: i.titulo, iniciado_en: i.iniciado_en, fuente: i.fuente }));
}

function historicoUngrd(d: Datos, tipo: string) {
  const a = d.ungrd?.agregados;
  if (!a) return null;
  const g = a.por_amenaza_reto?.[tipo];
  return {
    amenaza: tipo, eventos: g?.n ?? 0, personas: g?.personas ?? 0, familias: g?.familias ?? 0,
    viviendas_averiadas: g?.viviendas_averiadas ?? 0, periodos: Object.keys(a.por_anio ?? {}),
    nota: d.ungrd?.nota,
  };
}

export function resumenPlan(p: Row, conCostos: boolean) {
  const base = {
    id_zona: p.id_zona, tipo_amenaza: p.tipo_amenaza, medida: p.medida, orden: n(p.orden),
    n_inmuebles: n(p.n_inmuebles), n_personas: n(p.n_personas),
    n_criticos: n(p.n_criticos), n_altos: n(p.n_altos), vulnerables_criticos: n(p.vulnerables_criticos),
    puntaje_promedio: n(p.puntaje_promedio),
    cobertura_personas: {
      reubicar: n(p.personas_reubicar), mitigar: n(p.personas_mitigar),
      vigilar: n(p.personas_vigilar), comunicar: n(p.personas_comunicar),
    },
    cobertura_inmuebles: {
      reubicar: n(p.n_reubicar), mitigar: n(p.n_mitigar), vigilar: n(p.n_vigilar), comunicar: n(p.n_comunicar),
    },
    meta: {
      criticos_salen_de_critico: n(p.meta_reduccion_criticos), personas_salen_de_critico: n(p.meta_reduccion_personas),
      vulnerables_salen_de_critico: n(p.meta_reduccion_vulnerables),
      inmuebles_bajan_nivel: n(p.inmuebles_bajan_nivel), personas_bajan_nivel: n(p.personas_bajan_nivel),
      reduccion_riesgo_pct: n(p.reduccion_riesgo_pct),
    },
    justificacion: p.justificacion,
  };
  if (!conCostos) return base;
  return {
    ...base,
    costos_cop: {
      reubicar: n(p.costo_reubicar_cop), mitigar: n(p.costo_mitigar_cop), visitas: n(p.costo_visitas_cop),
      plan: n(p.costo_plan_cop), no_actuar: n(p.costo_no_actuar_cop),
      oportunidad_estimado: n(p.costo_oportunidad_estimado_cop),
    },
  };
}

/** Componentes 0–1 del score `ponderado-v1` (sample/monorepo). Sin lat/lon. */
export function componentesScore(i: Row) {
  const amenaza = n(i.amenaza);
  const vul_fisica = n(i.vul_fisica);
  const vul_social = n(i.vul_social);
  const exposicion = n(i.exposicion);
  // Misma fórmula que packages/risk-engine/score.py (W_FISICA = W_SOCIAL = 0.5).
  const puntaje_recalc = Math.round(1000 * amenaza * (0.5 * vul_fisica + 0.5 * vul_social) * exposicion) / 10;
  return {
    amenaza, vul_fisica, vul_social, exposicion,
    formula: "100 · Amenaza × (0.5·Vul_física + 0.5·Vul_social) × Exposición",
    puntaje_recalc,
  };
}

/** Metadatos del modelo publicados en score_meta.json (lo que “hicimos nosotros”). */
export function resumenModelo(meta: Record<string, unknown> | null) {
  if (!meta) return null;
  return {
    model_version: meta.model_version ?? null,
    formula: meta.formula ?? null,
    pesos: meta.pesos ?? null,
    cortes: meta.cortes ?? null,
  };
}

export function ficha(i: Row) {
  return {
    id_inmueble: i.id_inmueble, barrio: i.barrio, localidad: i.localidad, tipo_amenaza: i.tipo_amenaza,
    puntaje: n(i.puntaje), nivel: i.nivel, rank: n(i.rank), factores_top: i.factores_top,
    score: componentesScore(i),
    medida: i.medida, puntaje_despues: n(i.puntaje_despues), nivel_despues: i.nivel_despues,
    personas: n(i.num_personas), hogares: n(i.num_hogares),
    vulnerables: { menores_5: n(i.menores_5), adultos_mayores: n(i.adultos_mayores), discapacidad: n(i.personas_discapacidad) },
  };
}

/** Nivel de la zona en lenguaje de familias, derivado del plan (no es el puntaje de un inmueble). */
export function riesgoZona(p: Row): "alto" | "medio" | "bajo" {
  if (n(p.n_criticos) > 0 || n(p.n_altos) / Math.max(n(p.n_inmuebles), 1) >= 0.1) return "alto";
  return p.medida === "vigilar" ? "medio" : p.medida === "comunicar" ? "bajo" : "medio";
}

export type Resultado =
  | { ok: true; context: Record<string, unknown>; fuentes: Record<string, unknown> }
  | { ok: false; status: 400 | 404; error: string };

/**
 * La medida de la zona es la más intensa que necesita alguna vivienda crítica, no la de cada familia. Se lo
 * decimos al modelo junto a la medida, para que no le diga a toda la zona "el plan indica reubicarse".
 */
export function alcanceMedidaFamilias(medida: string): string {
  const base = "Es lo que la autoridad prevé para la zona según las viviendas de mayor riesgo; no es una instrucción para cada familia.";
  return medida === "reubicar"
    ? `${base} La reubicación se evalúa vivienda por vivienda, solo para unas pocas de mayor riesgo, y la comunica la autoridad.`
    : base;
}

export function construirContexto(actor: QvacActor, d: Datos, req: Peticion): Resultado {
  const inm = req.id_inmueble ? d.inmuebles.find((i) => i.id_inmueble === req.id_inmueble) : undefined;
  if (req.id_inmueble && (!ID_INMUEBLE.test(req.id_inmueble) || !inm)) {
    return { ok: false, status: 404, error: "Inmueble no encontrado" };
  }
  const idZona = inm?.id_zona ?? req.id_zona;
  if (idZona && !ID_ZONA.test(idZona)) return { ok: false, status: 400, error: "id_zona inválido" };
  const plan = idZona ? d.planes.find((p) => p.id_zona === idZona) : undefined;
  if (idZona && !plan) return { ok: false, status: 404, error: "Zona no encontrada" };

  const fuentes = {
    model_version: d.meta?.model_version ?? null,
    origen: d.origen ?? "archivos",
    lluvia: d.lluviaZonas ? { generado_en: d.lluviaZonas.generado_en, retraso_horas: d.lluviaZonas.retraso_horas,
                              tiempo_real: d.lluviaZonas.tiempo_real } : null,
    ungrd: d.ungrd ? { generado_en: d.ungrd.generado_en } : null,
  };

  const modelo = resumenModelo(d.meta);

  if (actor === "prevencion") {
    if (!plan) {
      return { ok: true, fuentes, context: { actor, modelo, global: d.meta?.indicadores ?? null } };
    }
    const criticos = d.inmuebles
      .filter((i) => i.id_zona === plan.id_zona && i.nivel === "critico")
      .sort((a, b) => n(a.rank) - n(b.rank)).slice(0, 5)
      .map((i) => ({
        id_inmueble: i.id_inmueble, barrio: i.barrio, puntaje: n(i.puntaje), nivel: i.nivel,
        factores_top: i.factores_top, medida: i.medida, score: componentesScore(i),
        puntaje_despues: n(i.puntaje_despues), nivel_despues: i.nivel_despues,
      }));
    return {
      ok: true, fuentes,
      context: {
        actor, modelo, zona: resumenPlan(plan, true), criticos_top: criticos,
        global: d.meta?.indicadores ?? null,
        senales: { lluvia: senalLluvia(d, plan.id_zona), incidentes: incidentesZona(d, plan.id_zona), historico_ungrd: historicoUngrd(d, plan.tipo_amenaza) },
      },
    };
  }

  if (actor === "campo") {
    if (!plan) return { ok: false, status: 400, error: "Falta id_zona o id_inmueble" };
    return {
      ok: true, fuentes,
      context: {
        actor, modelo, zona: resumenPlan(plan, false),
        inmueble: inm ? ficha(inm) : null, visita: limpiarVisita(req.visita),
        // Plan base del worker, sin costos y sin su narrativa (no se le pasa al LLM lo que ya escribió otro LLM).
        plan_mejoramiento: inm && d.planesInmueble?.[inm.id_inmueble] ? vistaPlan(d.planesInmueble[inm.id_inmueble], false, false) : null,
        senales: { lluvia: senalLluvia(d, plan.id_zona), incidentes: incidentesZona(d, plan.id_zona) },
      },
    };
  }

  // familias: solo agregados de la zona. Sin inmuebles, hogares, costos ni conteos de vulnerables.
  if (!plan) return { ok: false, status: 400, error: "Falta id_zona" };
  const barrios = [...new Set(d.inmuebles.filter((i) => i.id_zona === plan.id_zona).map((i) => i.barrio))].sort();
  const canales = ((d.canales?.canales ?? []) as Record<string, unknown>[])
    .filter((c) => c.verificado === true)
    .filter((c) => {
      const a = (c.amenazas as string[] | undefined) ?? [];
      return a.includes("todas") || a.includes(plan.tipo_amenaza);
    });
  return {
    ok: true, fuentes,
    context: {
      actor, zona: { id_zona: plan.id_zona, tipo_amenaza: plan.tipo_amenaza, barrios, riesgo_zona: riesgoZona(plan),
                     medida_plan: plan.medida, medida_plan_alcance: alcanceMedidaFamilias(plan.medida) },
      senales: { lluvia: senalLluvia(d, plan.id_zona), incidentes: incidentesZona(d, plan.id_zona) },
      canales_verificados: canales,
      canales_nota: canales.length
        ? "Solo estos canales están verificados. No agregues otros ni números que no estén aquí."
        : "No hay canales verificados cargados: no des números; indica consultar al funcionario de la zona.",
    },
  };
}
