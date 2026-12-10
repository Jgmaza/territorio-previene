/**
 * Cliente de Supabase para el SERVIDOR (rutas /api/*, Server Components). No importar desde componentes
 * "use client": usa la service role key, que se salta RLS y nunca debe llegar al navegador.
 *
 * Variables (ver .env.example en la raíz):
 *   SUPABASE_URL                 https://<proyecto>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    clave service_role (secreto de servidor)
 *
 * Las tablas y vistas las define db/schema.sql (issue #62). Este módulo solo se conecta; si faltan las
 * variables devuelve null y quien lo use cae al respaldo de archivos (`qvacData.ts`).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface DbConfig {
  url: string;
  key: string;
}

export function leerConfigDb(env: NodeJS.ProcessEnv = process.env): DbConfig | null {
  const url = (env.SUPABASE_URL ?? "").trim();
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !key) return null;
  try {
    const u = new URL(url);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) return null; // nada de http remoto
  } catch {
    return null;
  }
  return { url, key };
}

let cliente: { cfg: DbConfig; db: SupabaseClient } | null = null;

/** Cliente compartido (uno por proceso). null si Supabase no está configurado. */
export function getDb(env: NodeJS.ProcessEnv = process.env): SupabaseClient | null {
  const cfg = leerConfigDb(env);
  if (!cfg) return null;
  if (!cliente || cliente.cfg.url !== cfg.url || cliente.cfg.key !== cfg.key) {
    cliente = {
      cfg,
      // Sin sesión: es un cliente de servidor, no inicia ni guarda sesiones de usuario.
      db: createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } }),
    };
  }
  return cliente.db;
}

/** Comprobación para /api/health o para depurar: ¿responde la BD y existe el schema? Nunca devuelve la clave. */
export async function probarDb(db: SupabaseClient | null = getDb()): Promise<{ ok: boolean; motivo?: string }> {
  if (!db) return { ok: false, motivo: "no_configurada" };
  const { error } = await db.from("model_run").select("id", { head: true, count: "exact" }).limit(1);
  if (!error) return { ok: true };
  // 42P01 / PGRST205: la tabla no existe (schema sin aplicar); el resto es red o permisos.
  return { ok: false, motivo: /42P01|PGRST205/.test(`${error.code}`) ? "sin_schema" : (error.code || "error") };
}
