import { NextRequest, NextResponse } from "next/server";
import { crearLimitador } from "@/lib/acceso";
import { getDb } from "@/lib/db";
import { mensajeConfirmacion } from "@/lib/pushAvisos";
import { endpointPermitido, enviarPush, leerSuscripcion, leerVapid } from "@/lib/webPush";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limite = crearLimitador(20, 10 * 60_000);
const ip = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
const ZONA = /^Z[A-Z]-\d{1,3}$/;

async function leerJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? b : null;
  } catch {
    return null;
  }
}

/**
 * POST { suscripcion: PushSubscription.toJSON(), id_zona, consentimiento: true }
 * Opt-in explícito: guarda solo el endpoint del navegador, sus claves y la zona (sin cédula, nombre ni ubicación).
 * Un navegador = una zona: suscribirse de nuevo cambia la zona. Envía un aviso de confirmación.
 */
export async function POST(req: NextRequest) {
  const body = await leerJson(req);
  if (!body) return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  if (body.consentimiento !== true) return NextResponse.json({ error: "Falta el consentimiento explícito" }, { status: 400 });
  const idZona = body.id_zona;
  if (typeof idZona !== "string" || !ZONA.test(idZona)) return NextResponse.json({ error: "zona inválida" }, { status: 400 });
  const s = leerSuscripcion(body.suscripcion);
  if (!s) return NextResponse.json({ error: "suscripción inválida" }, { status: 400 });

  const db = getDb();
  const vapid = leerVapid();
  if (!db || !vapid) return NextResponse.json({ error: "Avisos no disponibles en este servidor" }, { status: 503 });

  const clave = ip(req);
  if (limite.bloqueado(clave)) return NextResponse.json({ error: "Demasiados intentos; espera unos minutos" }, { status: 429 });
  limite.falla(clave); // cuenta todos los intentos: cada alta envía un push

  const zona = await db.from("zona").select("id_zona,nombre_zona,tipo_amenaza").eq("id_zona", idZona).maybeSingle();
  if (zona.error) return NextResponse.json({ error: "No se pudo consultar la zona" }, { status: 502 });
  if (!zona.data) return NextResponse.json({ error: "zona no existe" }, { status: 404 });
  if (zona.data.tipo_amenaza === "incendio_forestal") {
    return NextResponse.json({ error: "Por ahora los avisos son de lluvia: esta zona es de incendio" }, { status: 400 });
  }

  const ahora = new Date().toISOString();
  const up = await db.from("push_suscripcion").upsert(
    { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, id_zona: idZona, activo: true, consentimiento_en: ahora, updated_at: ahora },
    { onConflict: "endpoint" },
  );
  if (up.error) return NextResponse.json({ error: "No se pudo guardar la suscripción" }, { status: 502 });

  // El aviso de confirmación es de cortesía: justo después de suscribirse el servicio de push puede responder
  // 404 un momento. No se borra por eso; si la suscripción de verdad murió, el despacho la limpia con su 410.
  const conf = await enviarPush(s, mensajeConfirmacion(idZona, zona.data.nombre_zona), vapid, { ttlS: 3600 });
  return NextResponse.json({ ok: true, id_zona: idZona, nombre_zona: zona.data.nombre_zona, confirmacion: conf.ok });
}

/** DELETE { endpoint }: baja inmediata. Se borra la fila (no solo se desactiva). */
export async function DELETE(req: NextRequest) {
  const body = await leerJson(req);
  if (!body || !endpointPermitido(body.endpoint)) return NextResponse.json({ error: "endpoint inválido" }, { status: 400 });
  const db = getDb();
  if (!db) return NextResponse.json({ error: "Avisos no disponibles en este servidor" }, { status: 503 });
  const del = await db.from("push_suscripcion").delete().eq("endpoint", body.endpoint);
  if (del.error) return NextResponse.json({ error: "No se pudo borrar la suscripción" }, { status: 502 });
  return NextResponse.json({ ok: true });
}
