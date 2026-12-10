/**
 * Plantillas de PDF: arman un modelo de documento con datos del score y del worker. NO usan IA: el LLM no
 * redacta ni rellena ningún PDF; todo sale de las filas de `plan_zonas` / `riesgo_inmuebles` y de textos fijos.
 *
 * La privacidad por rol se aplica aquí (igual que en qvacContext):
 *   - inmueble : prevención y campo. Sin coordenadas ni costos.
 *   - zona     : prevención (con costos y críticos top) y campo (sin costos).
 *   - familia  : cualquier rol, pero SOLO agregados de la zona + canales verificados (sin inmuebles ni hogares).
 */
import {
  ID_INMUEBLE, ID_ZONA, ficha, limpiarVisita, resumenPlan, riesgoZona, senalLluvia, type Datos, type Row,
} from "./qvacContext.ts";
import { checklistPara } from "./visitas.ts";
import type { QvacActor } from "./roles";

export type TipoPdf = "inmueble" | "zona" | "familia";

export type Bloque =
  | { t: "pares"; titulo: string; filas: [string, string][] }
  | { t: "tabla"; titulo: string; cols: string[]; filas: string[][]; anchos: number[] }
  | { t: "texto"; titulo: string; parrafos: string[] }
  | { t: "checklist"; titulo: string; items: { label: string; estado: "ok" | "problema" | "sin" }[] }
  | { t: "lineas"; titulo: string; n: number }
  | { t: "firmas"; etiquetas: string[] };

export interface Ficha {
  titulo: string;
  subtitulo: string;
  archivo: string;
  bloques: Bloque[];
  pie: string[];
}

export type ResultadoFicha = { ok: true; ficha: Ficha } | { ok: false; status: 400 | 403 | 404; error: string };

const num = (v: string | undefined) => Number(v) || 0;
const cop = (v: number) => `$${Math.round(v / 1e6).toLocaleString("es-CO")} M`;
const amenaza = (t: string) => t.replace(/_/g, " ");
const nivelTxt: Record<string, string> = { critico: "Crítico", alto: "Alto", medio: "Medio", bajo: "Bajo" };

const PERMITIDO: Record<TipoPdf, QvacActor[]> = {
  inmueble: ["prevencion", "campo"],
  zona: ["prevencion", "campo"],
  familia: ["prevencion", "campo", "familias"],
};

/** Qué hacer por amenaza: texto fijo y general; no sustituye las indicaciones oficiales. */
const QUE_HACER: Record<string, string[]> = {
  inundacion: [
    "Acuerden en familia un punto alto y una ruta de salida, y practíquenla.",
    "Tengan a mano documentos, medicinas y una linterna en una bolsa lista para salir.",
    "Si sube el agua, no crucen corrientes ni calles inundadas; suban a un lugar alto y avisen a los canales oficiales.",
    "Desconecten la electricidad solo si pueden hacerlo sin tocar agua.",
  ],
  deslizamiento: [
    "Estén atentos a grietas nuevas en muros, pisos o el terreno, y a agua turbia que salga de la ladera.",
    "Si hay lluvia fuerte y notan esas señales, salgan de la vivienda y avisen a los canales oficiales.",
    "Acuerden un punto de encuentro lejos de la ladera y practiquen la ruta.",
    "Tengan a mano documentos y medicinas en una bolsa lista.",
  ],
  incendio_forestal: [
    "Mantengan limpia de vegetación seca y basura la zona alrededor de la vivienda.",
    "No hagan quemas ni dejen fuego sin vigilancia; no arrojen colillas ni vidrios.",
    "Acuerden una ruta de salida y un punto de encuentro, y tengan documentos y medicinas listos.",
    "Si ven humo o fuego cerca, salgan y llamen de inmediato a la línea 123.",
  ],
};

