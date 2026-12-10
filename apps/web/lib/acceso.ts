/**
 * Acceso institucional mínimo (stopgap hasta el login por cédula, #68).
 *
 * Monitoreo y campo se desbloquean con un código institucional que se compara en el SERVIDOR; el servidor
 * emite una cookie httpOnly firmada con HMAC y desde ahí decide qué actor puede usar `/api/qvac` y `/api/pdf`.
 * El `actor` que manda el navegador ya no basta: solo `familias` es público.
 *
 * Variables: ACCESO_CODIGO_MONITOREO, ACCESO_CODIGO_CAMPO, SESION_SECRETO (≥ 16 caracteres).
 * Sin ningún código configurado: en desarrollo queda abierto (para trabajar sin fricción); en producción
 * (`NODE_ENV=production`) se niega todo lo que no sea familias. Un rol sin código nunca se puede desbloquear.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type RolAcceso = "monitoreo" | "campo";
export type ActorAcceso = "prevencion" | "campo" | "familias";

export const COOKIE = "tp_sesion";
const TTL_S = 12 * 60 * 60;

export interface ConfigAcceso {
  codigos: Partial<Record<RolAcceso, string>>;
  secreto: string | null;
  /** sin códigos y fuera de producción: todo permitido */
  abierto: boolean;
  ttlS: number;
}

let secretoEfimero: string | null = null;

export function leerAcceso(env: Record<string, string | undefined> = process.env): ConfigAcceso {
  const codigos: ConfigAcceso["codigos"] = {};
  if (env.ACCESO_CODIGO_MONITOREO) codigos.monitoreo = env.ACCESO_CODIGO_MONITOREO;
  if (env.ACCESO_CODIGO_CAMPO) codigos.campo = env.ACCESO_CODIGO_CAMPO;
  const abierto = !codigos.monitoreo && !codigos.campo && env.NODE_ENV !== "production";
  let secreto: string | null = env.SESION_SECRETO && env.SESION_SECRETO.length >= 16 ? env.SESION_SECRETO : null;
  if (!secreto && abierto) secreto = secretoEfimero ??= randomBytes(32).toString("hex"); // dev: las sesiones mueren al reiniciar
  return { codigos, secreto, abierto, ttlS: TTL_S };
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

/** Comparación en tiempo constante (se comparan los HMAC de ambos, así no importa el largo). */
export function codigoValido(cfg: ConfigAcceso, rol: RolAcceso, codigo: unknown): boolean {
  const real = cfg.codigos[rol];
  if (!real || typeof codigo !== "string" || !codigo) return false;
  const k = "comparar";
  return timingSafeEqual(firma(real, k), firma(codigo, k));
}

/**
 * Un solo login institucional (#112): el código decide el rol.
 * Si el mismo string estuviera configurado en ambos roles, gana monitoreo.
 */
export function resolverRolPorCodigo(cfg: ConfigAcceso, codigo: unknown): RolAcceso | null {
  if (typeof codigo !== "string" || !codigo) return null;
  if (codigoValido(cfg, "monitoreo", codigo)) return "monitoreo";
  if (codigoValido(cfg, "campo", codigo)) return "campo";
  return null;
}

/** Rol de la sesión actual. En modo abierto (dev sin códigos) equivale a monitoreo: todo permitido. */
export function rolDeSesion(token: string | undefined, cfg = leerAcceso()): RolAcceso | null {
  if (cfg.abierto) return "monitoreo";
  return leerToken(token, cfg.secreto);
}

/** familias es público; campo lo ve campo o monitoreo; prevención solo monitoreo. */
export function puedeActuar(rol: RolAcceso | null, actor: ActorAcceso): boolean {
  if (actor === "familias") return true;
  if (actor === "campo") return rol === "campo" || rol === "monitoreo";
  return rol === "monitoreo";
}

/** Límite de intentos fallidos por clave (IP) en memoria: frena la fuerza bruta sobre el código. */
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
    falla: (k: string, ahora = Date.now()) => { fallos.set(k, [...vigentes(k, ahora), ahora]); },
    ok: (k: string) => { fallos.delete(k); },
  };
}
