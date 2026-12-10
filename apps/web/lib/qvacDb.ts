/**
 * Arma `Datos` (la misma forma que usan construirContexto y las tools) leyendo de Supabase en vez de
 * archivos. Las columnas de las tablas del schema se llaman igual que las de los CSV, así que el contexto
 * y el filtrado por rol no cambian: solo cambia de dónde salen las filas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Datos, Row } from "./qvacContext";

const PAGINA = 1000; // límite por defecto de PostgREST

const texto = (r: Record<string, unknown>): Row =>
  Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? "" : String(v)]));

async function todas(db: SupabaseClient, vista: string, orden: string): Promise<Record<string, unknown>[]> {
  const filas: Record<string, unknown>[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await db.from(vista).select("*").order(orden).range(desde, desde + PAGINA - 1);
    if (error) throw new Error(`${vista}: ${error.code ?? error.message}`);
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return filas;
  }
}

async function uno(db: SupabaseClient, tabla: string, filtro: (q: any) => any) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data, error } = await filtro(db.from(tabla).select("*")).limit(1);
  if (error) throw new Error(`${tabla}: ${error.code ?? error.message}`);
  return (data?.[0] ?? null) as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Lee el score vigente, la última lluvia/UNGRD OK y los incidentes vigentes. Lanza si la BD no responde. */
export async function cargarDatosBD(db: SupabaseClient, canales: Datos["canales"]): Promise<Datos> {
  const [planes, inmuebles, run, lluviaRun, ungrdRun, incidentes] = await Promise.all([
    todas(db, "v_mapa_plan_actual", "orden"),
    todas(db, "v_mapa_inmuebles_actual", "id_inmueble"),
    uno(db, "model_run", (q) => q.eq("is_current", true)),
    uno(db, "ingest_run", (q) => q.in("fuente", ["ideam_lluvia", "all"]).eq("ok", true).order("generado_en", { ascending: false })),
    uno(db, "ingest_run", (q) => q.eq("fuente", "ungrd").eq("ok", true).order("generado_en", { ascending: false })),
    todas(db, "v_incidentes_zona_vigentes", "iniciado_en"),
  ]);
  if (!run || !planes.length) throw new Error("model_run: no hay corrida vigente (is_current)");

  // La tabla plan_inmueble puede no existir todavía (propuesta en docs/WORKER_COLA.md): sin ella se usan los archivos.
  const planesInmueble = await todas(db, "plan_inmueble", "id_inmueble")
    .then((f) => Object.fromEntries(f.map((r) => [String(r.id_inmueble), r])) as unknown as Datos["planesInmueble"])
    .catch(() => null);

  const lluvia = lluviaRun
    ? (await db.from("lluvia_zona").select("*").eq("ingest_run_id", lluviaRun.id)).data ?? []
    : [];
  const agregados = ungrdRun
    ? (await db.from("ungrd_agregado").select("*").eq("ingest_run_id", ungrdRun.id)).data ?? []
    : [];

  // ungrd_agregado.clave = "grupo.valor" (p. ej. por_amenaza_reto.inundacion) -> { por_amenaza_reto: { inundacion: payload } }
  const ag: Record<string, Record<string, unknown>> = {};
  for (const a of agregados as { clave: string; payload: unknown }[]) {
    const [grupo, ...resto] = a.clave.split(".");
    if (grupo === "total") continue;
    (ag[grupo] ??= {})[resto.join(".")] = a.payload;
  }
  const total = (agregados as { clave: string; payload: unknown }[]).find((a) => a.clave === "total")?.payload;

  return {
    planes: planes.map(texto),
    inmuebles: inmuebles.map(texto),
    meta: { model_version: run.model_version, indicadores: run.indicadores, pesos: run.pesos, cortes: run.cortes },
    lluviaZonas: lluviaRun
      ? { generado_en: lluviaRun.generado_en, retraso_horas: lluviaRun.retraso_horas, tiempo_real: lluviaRun.tiempo_real,
          nota: lluviaRun.nota, zonas: lluvia }
      : null,
    ungrd: ungrdRun ? { generado_en: ungrdRun.generado_en, nota: ungrdRun.nota, agregados: { total, ...ag } } : null,
    canales,
    incidentes: incidentes as unknown as Datos["incidentes"],
    planesInmueble,
    origen: "bd",
  };
}
