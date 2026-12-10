// Ejecutar: node --test apps/web/tests/acceso.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  crearLimitador,
  crearToken,
  hashPassword,
  leerAcceso,
  leerToken,
  normalizarUsuario,
  parseCredencialLogin,
  puedeActuar,
  resolverRolDemoLocal,
  rolDeSesion,
  rolInstitucional,
  verifyPassword,
} from "../lib/acceso.ts";

const SEC = "secreto-de-prueba-largo-123";
const envBd = {
  SUPABASE_URL: "https://x.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "k",
  SESION_SECRETO: SEC,
  NODE_ENV: "production",
};

test("token: ida y vuelta, firma alterada, secreto ajeno y vencimiento", () => {
  const t = crearToken("campo", SEC, 1_000_000, 60);
  assert.equal(leerToken(t, SEC, 1_000_000 + 30_000), "campo");
  assert.equal(leerToken(t, SEC, 1_000_000 + 61_000), null, "vencido");
  assert.equal(leerToken(t, "otro-secreto-largo-1234", 1_000_000), null);
  const [p, f] = t.split(".");
  const subido = Buffer.from(JSON.stringify({ r: "monitoreo", e: 9e9 })).toString("base64url");
  assert.equal(leerToken(`${subido}.${f}`, SEC, 1_000_000), null, "no se puede subir de campo a monitoreo");
  assert.equal(leerToken(`${p}.${f}x`, SEC, 1_000_000), null);
  for (const raro of [undefined, "", "a", "a.b.c", "x.y"]) assert.equal(leerToken(raro, SEC), null);
  assert.equal(leerToken(t, null), null);
});

test("matriz de permisos: familias público, campo ve campo, prevención solo monitoreo", () => {
  assert.equal(puedeActuar(null, "familias"), true);
  assert.equal(puedeActuar(null, "campo"), false);
  assert.equal(puedeActuar(null, "prevencion"), false);
  assert.equal(puedeActuar("campo", "campo"), true);
  assert.equal(puedeActuar("campo", "prevencion"), false);
  assert.equal(puedeActuar("monitoreo", "prevencion"), true);
  assert.equal(puedeActuar("monitoreo", "campo"), true);
});

// Contraseñas de prueba generadas en cada ejecución (nunca literales en el repo).
const PW_ADMIN = randomBytes(16).toString("base64url");
const PW_CAMPO = randomBytes(16).toString("base64url");

test("password scrypt: hash y verify", () => {
  const h = hashPassword(PW_ADMIN);
  assert.ok(h.startsWith("scrypt$"));
  assert.equal(verifyPassword(PW_ADMIN, h), true);
  assert.equal(verifyPassword("otro", h), false);
  assert.equal(verifyPassword(PW_ADMIN, "basura"), false);
});

test("credencial login en cedula_hash", () => {
  const h = hashPassword(PW_CAMPO);
  const packed = `login:campo:${h}`;
  const cred = parseCredencialLogin(packed);
  assert.deepEqual(cred, { login: "campo", passwordHash: h });
  assert.equal(verifyPassword(PW_CAMPO, cred.passwordHash), true);
  assert.equal(parseCredencialLogin("af2bc97c"), null);
  assert.equal(parseCredencialLogin("login:x:plain"), null);
});

test("usuarios demo: admin→monitoreo, campo→campo", () => {
  assert.equal(resolverRolDemoLocal("admin", "admin"), "monitoreo");
  assert.equal(resolverRolDemoLocal("campo", "campo"), "campo");
  assert.equal(resolverRolDemoLocal("admin", "x"), null);
  assert.equal(normalizarUsuario("  Admin "), "admin");
  assert.equal(rolInstitucional("monitoreo"), "monitoreo");
  assert.equal(rolInstitucional("ciudadania"), null);
});

test("modo abierto solo en desarrollo y sin BD; con BD nunca abierto", () => {
  const dev = leerAcceso({ NODE_ENV: "development" });
  assert.equal(dev.abierto, true);
  assert.equal(rolDeSesion(undefined, dev), "monitoreo");
  const prod = leerAcceso({ NODE_ENV: "production" });
  assert.equal(prod.abierto, false);
  assert.equal(rolDeSesion(undefined, prod), null);
  assert.equal(leerAcceso({ ...envBd, NODE_ENV: "development" }).abierto, false, "con BD nunca queda abierto");
});

test("sesión: sin cookie no hay rol; con cookie válida sí; secreto corto no sirve", () => {
  const cfg = leerAcceso(envBd);
  assert.equal(rolDeSesion(undefined, cfg), null);
  assert.equal(rolDeSesion(crearToken("monitoreo", SEC), cfg), "monitoreo");
  assert.equal(leerAcceso({ ...envBd, SESION_SECRETO: "corto" }).secreto, null);
});

test("limitador: bloquea tras N fallos, libera con la ventana y con éxito", () => {
  const l = crearLimitador(3, 1000);
  for (let i = 0; i < 3; i++) l.falla("ip", 0);
  assert.equal(l.bloqueado("ip", 500), true);
  assert.equal(l.bloqueado("otra", 500), false);
  assert.equal(l.bloqueado("ip", 1500), false, "la ventana vence");
  l.falla("x", 0);
  l.falla("x", 0);
  l.falla("x", 0);
  l.ok("x");
  assert.equal(l.bloqueado("x", 1), false);
});