function pieComun(d: Datos, conQvac = false): string[] {
  const l = d.lluviaZonas;
  const lluvia = l
    ? `Lluvia IDEAM: generado ${String(l.generado_en).slice(0, 16).replace("T", " ")} UTC` +
      (l.tiempo_real ? "." : `; el dato trae ~${Math.round(Number(l.retraso_horas))} h de retraso (no es tiempo real).`)
    : "Sin señal de lluvia cargada.";
  return [
    `Modelo ${d.meta?.model_version ?? "ponderado-v1"} · datos de ${(d as { origen?: string }).origen === "bd" ? "la base de datos" : "archivos del proyecto"}. ` +
      (conQvac
        ? "Documento armado con una plantilla y los datos del modelo; la explicación del plan la redacta QVAC sobre el plan ya calculado y se valida contra sus cifras."
        : "Documento generado por plantilla, sin IA."),
    lluvia,
    "El puntaje es una priorización preventiva, no un dictamen técnico ni jurídico.",
  ];
}

function filaLluvia(d: Datos, idZona: string): [string, string] | null {
  const s = senalLluvia(d, idZona);
  if (!s || s.estado === "sin_umbral") return null;
  const cuando = s.tiempo_real ? "ahora" : `última ventana publicada (hace ~${Math.round(Number(s.retraso_horas))} h)`;
  return ["Lluvia", `${String(s.estado).replace(/_/g, " ")}: ${s.mm_1h_max} mm/h frente al umbral de ${s.umbral_mm_h} mm/h · ${cuando}`];
}

export function armarFicha(
  tipo: TipoPdf, actor: QvacActor, d: Datos, req: { id_zona?: string; id_inmueble?: string; visita?: unknown },
): ResultadoFicha {
  if (!PERMITIDO[tipo]?.includes(actor)) return { ok: false, status: 403, error: "Este PDF no está disponible para tu rol" };

  const inm = req.id_inmueble ? d.inmuebles.find((i) => i.id_inmueble === req.id_inmueble) : undefined;
  if (tipo === "inmueble") {
    if (!req.id_inmueble || !ID_INMUEBLE.test(req.id_inmueble)) return { ok: false, status: 400, error: "Falta un id_inmueble válido" };
    if (!inm) return { ok: false, status: 404, error: "Inmueble no encontrado" };
  }
  const idZona = inm?.id_zona ?? req.id_zona;
  if (!idZona || !ID_ZONA.test(idZona)) return { ok: false, status: 400, error: "Falta un id_zona válido" };
  const plan = d.planes.find((p) => p.id_zona === idZona);
  if (!plan) return { ok: false, status: 404, error: "Zona no encontrada" };

  const fecha = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "long", timeStyle: "short" });
  const lluvia = filaLluvia(d, idZona);
  const conQvac = tipo === "inmueble" && d.planesInmueble?.[req.id_inmueble ?? ""]?.narrativa_origen === "qvac-fabric";
  const pie = [`Generado el ${fecha} (hora de Colombia).`, ...pieComun(d, conQvac)];

  if (tipo === "inmueble") return { ok: true, ficha: fichaInmueble(inm!, plan, d, req.visita, lluvia, pie, actor) };
  if (tipo === "zona") return { ok: true, ficha: fichaZona(plan, actor, d, lluvia, pie) };
  return { ok: true, ficha: fichaFamilia(plan, d, lluvia, pie) };
}

