/**
 * Qué se avisa por push y con qué texto (#68). Lógica pura: sin red ni BD, para poder probarla.
 *
 * Regla (MVP realista):
 *   - Solo `incidente_potencial` vigentes de tipo `alerta_lluvia` con zona (los que crea el worker cuando la
 *     lluvia de la estación más cercana pasa el 70 % del umbral de la zona o lo supera).
 *   - Un aviso por suscripción, zona, severidad y día de observación (`clave_dedupe`). El worker re-crea las
 *     alertas en cada corrida con el mismo dato del IDEAM: la clave evita repetirlo. Si sube de `vigilancia`
 *     a `sobre_umbral` sí se avisa otra vez.
 *   - El payload no lleva datos personales: zona, tipo, severidad y enlace.
 *   - El dato del IDEAM llega con ~1 día de retraso: el texto lo dice, no se presenta como alarma en vivo.
 */

export type Severidad = "vigilancia" | "sobre_umbral";

export interface IncidenteAviso {
  id: string;
  tipo: string;
  severidad: string | null;
  id_zona: string | null;
  iniciado_en: string;
  detalle: { retraso_horas?: number | null; tiempo_real?: boolean | null } | null;
}

export interface SuscripcionZona {
  id: string;
  id_zona: string;
}

export interface MensajePush {
  titulo: string;
  cuerpo: string;
  url: string;
  /** El navegador reemplaza la notificación anterior con el mismo tag en vez de apilarlas. */
  tag: string;
  severidad: Severidad;
}

export interface FilaEnvio {
  push_suscripcion_id: string;
  incidente_potencial_id: string;
  id_zona: string;
  titulo: string;
  cuerpo: string;
  payload: MensajePush;
  clave_dedupe: string;
  estado: "pendiente";
}

const SEVERIDADES: Severidad[] = ["vigilancia", "sobre_umbral"];

export function esAvisable(i: IncidenteAviso): i is IncidenteAviso & { id_zona: string; severidad: Severidad } {
  return i.tipo === "alerta_lluvia" && !!i.id_zona && SEVERIDADES.includes(i.severidad as Severidad);
}

/** Día de la observación en hora de Colombia (las alertas se anclan a la última observación del IDEAM). */
export function diaColombia(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso.slice(0, 10);
  return new Date(t - 5 * 3600_000).toISOString().slice(0, 10);
}

export function claveDedupe(i: IncidenteAviso & { id_zona: string }): string {
  return `${i.tipo}:${i.id_zona}:${i.severidad}:${diaColombia(i.iniciado_en)}`;
}

export function urlZona(idZona: string): string {
  return `/?zona=${encodeURIComponent(idZona)}#consulta`;
}

function retraso(i: IncidenteAviso): string {
  const h = i.detalle?.retraso_horas;
  if (i.detalle?.tiempo_real || typeof h !== "number" || h < 3) return "";
  return h >= 20 ? " Dato del IDEAM de ayer." : ` Dato del IDEAM de hace unas ${Math.round(h)} horas.`;
}

/** "Inundación San Isidro - La Esperanza" → "San Isidro - La Esperanza": el tipo ya va en el aviso. */
export function lugarZona(nombre?: string | null): string | null {
  const limpio = (nombre ?? "").replace(/^(inundaci[oó]n( ribere[nñ]a)?|cobertura vegetal)\s+/i, "").trim();
  return limpio || null;
}

export function mensajeAviso(i: IncidenteAviso & { id_zona: string; severidad: Severidad }, nombreZona?: string | null): MensajePush {
  const lugar = lugarZona(nombreZona);
  const donde = lugar ? `en ${lugar}` : "en tu zona";
  const fuerte = i.severidad === "sobre_umbral";
  return {
    titulo: fuerte ? "Lluvia fuerte en tu zona" : "Lluvia cerca del límite en tu zona",
    cuerpo: (fuerte
      ? `La lluvia superó el umbral de riesgo ${donde}.`
      : `La lluvia llegó cerca del umbral de riesgo ${donde}.`)
      + retraso(i) + " Revisa qué hacer y los canales oficiales. Emergencias: 123.",
    url: urlZona(i.id_zona),
    tag: `lluvia-${i.id_zona}`,
    severidad: i.severidad,
  };
}

export function mensajeConfirmacion(idZona: string, nombreZona?: string | null): Omit<MensajePush, "severidad"> {
  const lugar = lugarZona(nombreZona);
  return {
    titulo: "Avisos activados",
    cuerpo: `Te avisaremos si la lluvia se acerca al umbral de riesgo ${lugar ? `en ${lugar}` : "de tu zona"}.`,
    url: urlZona(idZona),
    tag: `confirmacion-${idZona}`,
  };
}

/** Cruza incidentes avisables con las suscripciones de su zona: una fila de `push_envio` por destinatario. */
export function planearEnvios(
  incidentes: IncidenteAviso[],
  suscripciones: SuscripcionZona[],
  nombres: Record<string, string | null | undefined> = {},
): FilaEnvio[] {
  const porZona = new Map<string, SuscripcionZona[]>();
  for (const s of suscripciones) porZona.set(s.id_zona, [...(porZona.get(s.id_zona) ?? []), s]);
  const filas: FilaEnvio[] = [];
  for (const i of incidentes) {
    if (!esAvisable(i)) continue;
    const msg = mensajeAviso(i, nombres[i.id_zona]);
    const clave = claveDedupe(i);
    for (const s of porZona.get(i.id_zona) ?? []) {
      filas.push({
        push_suscripcion_id: s.id, incidente_potencial_id: i.id, id_zona: i.id_zona,
        titulo: msg.titulo, cuerpo: msg.cuerpo, payload: msg, clave_dedupe: clave, estado: "pendiente",
      });
    }
  }
  return filas;
}
