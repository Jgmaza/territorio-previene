/** Lee del disco los archivos que alimentan a QVAC (solo servidor). Si falta alguno, esa señal se omite. */
import { readFile } from "fs/promises";
import path from "path";
import Papa from "papaparse";
import type { Datos, Row } from "./qvacContext";
import { getDb } from "./db";
import { cargarDatosBD } from "./qvacDb";

const WEB = process.cwd(); // apps/web en `next dev` / `next start`
const REPO = path.join(WEB, "..", "..");
const TTL_MS = 60_000;
let cache: { en: number; datos: Datos } | null = null;

async function texto(p: string): Promise<string | null> {
  try {
    return await readFile(p, "utf8");
  } catch {
    return null;
  }
}

const csv = (t: string | null): Row[] =>
  t ? Papa.parse<Row>(t, { header: true, skipEmptyLines: true }).data : [];

async function json(p: string) {
  const t = await texto(p);
  try {
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
}

/**
 * Supabase primero (si está configurado y responde); si no, los archivos del repo. Así la demo no se cae
 * si la BD no está lista o se cae la red. El motivo del respaldo se anota en consola, sin secretos.
 */
export async function cargarDatos(): Promise<Datos> {
  if (cache && Date.now() - cache.en < TTL_MS) return cache.datos;
  const db = getDb();
  if (db) {
    try {
      const canales = await json(path.join(REPO, "prompts", "canales_verificados.json"));
      const datos = await cargarDatosBD(db, canales);
      datos.planesInmueble ??= await json(path.join(REPO, "data", "raw", "ingest", "planes_inmueble.json")).then((d) => d?.planes ?? null);
      cache = { en: Date.now(), datos };
      return datos;
    } catch (e) {
      console.warn(`[qvac] BD no disponible, uso archivos: ${(e as Error).message}`);
    }
  }
  return cargarArchivos();
}

async function cargarArchivos(): Promise<Datos> {
  const [planes, inmuebles, meta, lluviaZonas, ungrd, canales, planesDoc] = await Promise.all([
    texto(path.join(WEB, "public", "data", "plan_zonas.csv")).then(csv),
    texto(path.join(WEB, "public", "data", "riesgo_inmuebles.csv")).then(csv),
    json(path.join(WEB, "public", "data", "score_meta.json")),
    json(path.join(REPO, "data", "raw", "ingest", "lluvia_zonas.json")),
    json(path.join(REPO, "data", "raw", "ingest", "ungrd_atlantico.json")),
    json(path.join(REPO, "prompts", "canales_verificados.json")),
    json(path.join(REPO, "data", "raw", "ingest", "planes_inmueble.json")),
  ]);
  const datos: Datos = { planes, inmuebles, meta, lluviaZonas, ungrd, canales, incidentes: [], origen: "archivos", planesInmueble: planesDoc?.planes ?? null };
  cache = { en: Date.now(), datos };
  return datos;
}

export async function cargarPrompt(archivo: string, respaldo: string): Promise<string> {
  return (await texto(path.join(REPO, "prompts", archivo))) ?? respaldo;
}
