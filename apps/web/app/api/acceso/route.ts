import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE,
  crearLimitador,
  crearToken,
  leerAcceso,
  resolverRolPorCodigo,
  rolDeSesion,
  type RolAcceso,
} from "@/lib/acceso";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limite = crearLimitador();
const limiteGlobal = crearLimitador(30); // si rotan IPs (x-forwarded-for es falsificable), igual se frena el total
const ip = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** GET: ¿qué rol tiene esta sesión? `abierto` = desarrollo sin códigos configurados. */
export async function GET(req: NextRequest) {
  const cfg = leerAcceso();
  return NextResponse.json({ rol: rolDeSesion(req.cookies.get(COOKIE)?.value, cfg), abierto: cfg.abierto });
}

/**
 * POST { codigo }: un solo login institucional (#112).
 * El código determina `app_rol` (monitoreo | campo). `rol` en el body es opcional/legacy y se ignora:
 * la sesión siempre sale del código.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const cfg = leerAcceso();
  if (cfg.abierto) {
    // Dev sin códigos: permite entrar; si mandan rol legacy válido se respeta, si no → monitoreo.
    const rol: RolAcceso = body.rol === "campo" ? "campo" : "monitoreo";
    return NextResponse.json({ rol, abierto: true });
  }
  if (!cfg.secreto) {
    return NextResponse.json({ error: "Acceso no configurado en el servidor (SESION_SECRETO)" }, { status: 503 });
  }
  if (!cfg.codigos.monitoreo && !cfg.codigos.campo) {
    return NextResponse.json({ error: "No hay códigos institucionales configurados" }, { status: 503 });
  }

  const clave = ip(req);
  if (limite.bloqueado(clave) || limiteGlobal.bloqueado("*")) {
    return NextResponse.json({ error: "Demasiados intentos; espera unos minutos" }, { status: 429 });
  }

  const rol = resolverRolPorCodigo(cfg, body.codigo);
  if (!rol) {
    limite.falla(clave);
    limiteGlobal.falla("*");
    return NextResponse.json({ error: "Código incorrecto" }, { status: 401 });
  }
  limite.ok(clave);

  const res = NextResponse.json({ rol });
  res.cookies.set({
    name: COOKIE,
    value: crearToken(rol, cfg.secreto),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: cfg.ttlS,
  });
  return res;
}

/** DELETE: cerrar sesión. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: COOKIE, value: "", httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
