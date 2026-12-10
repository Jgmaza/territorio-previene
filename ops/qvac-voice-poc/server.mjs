// Servicio local de QVAC SDK para Campo (voz con TranscribePsy + visor con VisionPsy Nano).
// Mantiene TranscribePsy cargado en memoria (~3 s por nota) y carga VisionPsy bajo demanda.
//
// Uso:
//   npm run serve
//   (escucha en http://127.0.0.1:11436)

import { createServer } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  close,
  completion,
  loadModel,
  MMPROJ_VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q8_0,
  PARAKEET_TRANSCRIBEPSY_250M_Q8_0,
  transcribe,
  unloadModel,
  VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M,
} from "@qvac/sdk";

const HOST = "127.0.0.1";
const PORT = Number(process.env.QVAC_VOICE_PORT ?? 11436);
const MAX_BYTES = 15 * 1024 * 1024;

let voiceModelId = null;
let voiceLoading = true;
let voiceError = null;

let visionModelId = null;
let visionLoadingPromise = null;

function extAudioDesdeMime(mime = "") {
  const m = mime.toLowerCase();
  if (m.includes("ogg")) return ".ogg";
  if (m.includes("wav")) return ".wav";
  if (m.includes("mp4") || m.includes("m4a")) return ".m4a";
  if (m.includes("mpeg") || m.includes("mp3")) return ".mp3";
  return ".webm";
}

function extImagenDesdeMime(mime = "") {
  const m = mime.toLowerCase();
  if (m.includes("png")) return ".png";
  if (m.includes("webp")) return ".webp";
  return ".jpg";
}

function responderJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function leerCuerpo(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BYTES) {
      throw Object.assign(new Error("Archivo demasiado grande (máx 15 MB)"), { status: 413 });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function asegurarModeloVision() {
  if (visionModelId) return visionModelId;
  if (!visionLoadingPromise) {
    console.log("Cargando VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M bajo demanda...");
    visionLoadingPromise = loadModel({
      modelType: "llm",
      modelSrc: VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M,
      modelConfig: {
        projectionModelSrc: MMPROJ_VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q8_0,
        image_no_upscale: "on",
      },
    })
      .then((id) => {
        visionModelId = id;
        console.log("Modelo VisionPsy Nano listo.");
        return id;
      })
      .catch((err) => {
        visionLoadingPromise = null;
        throw err;
      });
  }
  return visionLoadingPromise;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return responderJson(res, 200, {
      ok: Boolean(voiceModelId),
      ready: Boolean(voiceModelId),
      cargando: voiceLoading,
      error: voiceError,
      model: "PARAKEET_TRANSCRIBEPSY_250M_Q8_0",
      visionReady: Boolean(visionModelId),
      visionModel: "VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M",
    });
  }

  if (req.method === "POST" && url.pathname === "/transcribir") {
    if (!voiceModelId) {
      return responderJson(res, 503, {
        ok: false,
        error: voiceLoading
          ? "El modelo QVAC Voz todavía está cargando. Intenta en unos segundos."
          : `Modelo de voz no disponible: ${voiceError ?? "sin cargar"}`,
      });
    }

    let dir = null;
    try {
      const buf = await leerCuerpo(req);
      if (buf.length === 0) {
        return responderJson(res, 400, { ok: false, error: "Audio vacío" });
      }
      const ext = extAudioDesdeMime(String(req.headers["content-type"] ?? ""));
      dir = await mkdtemp(join(tmpdir(), "qvac-voice-"));
      const audioPath = join(dir, `nota${ext}`);
      await writeFile(audioPath, buf);

      const t0 = performance.now();
      const text = await transcribe({ modelId: voiceModelId, audioChunk: audioPath });
      const latency_ms = Math.round(performance.now() - t0);

      return responderJson(res, 200, {
        ok: true,
        text: String(text ?? "").trim(),
        latency_ms,
        model: "PARAKEET_TRANSCRIBEPSY_250M_Q8_0",
      });
    } catch (err) {
      const status = typeof err?.status === "number" ? err.status : 500;
      return responderJson(res, status, {
        ok: false,
        error: String(err?.message ?? err),
      });
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }

  if (req.method === "POST" && url.pathname === "/analizar-foto") {
    let dir = null;
    try {
      const buf = await leerCuerpo(req);
      if (buf.length === 0) {
        return responderJson(res, 400, { ok: false, error: "Imagen vacía" });
      }
      const idVision = await asegurarModeloVision();
      const ext = extImagenDesdeMime(String(req.headers["content-type"] ?? ""));
      const amenaza = String(req.headers["x-amenaza"] ?? "riesgo estructural").slice(0, 60);
      dir = await mkdtemp(join(tmpdir(), "qvac-vision-"));
      const imgPath = join(dir, `evidencia${ext}`);
      await writeFile(imgPath, buf);

      const t0 = performance.now();
      const run = completion({
        modelId: idVision,
        stream: false,
        history: [
          {
            role: "user",
            content: [
              { type: "image", path: imgPath },
              {
                type: "text",
                text: `Eres asistente de inspección en campo (${amenaza}). Describe en español en máximo 3 frases concretas qué daño estructural o de entorno se ve en la foto (grietas, humedad, socavación, techo, drenaje). No inventes datos ni nombres.`,
              },
            ],
          },
        ],
      });
      const result = await run.final;
      const analisis = String(result?.content ?? result?.text ?? "").trim();
      const latency_ms = Math.round(performance.now() - t0);

      return responderJson(res, 200, {
        ok: true,
        analisis,
        latency_ms,
        model: "VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M",
      });
    } catch (err) {
      const status = typeof err?.status === "number" ? err.status : 500;
      return responderJson(res, status, {
        ok: false,
        error: String(err?.message ?? err),
      });
    } finally {
      if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }

  return responderJson(res, 404, { ok: false, error: "Ruta no encontrada" });
});

server.listen(PORT, HOST, () => {
  console.log(`Servicio QVAC Local (Voz + Visión) escuchando en http://${HOST}:${PORT}`);
  console.log("Cargando PARAKEET_TRANSCRIBEPSY_250M_Q8_0 en memoria...");
});

loadModel({
  modelSrc: PARAKEET_TRANSCRIBEPSY_250M_Q8_0,
  modelType: "parakeet-transcription",
})
  .then((id) => {
    voiceModelId = id;
    voiceLoading = false;
    console.log("Modelo TranscribePsy listo para transcribir.");
  })
  .catch((err) => {
    voiceLoading = false;
    voiceError = String(err?.message ?? err);
    console.error("Error cargando TranscribePsy:", voiceError);
  });

async function apagar() {
  server.close();
  if (voiceModelId) await unloadModel({ modelId: voiceModelId }).catch(() => {});
  if (visionModelId) await unloadModel({ modelId: visionModelId }).catch(() => {});
  await close().catch(() => {});
  process.exit(0);
}

process.on("SIGINT", apagar);
process.on("SIGTERM", apagar);
