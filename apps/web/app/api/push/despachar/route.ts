import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { despachar } from "@/lib/pushDespacho";
import { leerVapid } from "@/lib/webPush";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const huella = (s: string) => createHash("sha256").update(s).digest();

/**
 * POST (Authorization: Bearer PUSH_DESPACHO_SECRETO): envía los avisos de las alertas de lluvia vigentes.
 * Lo llama el worker después de `ingest.py --bd`; repetirlo no duplica avisos (clave_dedupe).
 */
export async function POST(req: NextRequest) {
  const secreto = process.env.PUSH_DESPACHO_SECRETO ?? "";
  if (secreto.length < 16) return NextResponse.json({ error: "Despacho no configurado (PUSH_DESPACHO_SECRETO)" }, { status: 503 });
  const dado = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(huella(dado), huella(secreto))) return NextResponse.json({ error: "no autorizado" }, { status: 401 });

  const db = getDb();
  const vapid = leerVapid();
  if (!db || !vapid) return NextResponse.json({ error: "Faltan Supabase o las claves VAPID" }, { status: 503 });
  try {
    return NextResponse.json(await despachar(db, vapid));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.slice(0, 300) }, { status: 502 });
  }
}
