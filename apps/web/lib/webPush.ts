/**
 * Web Push sin dependencias (solo `node:crypto`), para el SERVIDOR. Nunca importar desde el navegador.
 *
 *   - Cifrado del mensaje: RFC 8291 (aes128gcm, ECDH P-256 + HKDF), un solo registro.
 *   - Identificación del servidor: RFC 8292 (VAPID, JWT ES256).
 *
 * Variables (ver .env.example):
 *   VAPID_PUBLIC_KEY    clave pública P-256 sin comprimir, base64url (65 bytes). La usa el navegador al suscribirse.
 *   VAPID_PRIVATE_KEY   escalar privado, base64url (32 bytes). Secreto de servidor.
 *   VAPID_SUBJECT       contacto del emisor: https://… o mailto:… (por defecto NEXT_PUBLIC_APP_URL).
 */
import { createCipheriv, createECDH, createHmac, createPrivateKey, randomBytes, sign, type ECDH } from "node:crypto";

export interface SuscripcionPush {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface Vapid {
  publica: string;
  privada: string;
  sujeto: string;
}

export interface ResultadoEnvio {
  ok: boolean;
  status: number;
  /** 404/410: el navegador anuló la suscripción; hay que borrarla. */
  expirada: boolean;
  error?: string;
}

const REGISTRO = 4096;
const MAX_PAYLOAD = REGISTRO - 16 - 1 - 100; // tag GCM + delimitador, con margen

const hmac = (clave: Buffer, datos: Buffer) => createHmac("sha256", clave).update(datos).digest();
const desdeB64u = (s: string) => Buffer.from(s, "base64url");

/** Servicios de push de los navegadores. Solo a estos se envía: un endpoint arbitrario sería SSRF. */
const HOSTS_PUSH = [/^fcm\.googleapis\.com$/, /^jmt\d+\.google\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/];

export function endpointPermitido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && HOSTS_PUSH.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

/** Valida la forma de `PushSubscription.toJSON()` que manda el navegador. null si no sirve. */
export function leerSuscripcion(raw: unknown): SuscripcionPush | null {
  const r = (raw ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const { p256dh, auth } = r.keys ?? {};
  if (!endpointPermitido(r.endpoint) || typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (desdeB64u(p256dh).length !== 65 || desdeB64u(p256dh)[0] !== 0x04 || desdeB64u(auth).length !== 16) return null;
  return { endpoint: r.endpoint, p256dh, auth };
}

export function leerVapid(env: Record<string, string | undefined> = process.env): Vapid | null {
  const publica = (env.VAPID_PUBLIC_KEY ?? "").trim();
  const privada = (env.VAPID_PRIVATE_KEY ?? "").trim();
  const sujeto = (env.VAPID_SUBJECT || env.NEXT_PUBLIC_APP_URL || "").trim();
  if (!publica || !privada || !/^(https:\/\/|mailto:)/.test(sujeto)) return null;
  if (desdeB64u(publica).length !== 65 || desdeB64u(privada).length > 32) return null;
  return { publica, privada, sujeto };
}

/** Par de claves VAPID nuevo, para `.env`. */
export function generarVapid(): { publica: string; privada: string } {
  const e = createECDH("prime256v1");
  e.generateKeys();
  return { publica: e.getPublicKey("base64url"), privada: relleno32(e.getPrivateKey()).toString("base64url") };
}

const relleno32 = (b: Buffer) => (b.length >= 32 ? b : Buffer.concat([Buffer.alloc(32 - b.length), b]));

/**
 * RFC 8291: cifra `payload` para la suscripción. `efimera` y `sal` solo se inyectan en las pruebas.
 * Cuerpo = sal(16) ‖ rs(4) ‖ idlen(1) ‖ clave pública efímera(65) ‖ AES-128-GCM(payload ‖ 0x02).
 */
export function cifrar(payload: Buffer, p256dh: string, auth: string, efimera?: ECDH, sal: Buffer = randomBytes(16)): Buffer {
  if (payload.length > MAX_PAYLOAD) throw new Error(`payload de ${payload.length} bytes: máximo ${MAX_PAYLOAD}`);
  const ua = desdeB64u(p256dh);
  const secretoAuth = desdeB64u(auth);
  const as = efimera ?? createECDH("prime256v1");
  if (!efimera) as.generateKeys();
  const asPublica = as.getPublicKey();

  const ecdh = as.computeSecret(ua);
  const prkClave = hmac(secretoAuth, ecdh);
  const ikm = hmac(prkClave, Buffer.concat([Buffer.from("WebPush: info\0"), ua, asPublica, Buffer.from([1])]));
  const prk = hmac(sal, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);

  const c = createCipheriv("aes-128-gcm", cek, nonce);
  const cifrado = Buffer.concat([c.update(Buffer.concat([payload, Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const cabecera = Buffer.alloc(21);
  sal.copy(cabecera, 0);
  cabecera.writeUInt32BE(REGISTRO, 16);
  cabecera.writeUInt8(asPublica.length, 20);
  return Buffer.concat([cabecera, asPublica, cifrado]);
}

/** RFC 8292: cabecera `Authorization: vapid t=<JWT ES256>, k=<clave pública>` para el origen del endpoint. */
export function cabeceraVapid(endpoint: string, vapid: Vapid, ahora = Date.now(), ttlS = 12 * 3600): string {
  const pub = desdeB64u(vapid.publica);
  const clave = createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC", crv: "P-256", d: relleno32(desdeB64u(vapid.privada)).toString("base64url"),
      x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33, 65).toString("base64url"),
    },
  });
  const parte = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const datos = `${parte({ typ: "JWT", alg: "ES256" })}.${parte({
    aud: new URL(endpoint).origin, exp: Math.floor(ahora / 1000) + ttlS, sub: vapid.sujeto,
  })}`;
  const firma = sign("sha256", Buffer.from(datos), { key: clave, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `vapid t=${datos}.${firma}, k=${vapid.publica}`;
}

export interface OpcionesEnvio {
  /** Segundos que el servicio de push guarda el mensaje si el teléfono está apagado. */
  ttlS?: number;
  urgencia?: "normal" | "high";
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export async function enviarPush(s: SuscripcionPush, mensaje: object, vapid: Vapid, o: OpcionesEnvio = {}): Promise<ResultadoEnvio> {
  if (!endpointPermitido(s.endpoint)) return { ok: false, status: 0, expirada: true, error: "endpoint_no_permitido" };
  let cuerpo: Buffer;
  try {
    cuerpo = cifrar(Buffer.from(JSON.stringify(mensaje)), s.p256dh, s.auth);
  } catch (e) {
    // Claves del navegador inválidas: la suscripción no sirve.
    return { ok: false, status: 0, expirada: true, error: `cifrado: ${(e as Error).message}`.slice(0, 200) };
  }
  try {
    const r = await (o.fetch ?? fetch)(s.endpoint, {
      method: "POST",
      headers: {
        Authorization: cabeceraVapid(s.endpoint, vapid),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(o.ttlS ?? 24 * 3600),
        Urgency: o.urgencia ?? "normal",
      },
      body: new Uint8Array(cuerpo),
      signal: AbortSignal.timeout(o.timeoutMs ?? 10_000),
    });
    const ok = r.status >= 200 && r.status < 300;
    return { ok, status: r.status, expirada: r.status === 404 || r.status === 410, error: ok ? undefined : `http_${r.status}` };
  } catch (e) {
    return { ok: false, status: 0, expirada: false, error: (e as Error).name === "TimeoutError" ? "timeout" : "red" };
  }
}
