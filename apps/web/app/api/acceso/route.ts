import { NextRequest, NextResponse } from "next/server";
import {
  COOKIE,
  crearLimitador,
  crearToken,
  leerAcceso,
  normalizarUsuario,
  parseCredencialLogin,
  resolverRolDemoLocal,
  rolDeSesion,
  rolInstitucional,
  verifyPassword,
  type RolAcceso,
} from "@/lib/acceso";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limite = crearLimitador();
const limiteGlobal = crearLimitador(30);
const ip = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** GET: rol de sesión. `abierto` = desarrollo sin BD. */
export async function GET(req: NextRequest) {
  const cfg = leerAcceso();
  return NextResponse.json({ rol: rolDeSesion(req.cookies.get(COOKIE)?.value, cfg), abierto: cfg.abierto });
}

async function autenticarEnBd(usuario: string, password: string): Promise<RolAcceso | null> {
  const db = getDb();
  if (!db) return null;
  const { data, error } = await db
    .from("usuario")
    .select("app_rol,cedula_hash,activo")
    .eq("activo", true)
    .like("cedula_hash", `login:${usuario}:%`)
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const cred = parseCredencialLogin(data.cedula_hash);
  if (!cred || cred.login !== usuario) return null;
  if (!verifyPassword(password, cred.passwordHash)) return null;
  return rolInstitucional(data.app_rol);
}

/**
 * POST { usuario, password }: login institucional.
 * admin → monitoreo; campo → campo (filas en `usuario`).
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const cfg = leerAcceso();
  const usuario = normalizarUsuario(body.usuario);
  const password = typeof body.password === "string" ? body.password : "";
  if (!usuario || !password) {
    return NextResponse.json({ error: "Usuario y contraseña requeridos" }, { status: 400 });
  }

  if (!cfg.secreto) {
    return NextResponse.json({ error: "Acceso no configurado en el servidor (SESION_SECRETO)" }, { status: 503 });
  }

  const clave = ip(req);
  if (limite.bloqueado(clave) || limiteGlobal.bloqueado("*")) {
    return NextResponse.json({ error: "Demasiados intentos; espera unos minutos" }, { status: 429 });
  }

  let rol: RolAcceso | null = await autenticarEnBd(usuario, password);
  if (!rol && cfg.abierto) {
    rol = resolverRolDemoLocal(usuario, password);
  }

  if (!rol) {
    limite.falla(clave);
    limiteGlobal.falla("*");
    return NextResponse.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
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
