import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { leerVapid } from "@/lib/webPush";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET: ¿hay avisos push en este servidor? Devuelve la clave pública VAPID con la que se suscribe el navegador. */
export async function GET() {
  const vapid = leerVapid();
  const disponible = !!vapid && !!getDb();
  return NextResponse.json({ disponible, clave: disponible ? vapid!.publica : null });
}
