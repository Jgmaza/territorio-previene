import test from "node:test";
import assert from "node:assert/strict";
import {
  claveGoogleMaps,
  urlCrearSesionTiles,
  urlTeselaGoogle,
  urlScriptMapsJs,
  crearSesionTiles,
  CUERPO_SESION_TILES,
} from "../lib/googleMaps.ts";

test("claveGoogleMaps lee NEXT_PUBLIC_GOOGLE_MAPS_API_KEY", () => {
  assert.equal(claveGoogleMaps({}), "");
  assert.equal(claveGoogleMaps({ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "  AIzaX  " }), "AIzaX");
});

test("URLs de sesión y tesela llevan la key", () => {
  const u = urlCrearSesionTiles("k&1");
  assert.match(u, /createSession/);
  assert.match(u, /key=k%261/);
  const t = urlTeselaGoogle("abc", "ses-1");
  assert.match(t, /2dtiles\/\{z\}\/\{x\}\/\{y\}/);
  assert.match(t, /session=ses-1/);
  assert.match(t, /key=abc/);
  assert.equal(CUERPO_SESION_TILES.mapType, "roadmap");
  assert.equal(CUERPO_SESION_TILES.region, "CO");
  assert.match(urlScriptMapsJs("k"), /maps\/api\/js\?key=k/);
});

test("crearSesionTiles: ok y fallo", async () => {
  const ok = await crearSesionTiles("k", async () =>
    new Response(JSON.stringify({ session: "s1", expiry: "2099" }), { status: 200 }),
  );
  assert.deepEqual(ok, { session: "s1", expiry: "2099" });

  const bad = await crearSesionTiles("k", async () => new Response("no", { status: 403 }));
  assert.equal(bad, null);

  const vacia = await crearSesionTiles("", async () => {
    throw new Error("no debe llamarse");
  });
  assert.equal(vacia, null);
});
