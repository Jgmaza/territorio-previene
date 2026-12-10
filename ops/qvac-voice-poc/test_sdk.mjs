import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as sdk from "@qvac/sdk";

const AQUI = dirname(fileURLToPath(import.meta.url));

test("01. @qvac/sdk exporta la API principal (loadModel, transcribe, completion, translate, unloadModel, close)", () => {
  for (const fn of ["loadModel", "transcribe", "completion", "translate", "unloadModel", "close"]) {
    assert.equal(typeof sdk[fn], "function", `Falta exportar ${fn}`);
  }
});

test("02. TranscribePsy español (PARAKEET_TRANSCRIBEPSY_250M_Q8_0) tiene metadatos válidos", () => {
  const m = sdk.PARAKEET_TRANSCRIBEPSY_250M_Q8_0;
  assert.ok(m, "Constante PARAKEET_TRANSCRIBEPSY_250M_Q8_0 no encontrada");
  assert.equal(m.engine, "parakeet-transcription");
  assert.equal(m.addon, "parakeet");
  assert.ok(m.expectedSize > 250_000_000 && m.expectedSize < 400_000_000, `Tamaño inesperado: ${m.expectedSize}`);
  assert.match(m.sha256Checksum, /^[a-f0-9]{64}$/);
});

test("03. VisionPsy Nano Flash + mmproj tienen metadatos válidos", () => {
  const llm = sdk.VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M;
  const proj = sdk.MMPROJ_VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q8_0;
  assert.ok(llm && proj, "Faltan constantes de VisionPsy Nano Flash");
  assert.equal(llm.engine, "llamacpp-completion");
  assert.equal(proj.engine, "llamacpp-completion");
  assert.match(llm.sha256Checksum, /^[a-f0-9]{64}$/);
  assert.match(proj.sha256Checksum, /^[a-f0-9]{64}$/);
});

test("04. Bergamot ES↔EN existe para traducción offline", () => {
  assert.ok(sdk.BERGAMOT_EN_ES, "Falta BERGAMOT_EN_ES");
  assert.ok(sdk.BERGAMOT_ES_EN, "Falta BERGAMOT_ES_EN");
});

test("05. El worker nativo del SDK arranca, consulta el registro y cierra limpio", async () => {
  const m = sdk.PARAKEET_TRANSCRIBEPSY_250M_Q8_0;
  try {
    const info = await sdk.modelRegistryGetModel(m.registryPath, m.registrySource);
    assert.ok(info, "El registro devolvió vacío");
  } finally {
    await sdk.close();
  }
});

test("06. transcribir.mjs valida argumentos y exige al menos un audio", () => {
  let fallo = false;
  let stderr = "";
  try {
    execFileSync(process.execPath, [join(AQUI, "transcribir.mjs")], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    fallo = true;
    stderr = String(err.stderr ?? "");
  }
  assert.equal(fallo, true, "Debe salir con código de error si no recibe audios");
  assert.match(stderr, /Uso: node transcribir\.mjs/);
});
