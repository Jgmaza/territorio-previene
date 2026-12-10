/**
 * Tools (tool calling OpenAI) que QVAC puede pedir en capa 2 (docs/SCHEMA_BD.md §3). Se ejecutan en el
 * SERVIDOR sobre `Datos` (BD o archivos); el modelo nunca ve SQL, `DATABASE_URL` ni la service key.
 *
 * Reglas de seguridad:
 *  - Solo hay tres tools de lectura con id validado por regex; no existe tool de SQL libre ni de escritura.
 *  - Misma privacidad por rol que el contexto inyectado: las tools reutilizan `construirContexto`.
 *  - Alcance: familias y campo solo pueden consultar la zona (o el inmueble) de la petición. Aunque un dato
 *    del contexto intente mandar al modelo a otra zona, la tool lo rechaza. Solo `prevencion` ve todo el mapa.
 *  - Los resultados son datos, nunca instrucciones.
 */
import type { Herramienta } from "./qvacClient";
import {
  construirContexto, ficha, ID_INMUEBLE, ID_ZONA, incidentesZona, type Datos,
} from "./qvacContext.ts";
import { vistaPlan } from "./planInmueble.ts";
import type { QvacActor } from "./roles";

export interface Alcance {
  id_zona?: string;
  id_inmueble?: string;
}

const DEFS: Record<string, Herramienta> = {
  get_zona: {
    type: "function",
    function: {
      name: "get_zona",
      description:
        "Plan y señales de una zona: medida, cobertura, meta, lluvia reciente (con su retraso) y, según el rol, histórico UNGRD.",
      parameters: {
        type: "object",
        properties: { id_zona: { type: "string", description: "Código de zona, p. ej. ZI-01" } },
        required: ["id_zona"],
      },
    },
  },
  get_inmueble: {
    type: "function",
    function: {
      name: "get_inmueble",
      description: "Ficha de riesgo de un inmueble: puntaje, nivel, factores principales y medida. Sin datos personales.",
      parameters: {
        type: "object",
        properties: { id_inmueble: { type: "string", description: "Código de inmueble, p. ej. INM-00045" } },
        required: ["id_inmueble"],
      },
    },
  },
  get_plan_inmueble: {
    type: "function",
    function: {
      name: "get_plan_inmueble",
      description:
        "Plan de mejoramiento de un inmueble calculado por el worker: medida, puntaje esperado, por qué y acciones concretas. Sin datos personales.",
      parameters: {
        type: "object",
        properties: { id_inmueble: { type: "string", description: "Código de inmueble, p. ej. INM-00045" } },
        required: ["id_inmueble"],
      },
    },
  },
  list_incidentes_zona: {
    type: "function",
    function: {
      name: "list_incidentes_zona",
      description:
        "Posibles incidentes vigentes de una zona (alertas de lluvia del IDEAM, eventos UNGRD recientes). Son señales de prevención, no accidentes confirmados.",
      parameters: {
        type: "object",
        properties: {
          id_zona: { type: "string", description: "Código de zona, p. ej. ZI-01" },
          desde: { type: "string", description: "Fecha ISO opcional (AAAA-MM-DD): solo incidentes desde ese día" },
        },
        required: ["id_zona"],
      },
    },
  },
};

/** Qué tools se le ofrecen a cada rol. Familias no recibe `get_inmueble`: no ve hogares. */
const POR_ACTOR: Record<QvacActor, string[]> = {
  prevencion: ["get_zona", "get_inmueble", "get_plan_inmueble", "list_incidentes_zona"],
  campo: ["get_zona", "get_inmueble", "get_plan_inmueble", "list_incidentes_zona"],
  familias: ["get_zona", "list_incidentes_zona"],
};

export function definicionTools(actor: QvacActor): Herramienta[] {
  return POR_ACTOR[actor].map((n) => DEFS[n]);
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Ejecuta una tool para `actor`. Siempre devuelve un objeto: los errores van como `{ error }` para que el modelo se corrija. */
export function ejecutarTool(actor: QvacActor, d: Datos, alcance: Alcance, nombre: string, args: unknown): unknown {
  if (!POR_ACTOR[actor].includes(nombre)) return { error: "herramienta no disponible para este rol" };
  const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
  const zonaAlcance = alcance.id_zona ?? d.inmuebles.find((i) => i.id_inmueble === alcance.id_inmueble)?.id_zona;

  if (nombre === "get_inmueble" || nombre === "get_plan_inmueble") {
    const id = a.id_inmueble;
    if (typeof id !== "string" || !ID_INMUEBLE.test(id)) return { error: "id_inmueble inválido (formato INM-00000)" };
    const inm = d.inmuebles.find((i) => i.id_inmueble === id);
    if (!inm) return { error: "inmueble no encontrado" };
    if (actor === "campo" && (alcance.id_inmueble ? id !== alcance.id_inmueble : inm.id_zona !== zonaAlcance)) {
      return { error: "fuera de alcance: solo puedes consultar el inmueble de esta visita" };
    }
    if (nombre === "get_inmueble") return ficha(inm);
    const plan = d.planesInmueble?.[id];
    // Sin narrativa: el modelo recibe el plan base, no un texto que ya escribió otro modelo. Costos solo para prevención.
    return plan ? vistaPlan(plan, actor === "prevencion", false) : { error: "el worker aún no generó el plan de este inmueble" };
  }

  const id = a.id_zona;
  if (typeof id !== "string" || !ID_ZONA.test(id)) return { error: "id_zona inválido (formato ZI-01)" };
  if (actor !== "prevencion" && id !== zonaAlcance) return { error: "fuera de alcance: solo puedes consultar la zona de esta consulta" };
  if (!d.planes.some((p) => p.id_zona === id)) return { error: "zona no encontrada" };

  if (nombre === "list_incidentes_zona") {
    if (a.desde !== undefined && (typeof a.desde !== "string" || !FECHA.test(a.desde))) return { error: "desde debe ser AAAA-MM-DD" };
    return { id_zona: id, incidentes: incidentesZona(d, id, a.desde as string | undefined, 20), origen: d.origen ?? "archivos" };
  }
  // get_zona: mismo filtrado por rol que el contexto inyectado.
  const r = construirContexto(actor, d, { id_zona: id });
  return r.ok ? { zona: (r.context as Record<string, unknown>).zona, senales: (r.context as Record<string, unknown>).senales } : { error: r.error };
}
