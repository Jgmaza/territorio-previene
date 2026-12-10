// Ejecutar: node --test apps/web/tests/push.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from "node:crypto";
import { cabeceraVapid, cifrar, endpointPermitido, enviarPush, generarVapid, leerSuscripcion, leerVapid } from "../lib/webPush.ts";
import { claveDedupe, diaColombia, lugarZona, mensajeAviso, planearEnvios } from "../lib/pushAvisos.ts";

const hmac = (k, d) => createHmac("sha256", k).update(d).digest();

/** Lado del navegador de RFC 8291, escrito aparte para comprobar el cifrado de ida y vuelta. */
function descifrar(cuerpo, ua, auth) {
  const sal = cuerpo.subarray(0, 16);
  const idlen = cuerpo[20];
  const asPub = cuerpo.subarray(21, 21 + idlen);
  const datos = cuerpo.subarray(21 + idlen);
  const ecdh = ua.computeSecret(asPub);
  const ikm = hmac(hmac(auth, ecdh), Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPub, Buffer.from([1])]));
  const prk = hmac(sal, ikm);
  const d = createDecipheriv("aes-128-gcm", hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16),
    hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12));
  d.setAuthTag(datos.subarray(-16));
  const plano = Buffer.concat([d.update(datos.subarray(0, -16)), d.final()]);
  assert.equal(plano[plano.length - 1], 2, "delimitador de último registro");
  return plano.subarray(0, -1);
}

function navegador() {
  const ua = createECDH("prime256v1");
  ua.generateKeys();
  const auth = randomBytes(16);
  return { ua, auth, p256dh: ua.getPublicKey("base64url"), authB64: auth.toString("base64url") };
}

test("cifrado RFC 8291: ida y vuelta, cabecera y payload grande", () => {
  const n = navegador();
  const msg = Buffer.from(JSON.stringify({ titulo: "Lluvia fuerte en tu zona", cuerpo: "ñ ¿ á" }));
  const cuerpo = cifrar(msg, n.p256dh, n.authB64);
  assert.equal(cuerpo.readUInt32BE(16), 4096);
  assert.equal(cuerpo[20], 65);
  assert.deepEqual(descifrar(cuerpo, n.ua, n.auth), msg);
  assert.notDeepEqual(cifrar(msg, n.p256dh, n.authB64), cuerpo, "sal y clave efímera nuevas en cada envío");
  assert.throws(() => cifrar(Buffer.alloc(5000), n.p256dh, n.authB64), /máximo/);
});

test("VAPID: JWT ES256 verificable, aud = origen del endpoint, exp ≤ 24 h", () => {
  const v = { ...generarVapid(), sujeto: "https://territorio-previene.vercel.app" };
  const ahora = 1_800_000_000_000;
  const h = cabeceraVapid("https://fcm.googleapis.com/fcm/send/abc?x=1", v, ahora);
  const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, v.publica);
  const [enc, claims, firma] = t.split(".");
  const c = JSON.parse(Buffer.from(claims, "base64url"));
  assert.equal(c.aud, "https://fcm.googleapis.com");
  assert.equal(c.sub, v.sujeto);
  assert.ok(c.exp - ahora / 1000 <= 24 * 3600);
  const pub = Buffer.from(v.publica, "base64url");
  const clave = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
  assert.ok(verify("sha256", Buffer.from(`${enc}.${claims}`), { key: clave, dsaEncoding: "ieee-p1363" }, Buffer.from(firma, "base64url")));
});

test("endpoints: solo servicios de push de navegadores (anti SSRF)", () => {
  for (const ok of ["https://fcm.googleapis.com/fcm/send/a", "https://jmt17.google.com/fcm/send/a", "https://updates.push.services.mozilla.com/wpush/v2/a",
    "https://web.push.apple.com/a", "https://wns2-par02p.notify.windows.com/w/?token=a"]) assert.ok(endpointPermitido(ok), ok);
  for (const malo of ["http://fcm.googleapis.com/a", "https://fcm.googleapis.com:8443/a", "https://fcm.googleapis.com.evil.io/a",
    "https://evil.io/fcm.googleapis.com", "https://169.254.169.254/latest", "https://accounts.google.com/a", "https://u:p@fcm.googleapis.com/a",
    "file:///etc/passwd", "", null, 3]) assert.equal(endpointPermitido(malo), false, String(malo));
});

test("suscripción del navegador: valida forma y tamaño de claves", () => {
  const n = navegador();
  const base = { endpoint: "https://fcm.googleapis.com/fcm/send/a", keys: { p256dh: n.p256dh, auth: n.authB64 } };
  assert.deepEqual(leerSuscripcion(base), { endpoint: base.endpoint, p256dh: n.p256dh, auth: n.authB64 });
  assert.equal(leerSuscripcion({ ...base, keys: { ...base.keys, auth: "corto" } }), null);
  assert.equal(leerSuscripcion({ ...base, keys: { ...base.keys, p256dh: randomBytes(65).toString("base64url") } }), null);
  assert.equal(leerSuscripcion({ ...base, endpoint: "https://evil.io/x" }), null);
  assert.equal(leerSuscripcion(null), null);
});

