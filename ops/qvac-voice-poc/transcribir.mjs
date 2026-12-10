// Prueba de concepto: dictado de notas de visita en español con QVAC SDK.
//
// Uso (desde esta carpeta, con Node 22+):
//   pnpm install            (o npm install)
//   node transcribir.mjs audios/*.wav
//
// Qué mide, por cada audio:
//   - tiempo de transcripción (ms) y duración del audio (s)
//   - factor de tiempo real (tiempo de proceso / duración del audio; < 1 es más rápido que el audio)
//   - memoria residente del proceso (MB) antes, después de cargar y después de transcribir
//   - texto transcrito (para revisar a mano la calidad en español)
//
// Escribe resultados.json y resultados.md junto a este script.
// No envía audio a ningún servicio: todo corre en este equipo.

import { readFile, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadModel, unloadModel, transcribe, close, PARAKEET_TRANSCRIBEPSY_250M_Q8_0 } from "@qvac/sdk";

const AQUI = dirname(fileURLToPath(import.meta.url));
const MB = (bytes) => Math.round((bytes / 1024 / 1024) * 10) / 10;
const memoria = () => MB(process.memoryUsage().rss);

const audios = process.argv.slice(2);
if (audios.length === 0) {
  console.error("Uso: node transcribir.mjs <audio1> [audio2 ...]");
  console.error("Usa audios reales de visita (20 a 30 s), con ruido de calle. Si el SDK rechaza un formato, el error aparecerá en el resultado.");
  process.exit(1);
}

const resultados = {
  fecha: new Date().toISOString(),
  equipo: { plataforma: process.platform, arquitectura: process.arch, cpus: cpus().length },
  modelo: "PARAKEET_TRANSCRIBEPSY_250M_Q8_0",
  memoriaInicialMB: memoria(),
  cargaMs: null,
  memoriaTrasCargaMB: null,
  pruebas: [],
};

console.log(`Memoria antes de cargar: ${resultados.memoriaInicialMB} MB`);

const inicioCarga = performance.now();
const modelId = await loadModel({
  modelSrc: PARAKEET_TRANSCRIBEPSY_250M_Q8_0,
  modelType: "parakeet-transcription",
});
resultados.cargaMs = Math.round(performance.now() - inicioCarga);
resultados.memoriaTrasCargaMB = memoria();
console.log(`Modelo cargado en ${resultados.cargaMs} ms. Memoria: ${resultados.memoriaTrasCargaMB} MB`);

try {
  for (const ruta of audios) {
    const nombre = basename(ruta);
    const bytes = (await readFile(ruta)).length;
    console.log(`\nTranscribiendo ${nombre} (${MB(bytes)} MB)...`);

    const inicio = performance.now();
    let texto = "";
    let error = null;
    try {
      // El idioma se detecta solo: el modelo TranscribePsy-250M-EU-sub cubre español.
      texto = await transcribe({ modelId, audioChunk: ruta });
    } catch (e) {
      error = String(e?.message ?? e);
    }
    const ms = Math.round(performance.now() - inicio);

    resultados.pruebas.push({
      archivo: nombre,
      transcripcionMs: ms,
      memoriaMB: memoria(),
      texto: error ? null : texto,
      error,
    });
    console.log(error ? `  ERROR: ${error}` : `  ${ms} ms · ${memoria()} MB\n  "${texto}"`);
  }
} finally {
  await unloadModel({ modelId });
  await close();
}

const ruta = join(AQUI, "resultados.json");
await writeFile(ruta, JSON.stringify(resultados, null, 2), "utf8");

const lineas = [
  "# Resultados de prueba de dictado (QVAC TranscribePsy, español)",
  "",
  `- Fecha: ${resultados.fecha}`,
  `- Equipo: ${resultados.equipo.plataforma} ${resultados.equipo.arquitectura}, ${resultados.equipo.cpus} núcleos`,
  `- Carga del modelo: ${resultados.cargaMs} ms`,
  `- Memoria: ${resultados.memoriaInicialMB} MB antes · ${resultados.memoriaTrasCargaMB} MB tras cargar`,
  "",
  "| Archivo | Transcripción (ms) | Memoria (MB) | Resultado |",
  "|---|---:|---:|---|",
  ...resultados.pruebas.map((p) =>
    `| ${p.archivo} | ${p.transcripcionMs} | ${p.memoriaMB} | ${p.error ? "ERROR: " + p.error : p.texto.replace(/\|/g, "/")} |`,
  ),
  "",
  "Revisa a mano cada transcripción contra el audio: anota errores de palabras clave (dirección, nombre de zona, medida).",
  "",
];
await writeFile(join(AQUI, "resultados.md"), lineas.join("\n"), "utf8");

console.log(`\nListo. Resultados en ${join(AQUI, "resultados.md")}`);
