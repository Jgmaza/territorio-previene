/**
 * Despacho de avisos push por zona (#68). Lo llama POST /api/push/despachar: el worker, al terminar de
 * persistir la lluvia (`ingest.py --bd`), o un cron.
 *
 *   1. Alertas de lluvia vigentes con zona  →  suscripciones activas de esas zonas.
 *   2. Una fila `push_envio` (pendiente) por destinatario; `clave_dedupe` única evita repetir el aviso.
 *   3. Envía los pendientes de las últimas 24 h (incluye los que una corrida anterior dejó a medias).
 *   4. Audita: enviado / fallido (+ error). Si el navegador anuló la suscripción (404/410) se borra.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { esAvisable, planearEnvios, type IncidenteAviso, type MensajePush } from "./pushAvisos.ts";
import { enviarPush, type ResultadoEnvio, type SuscripcionPush, type Vapid } from "./webPush.ts";

export interface ResumenDespacho {
  incidentes: number;
  zonas: number;
  nuevos: number;
  enviados: number;
  fallidos: number;
  expiradas: number;
}

export interface OpcionesDespacho {
  enviar?: (s: SuscripcionPush, m: MensajePush, v: Vapid, o: { urgencia: "normal" | "high" }) => Promise<ResultadoEnvio>;
  ahora?: Date;
  paralelo?: number;
}

const VENTANA_PENDIENTES_MS = 24 * 3600_000;
const MAX_POR_CORRIDA = 500;

function falla(paso: string, error: { message?: string; code?: string } | null): never {
  throw new Error(`${paso}: ${error?.code ?? ""} ${error?.message ?? "error"}`.trim());
}

export async function despachar(db: SupabaseClient, vapid: Vapid, o: OpcionesDespacho = {}): Promise<ResumenDespacho> {
  const enviar = o.enviar ?? ((s, m, v, op) => enviarPush(s, m, v, op));
  const ahora = o.ahora ?? new Date();

  const inc = await db.from("incidente_potencial").select("id,tipo,severidad,id_zona,iniciado_en,detalle")
    .eq("vigente", true).eq("tipo", "alerta_lluvia").not("id_zona", "is", null);
  if (inc.error) falla("incidentes", inc.error);
  const avisables = ((inc.data ?? []) as IncidenteAviso[]).filter(esAvisable);
  const zonas = [...new Set(avisables.map((i) => i.id_zona as string))];
  const r: ResumenDespacho = { incidentes: avisables.length, zonas: zonas.length, nuevos: 0, enviados: 0, fallidos: 0, expiradas: 0 };

  if (zonas.length) {
    const [subs, nom] = await Promise.all([
      db.from("push_suscripcion").select("id,id_zona").eq("activo", true).in("id_zona", zonas),
      db.from("zona").select("id_zona,nombre_zona").in("id_zona", zonas),
    ]);
    if (subs.error) falla("suscripciones", subs.error);
    const nombres = Object.fromEntries(((nom.data ?? []) as { id_zona: string; nombre_zona: string | null }[])
      .map((z) => [z.id_zona, z.nombre_zona]));
    const filas = planearEnvios(avisables, subs.data ?? [], nombres);
    if (filas.length) {
      const ins = await db.from("push_envio")
        .upsert(filas, { onConflict: "push_suscripcion_id,clave_dedupe", ignoreDuplicates: true }).select("id");
      if (ins.error) falla("push_envio", ins.error);
      r.nuevos = ins.data?.length ?? 0;
    }
  }

  const pend = await db.from("push_envio").select("id,push_suscripcion_id,payload")
    .eq("estado", "pendiente").not("push_suscripcion_id", "is", null)
    .gte("created_at", new Date(ahora.getTime() - VENTANA_PENDIENTES_MS).toISOString())
    .order("created_at").limit(MAX_POR_CORRIDA);
  if (pend.error) falla("pendientes", pend.error);
  const pendientes = (pend.data ?? []) as { id: string; push_suscripcion_id: string; payload: MensajePush }[];
  if (!pendientes.length) return r;

  const ids = [...new Set(pendientes.map((p) => p.push_suscripcion_id))];
  const dest = await db.from("push_suscripcion").select("id,endpoint,p256dh,auth").eq("activo", true).in("id", ids);
  if (dest.error) falla("destinos", dest.error);
  const porId = new Map(((dest.data ?? []) as (SuscripcionPush & { id: string })[]).map((s) => [s.id, s]));

  const enviados: string[] = [];
  const fallidos = new Map<string, string[]>(); // error -> ids de push_envio
  const expiradas = new Set<string>();
  const cola = [...pendientes];
  const trabajador = async () => {
    for (let p = cola.shift(); p; p = cola.shift()) {
      const s = porId.get(p.push_suscripcion_id);
      const res: ResultadoEnvio = s
        ? await enviar(s, p.payload, vapid, { urgencia: p.payload?.severidad === "sobre_umbral" ? "high" : "normal" })
        : { ok: false, status: 0, expirada: false, error: "suscripcion_inactiva" };
      if (res.ok) enviados.push(p.id);
      else fallidos.set(res.error ?? "error", [...(fallidos.get(res.error ?? "error") ?? []), p.id]);
      if (res.expirada) expiradas.add(p.push_suscripcion_id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(o.paralelo ?? 8, pendientes.length) }, trabajador));

  const marcas: PromiseLike<{ error: { message?: string; code?: string } | null }>[] = [];
  if (enviados.length) {
    marcas.push(db.from("push_envio").update({ estado: "enviado", enviado_en: new Date().toISOString() }).in("id", enviados));
  }
  for (const [error, idsF] of fallidos) marcas.push(db.from("push_envio").update({ estado: "fallido", error }).in("id", idsF));
  // Suscripción anulada por el navegador: se borra (push_envio conserva la auditoría con el destino en null).
  if (expiradas.size) marcas.push(db.from("push_suscripcion").delete().in("id", [...expiradas]));
  for (const m of await Promise.all(marcas)) if (m.error) falla("auditoria", m.error);

  r.enviados = enviados.length;
  r.fallidos = [...fallidos.values()].reduce((n, v) => n + v.length, 0);
  r.expiradas = expiradas.size;
  return r;
}
