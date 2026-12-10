/**
 * Acceso institucional: usuario + contraseña contra `usuario` en BD.
 *
 * Convención L1 (hasta columnas `login` / `password_hash`):
 *   cedula_hash = `login:<usuario>:<scrypt$salt$hash>`
 * Demo: admin/admin → monitoreo; campo/campo → campo.
 *
 * Cookie httpOnly firmada (HMAC). `familias` sigue público sin sesión.
 * Variables: SUPABASE_* (BD), SESION_SECRETO (≥ 16). Sin BD y fuera de producción: modo abierto
 * (acepta los mismos usuarios demo en memoria).
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export type RolAcceso = "monitoreo" | "campo";
export type ActorAcceso = "prevencion" | "campo" | "familias";

export const COOKIE = "tp_sesion";
const TTL_S = 12 * 60 * 60;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 } as const;

export interface ConfigAcceso {
  /** sin BD y fuera de producción: permite login demo local */
  abierto: boolean;
  secreto: string | null;
  ttlS: number;
}

let secretoEfimero: string | null = null;

function tieneDb(env: Record<string, string | undefined>): boolean {
  return !!(env.SUPABASE_URL?.trim() && env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function leerAcceso(env: Record<string, string | undefined> = process.env): ConfigAcceso {
  const abierto = !tieneDb(env) && env.NODE_ENV !== "production";
  let secreto: string | null = env.SESION_SECRETO && env.SESION_SECRETO.length >= 16 ? env.SESION_SECRETO : null;
  if (!secreto && abierto) secreto = secretoEfimero ??= randomBytes(32).toString("hex");
  return { abierto, secreto, ttlS: TTL_S };
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const firma = (datos: string, secreto: string) => createHmac("sha256", secreto).update(datos).digest();

export function crearToken(rol: RolAcceso, secreto: string, ahora = Date.now(), ttlS = TTL_S): string {
  const p = b64(JSON.stringify({ r: rol, e: Math.floor(ahora / 1000) + ttlS }));
  return `${p}.${b64(firma(p, secreto))}`;
}

export function leerToken(token: string | undefined, secreto: string | null, ahora = Date.now()): RolAcceso | null {
  if (!token || !secreto) return null;
  const [p, f, resto] = token.split(".");
  if (!p || !f || resto !== undefined) return null;
  const esperada = firma(p, secreto);
  let dada: Buffer;
  try {
    dada = Buffer.from(f, "base64url");
  } catch {
    return null;
  }
  if (dada.length !== esperada.length || !timingSafeEqual(dada, esperada)) return null;
  try {
    const { r, e } = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    if ((r !== "monitoreo" && r !== "campo") || typeof e !== "number" || e * 1000 < ahora) return null;
    return r;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const h = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${salt.toString("base64url")}$${h.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [kind, s, h] = String(stored).split("$");
  if (kind !== "scrypt" || !s || !h) return false;
  let salt: Buffer;
  let expect: Buffer;
  try {
    salt = Buffer.from(s, "base64url");
    expect = Buffer.from(h, "base64url");
  } catch {
    return false;
  }
  const got = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return got.length === expect.length && timingSafeEqual(got, expect);
}

/** `cedula_hash` con prefijo login:usuario:scrypt$… */
export function parseCredencialLogin(cedulaHash: string): { login: string; passwordHash: string } | null {
  if (typeof cedulaHash !== "string" || !cedulaHash.startsWith("login:")) return null;
  const rest = cedulaHash.slice("login:".length);
  const i = rest.indexOf(":");
  if (i <= 0) return null;
  const login = rest.slice(0, i);
  const passwordHash = rest.slice(i + 1);
  if (!login || !passwordHash.startsWith("scrypt$")) return null;
  return { login, passwordHash };
}

export function normalizarUsuario(u: unknown): string | null {
  if (typeof u !== "string") return null;
  const t = u.trim().toLowerCase();
  return t || null;
}

/** Demo local sin BD: mismos usuarios que en producción. */
export function resolverRolDemoLocal(usuario: string, password: string): RolAcceso | null {
  if (usuario === "admin" && password === "admin") return "monitoreo";
  if (usuario === "campo" && password === "campo") return "campo";
  return null;
}

export function rolInstitucional(appRol: string | null | undefined): RolAcceso | null {
  if (appRol === "monitoreo" || appRol === "campo") return appRol;
  return null;
}

/** Rol de la sesión. En modo abierto (dev sin BD) equivale a monitoreo si no hay cookie. */
export function rolDeSesion(token: string | undefined, cfg = leerAcceso()): RolAcceso | null {
  if (cfg.abierto && !token) return "monitoreo";
  return leerToken(token, cfg.secreto);
}

/** familias es público; campo lo ve campo o monitoreo; prevención solo monitoreo. */
export function puedeActuar(rol: RolAcceso | null, actor: ActorAcceso): boolean {
  if (actor === "familias") return true;
  if (actor === "campo") return rol === "campo" || rol === "monitoreo";
  return rol === "monitoreo";
}

/** Límite de intentos fallidos por clave (IP) en memoria. */
export function crearLimitador(max = 5, ventanaMs = 5 * 60_000) {
  const fallos = new Map<string, number[]>();
  const vigentes = (k: string, ahora: number) => {
    const v = (fallos.get(k) ?? []).filter((t) => ahora - t < ventanaMs);
    if (v.length) fallos.set(k, v);
    else fallos.delete(k);
    return v;
  };
  return {
    bloqueado: (k: string, ahora = Date.now()) => vigentes(k, ahora).length >= max,
    falla: (k: string, ahora = Date.now()) => {
      fallos.set(k, [...vigentes(k, ahora), ahora]);
    },
    ok: (k: string) => {
      fallos.delete(k);
    },
  };
}