function fichaInmueble(i: Row, plan: Row, d: Datos, visitaRaw: unknown, lluvia: [string, string] | null, pie: string[], actor: QvacActor): Ficha {
  const f = ficha(i);
  const v = limpiarVisita(visitaRaw);
  const estado = (id: string) => {
    const ok = v?.checklist.find((c) => c.id === id)?.ok;
    return ok === true ? "ok" : ok === false ? "problema" : "sin";
  };
  const cambio = f.puntaje_despues !== undefined && i.puntaje_despues !== "" ? `${f.puntaje_despues} (${nivelTxt[f.nivel_despues] ?? f.nivel_despues})` : "—";
  return {
    titulo: `Ficha de visita · ${f.id_inmueble}`,
    subtitulo: `${f.barrio} · ${f.localidad} · zona ${plan.id_zona} (${amenaza(plan.tipo_amenaza)})`,
    archivo: `ficha-${f.id_inmueble}.pdf`,
    pie,
    bloques: [
      { t: "pares", titulo: "Riesgo del inmueble", filas: [
        ["Puntaje y nivel", `${f.puntaje} / 100 · ${nivelTxt[f.nivel] ?? f.nivel}`],
        ["Prioridad en la zona", `#${f.rank}`],
        ["Qué subió el puntaje", String(f.factores_top).split("|").map((s) => s.trim()).join("; ")],
        ["Medida del plan", f.medida],
        ["Puntaje esperado con la medida", cambio],
      ] },
      { t: "pares", titulo: "Ocupantes registrados (confirmar en la visita)", filas: [
        ["Personas / hogares", `${f.personas} personas · ${f.hogares} hogares`],
        ["Menores de 5 años", String(f.vulnerables.menores_5)],
        ["Adultos mayores", String(f.vulnerables.adultos_mayores)],
        ["Personas con discapacidad", String(f.vulnerables.discapacidad)],
      ] },
      { t: "pares", titulo: "Zona", filas: [
        ["Medida de la zona", `${plan.medida} (intervención #${plan.orden})`],
        ["Críticos / altos en la zona", `${num(plan.n_criticos)} / ${num(plan.n_altos)} de ${num(plan.n_inmuebles)} inmuebles`],
        ...(lluvia ? [lluvia] : []),
      ] },
      ...bloquePlan(d, f.id_inmueble, actor),
      { t: "checklist", titulo: `Checklist de visita${v ? ` · estado: ${v.estado.replace(/_/g, " ")}` : ""}`,
        items: checklistPara(plan.tipo_amenaza).map((c) => ({ label: c.label, estado: estado(c.id) })) },
      v?.notas
        ? { t: "texto", titulo: "Notas del funcionario", parrafos: [v.notas] }
        : { t: "lineas", titulo: "Notas del funcionario", n: 6 },
      { t: "firmas", etiquetas: ["Funcionario de campo", "Persona que atiende la visita"] },
    ],
  };
}

/**
 * Plan de mejoramiento del worker. La base (acciones, medida, puntaje esperado) es determinista y de ahí sale la tabla; la explicación
 * que la acompaña la redacta QVAC sobre esa base y solo llega aquí si el worker la validó (cifras y rasgos del caso).
 * Si no hay narrativa de QVAC, va el resumen automático. Costos de referencia solo para prevención.
 */
function bloquePlan(d: Datos, id: string, actor: QvacActor): Bloque[] {
  const p = d.planesInmueble?.[id];
  if (!p?.acciones?.length) return [];
  const conCostos = actor === "prevencion";
  const titulo = `Plan de mejoramiento · prioridad ${p.prioridad ?? "—"}`;
  const redactado = p.narrativa_origen === "qvac-fabric";
  return [
    { t: "texto", titulo, parrafos: [p.narrativa, redactado ? "Explicación redactada por QVAC a partir del plan calculado por el modelo." : "Resumen automático del plan."] },
    {
      t: "tabla", titulo: "Acciones del plan",
      cols: conCostos ? ["Acción", "Detalle", "Costo ref."] : ["Acción", "Detalle"],
      anchos: conCostos ? [0.3, 0.52, 0.18] : [0.34, 0.66],
      filas: p.acciones.map((a) => [a.titulo, a.detalle, ...(conCostos ? [a.costo_ref_cop ? cop(a.costo_ref_cop) : a.costo_nota ? "por metro/área" : "—"] : [])]),
    },
  ];
}