test("config VAPID: faltan claves o sujeto → null", () => {
  const { publica, privada } = generarVapid();
  assert.ok(leerVapid({ VAPID_PUBLIC_KEY: publica, VAPID_PRIVATE_KEY: privada, NEXT_PUBLIC_APP_URL: "https://x.app" }));
  assert.equal(leerVapid({ VAPID_PUBLIC_KEY: publica, VAPID_PRIVATE_KEY: privada }), null);
  assert.equal(leerVapid({ VAPID_PUBLIC_KEY: publica, VAPID_PRIVATE_KEY: privada, VAPID_SUBJECT: "x@y.co" }), null);
  assert.equal(leerVapid({ VAPID_PRIVATE_KEY: privada, VAPID_SUBJECT: "https://x.app" }), null);
});

test("enviarPush: cabeceras, cuerpo cifrado y 410 = suscripción expirada", async () => {
  const n = navegador();
  const v = { ...generarVapid(), sujeto: "https://x.app" };
  const s = { endpoint: "https://fcm.googleapis.com/fcm/send/a", p256dh: n.p256dh, auth: n.authB64 };
  let visto;
  const falso = (status) => async (url, init) => { visto = { url, init }; return new Response(null, { status }); };
  const r = await enviarPush(s, { titulo: "hola" }, v, { fetch: falso(201), urgencia: "high", ttlS: 60 });
  assert.deepEqual(r, { ok: true, status: 201, expirada: false, error: undefined });
  assert.equal(visto.init.headers["Content-Encoding"], "aes128gcm");
  assert.equal(visto.init.headers.Urgency, "high");
  assert.equal(visto.init.headers.TTL, "60");
  assert.match(visto.init.headers.Authorization, /^vapid t=/);
  assert.deepEqual(JSON.parse(descifrar(Buffer.from(visto.init.body), n.ua, n.auth)), { titulo: "hola" });
  assert.equal((await enviarPush(s, {}, v, { fetch: falso(410) })).expirada, true);
  assert.equal((await enviarPush(s, {}, v, { fetch: falso(429) })).expirada, false);
  assert.equal((await enviarPush({ ...s, endpoint: "https://evil.io/x" }, {}, v, { fetch: falso(201) })).ok, false);
});

const inc = (id, zona, sev, extra = {}) => ({ id, tipo: "alerta_lluvia", severidad: sev, id_zona: zona,
  iniciado_en: "2026-12-09T23:50:00-05:00", detalle: { retraso_horas: 23.2, tiempo_real: false }, ...extra });

test("avisos: solo lluvia con zona; una fila por suscripción de la zona", () => {
  const filas = planearEnvios(
    [inc("a", "ZI-01", "sobre_umbral"), inc("b", "ZD-02", "vigilancia"), inc("c", null, "vigilancia"),
      { ...inc("d", "ZI-03", "evento"), tipo: "evento_ungrd" }, inc("e", "ZI-04", "info")],
    [{ id: "s1", id_zona: "ZI-01" }, { id: "s2", id_zona: "ZI-01" }, { id: "s3", id_zona: "ZD-02" }, { id: "s4", id_zona: "ZI-03" }],
    { "ZI-01": "Inundación San Isidro - La Esperanza" },
  );
  assert.deepEqual(filas.map((f) => [f.push_suscripcion_id, f.incidente_potencial_id]), [["s1", "a"], ["s2", "a"], ["s3", "b"]]);
  assert.equal(filas[0].clave_dedupe, "alerta_lluvia:ZI-01:sobre_umbral:2026-12-09");
  assert.equal(filas[0].payload.url, "/?zona=ZI-01#consulta");
  assert.ok(!JSON.stringify(filas).match(/cedula|direcci|nombre/i), "sin datos personales en el payload");
});

test("dedupe: mismo día y severidad = misma clave; sube la severidad u otro día = clave nueva", () => {
  const a = claveDedupe(inc("1", "ZI-01", "vigilancia"));
  assert.equal(claveDedupe(inc("2", "ZI-01", "vigilancia")), a, "otra corrida con el mismo dato del IDEAM");
  assert.notEqual(claveDedupe(inc("3", "ZI-01", "sobre_umbral")), a);
  assert.notEqual(claveDedupe(inc("4", "ZI-01", "vigilancia", { iniciado_en: "2026-12-10T08:00:00-05:00" })), a);
  assert.equal(diaColombia("2026-12-10T03:00:00Z"), "2026-12-09", "03:00 UTC es la noche anterior en Colombia");
});

test("textos: lugar limpio, retraso honesto y 123", () => {
  assert.equal(lugarZona("Inundación San Isidro - La Esperanza"), "San Isidro - La Esperanza");
  assert.equal(lugarZona("Inundación ribereña Las Garzas"), "Las Garzas");
  assert.equal(lugarZona("Ladera Alto Bonito"), "Ladera Alto Bonito");
  assert.equal(lugarZona(null), null);
  const m = mensajeAviso(inc("a", "ZI-07", "sobre_umbral"), "Inundación ribereña Las Garzas");
  assert.equal(m.titulo, "Lluvia fuerte en tu zona");
  assert.match(m.cuerpo, /en Las Garzas\. Dato del IDEAM de ayer\./);
  assert.match(m.cuerpo, /123/);
  const vivo = mensajeAviso(inc("b", "ZD-01", "vigilancia", { detalle: { retraso_horas: 1, tiempo_real: true } }));
  assert.match(vivo.titulo, /cerca del límite/);
  assert.doesNotMatch(vivo.cuerpo, /IDEAM de/);
  assert.match(vivo.cuerpo, /en tu zona/);
});
