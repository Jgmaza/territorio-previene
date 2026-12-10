// Ejecutar: node --test apps/web/tests/acceso.test.mjs   (Node >= 22)
import { test } from "node:test";
import assert from "node:assert/strict";
import { codigoValido, crearLimitador, crearToken, leerAcceso, leerToken, puedeActuar, resolverRolPorCodigo, rolDeSesion } from "../lib/acceso.ts";

const SEC = "secreto-de-prueba-largo-123";
const env = { ACCESO_CODIGO_MONITOREO: "mon-1", ACCESO_CODIGO_CAMPO: "campo-1", SESION_SECRETO: SEC, NODE_ENV: "production" };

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

test("códigos: correcto, incorrecto, vacío y rol sin código", () => {
  const cfg = leerAcceso(env);
  assert.equal(codigoValido(cfg, "monitoreo", "mon-1"), true);
  assert.equal(codigoValido(cfg, "monitoreo", "campo-1"), false, "el código de campo no abre monitoreo");
  assert.equal(codigoValido(cfg, "campo", ""), false);
  assert.equal(codigoValido(cfg, "campo", 123), false);
  assert.equal(codigoValido(leerAcceso({ ...env, ACCESO_CODIGO_CAMPO: undefined }), "campo", "campo-1"), false);
});

test("login unificado (#112): el código resuelve el rol sin pedir cuál es", () => {
  const cfg = leerAcceso(env);
  assert.equal(resolverRolPorCodigo(cfg, "mon-1"), "monitoreo");
  assert.equal(resolverRolPorCodigo(cfg, "campo-1"), "campo");
  assert.equal(resolverRolPorCodigo(cfg, "otro"), null);
  assert.equal(resolverRolPorCodigo(cfg, ""), null);
  // Si el mismo string estuviera en ambos, gana monitoreo
  const mismo = leerAcceso({ ...env, ACCESO_CODIGO_MONITOREO: "x", ACCESO_CODIGO_CAMPO: "x" });
  assert.equal(resolverRolPorCodigo(mismo, "x"), "monitoreo");
});

test("modo abierto solo en desarrollo y sin códigos; en producción se niega", () => {
  const dev = leerAcceso({ NODE_ENV: "development" });
  assert.equal(dev.abierto, true);
  assert.equal(rolDeSesion(undefined, dev), "monitoreo");
  const prod = leerAcceso({ NODE_ENV: "production" });
  assert.equal(prod.abierto, false);
  assert.equal(rolDeSesion(undefined, prod), null);
  assert.equal(leerAcceso({ ...env, NODE_ENV: "development" }).abierto, false, "con códigos configurados nunca queda abierto");
});

test("sesión: sin cookie no hay rol; con cookie válida sí; secreto corto no sirve", () => {
  const cfg = leerAcceso(env);
  assert.equal(rolDeSesion(undefined, cfg), null);
  assert.equal(rolDeSesion(crearToken("monitoreo", SEC), cfg), "monitoreo");
  assert.equal(leerAcceso({ ...env, SESION_SECRETO: "corto" }).secreto, null);
});

test("limitador: bloquea tras N fallos, libera con la ventana y con éxito", () => {
  const l = crearLimitador(3, 1000);
  for (let i = 0; i < 3; i++) l.falla("ip", 0);
  assert.equal(l.bloqueado("ip", 500), true);
  assert.equal(l.bloqueado("otra", 500), false);
  assert.equal(l.bloqueado("ip", 1500), false, "la ventana vence");
  l.falla("x", 0); l.falla("x", 0); l.falla("x", 0);
  l.ok("x");
  assert.equal(l.bloqueado("x", 1), false);
});