function fichaZona(p: Row, actor: QvacActor, d: Datos, lluvia: [string, string] | null, pie: string[]): Ficha {
  const conCostos = actor === "prevencion";
  const z = resumenPlan(p, conCostos) as ReturnType<typeof resumenPlan> & { costos_cop?: Record<string, number> };
  const bloques: Bloque[] = [
    { t: "pares", titulo: "Resumen de la zona", filas: [
      ["Medida de la zona", `${z.medida} · intervención #${z.orden}`],
      ["Inmuebles / personas", `${z.n_inmuebles} inmuebles · ${z.n_personas} personas`],
      ["Críticos / altos", `${z.n_criticos} / ${z.n_altos}`],
      ["Vulnerables en crítico", `${z.vulnerables_criticos} (menores, mayores o discapacidad)`],
      ["Puntaje promedio", String(z.puntaje_promedio)],
      ...(lluvia ? [lluvia] : []),
    ] },
    { t: "tabla", titulo: "Cobertura por medida", cols: ["Medida", "Inmuebles", "Personas"], anchos: [0.4, 0.3, 0.3],
      filas: (["reubicar", "mitigar", "vigilar", "comunicar"] as const).map((m) =>
        [m, String(z.cobertura_inmuebles[m]), String(z.cobertura_personas[m])]) },
    { t: "pares", titulo: "Meta del plan", filas: [
      ["Críticos que salen de crítico", `${z.meta.criticos_salen_de_critico} (${z.meta.personas_salen_de_critico} personas)`],
      ["Vulnerables que salen de crítico", String(z.meta.vulnerables_salen_de_critico)],
      ["Inmuebles que bajan de nivel", `${z.meta.inmuebles_bajan_nivel} (${z.meta.personas_bajan_nivel} personas)`],
      ["Reducción de riesgo", `${z.meta.reduccion_riesgo_pct} %`],
    ] },
  ];
  if (conCostos && z.costos_cop) {
    const c = z.costos_cop;
    bloques.push({ t: "pares", titulo: "Costos (COP)", filas: [
      ["Reubicar", cop(c.reubicar)], ["Mitigar", cop(c.mitigar)], ["Visitas", cop(c.visitas)],
      ["Plan completo", cop(c.plan)], ["Costo de no actuar", cop(c.no_actuar)],
      ["Costo de oportunidad estimado", cop(c.oportunidad_estimado)],
    ] });
    const top = d.inmuebles.filter((i) => i.id_zona === p.id_zona && i.nivel === "critico")
      .sort((a, b) => num(a.rank) - num(b.rank)).slice(0, 10);
    if (top.length) {
      bloques.push({ t: "tabla", titulo: `Críticos por prioridad (${top.length} de ${num(p.n_criticos)})`,
        cols: ["#", "Inmueble", "Barrio", "Puntaje", "Medida"], anchos: [0.08, 0.22, 0.4, 0.14, 0.16],
        filas: top.map((i) => [i.rank, i.id_inmueble, i.barrio, i.puntaje, i.medida]) });
    }
  }
  if (z.justificacion) bloques.push({ t: "texto", titulo: "Justificación del modelo", parrafos: [String(z.justificacion)] });
  return {
    titulo: `Plan de zona · ${p.id_zona}`,
    subtitulo: `Amenaza: ${amenaza(p.tipo_amenaza)}${conCostos ? "" : " · versión sin costos"}`,
    archivo: `plan-${p.id_zona}${conCostos ? "" : "-campo"}.pdf`,
    bloques, pie,
  };
}

function fichaFamilia(p: Row, d: Datos, lluvia: [string, string] | null, pie: string[]): Ficha {
  const barrios = [...new Set(d.inmuebles.filter((i) => i.id_zona === p.id_zona).map((i) => i.barrio))].sort();
  const canales = ((d.canales?.canales ?? []) as Record<string, unknown>[]).filter((c) => c.verificado === true).filter((c) => {
    const a = (c.amenazas as string[] | undefined) ?? [];
    return a.includes("todas") || a.includes(p.tipo_amenaza);
  });
  const nivel = riesgoZona(p);
  return {
    titulo: "Ficha de la familia · qué hacer",
    subtitulo: `Zona ${p.id_zona} · amenaza: ${amenaza(p.tipo_amenaza)}`,
    archivo: `ficha-familia-${p.id_zona}.pdf`,
    pie: [...pie, "Las recomendaciones son generales y no reemplazan las indicaciones de las autoridades."],
    bloques: [
      { t: "pares", titulo: "Su zona", filas: [
        ["Nivel de riesgo de la zona", nivel === "alto" ? "Alto" : nivel === "medio" ? "Medio" : "Bajo"],
        ["Barrios", barrios.join(", ") || "—"],
        ...(lluvia ? [lluvia] : []),
      ] },
      { t: "texto", titulo: "Qué hacer", parrafos: (QUE_HACER[p.tipo_amenaza] ?? []).map((s) => `• ${s}`) },
      canales.length
        ? { t: "tabla", titulo: "Canales oficiales verificados", cols: ["Canal", "Contacto", "Para qué"], anchos: [0.34, 0.2, 0.46],
            filas: canales.map((c) => [String(c.nombre), String(c.contacto ?? "—"), String(c.para_que)]) }
        : { t: "texto", titulo: "Canales oficiales", parrafos: ["Consulte al funcionario de su zona los canales y números oficiales. No use números no verificados."] },
    ],
  };
}
