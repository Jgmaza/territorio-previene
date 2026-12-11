import { NextRequest, NextResponse } from "next/server";
import { autorizar } from "@/lib/autorizar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function urlServicioVoz(): string | null {
  // QVAC_VOICE_URL es el nombre canónico; QVAC_LOCAL_URL quedó en docs/#109 y .env viejos.
  const custom = (process.env.QVAC_VOICE_URL || process.env.QVAC_LOCAL_URL)?.trim();
  if (custom) return custom.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return "http://127.0.0.1:11436";
  return null;
}

/** GET /api/dictado — verifica si el servicio local de QVAC Voz está encendido y listo. */
export async function GET(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;

  const base = urlServicioVoz();
  if (!base) {
    return NextResponse.json({ disponible: false, motivo: "deshabilitado" });
  }
  try {
    const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return NextResponse.json({ disponible: false, motivo: `http_${r.status}` });
    const data = (await r.json()) as { ready?: boolean; cargando?: boolean; model?: string };
    return NextResponse.json({
      disponible: Boolean(data.ready),
      cargando: Boolean(data.cargando),
      modelo: data.model ?? "PARAKEET_TRANSCRIBEPSY_250M_Q8_0",
    });
  } catch {
    return NextResponse.json({ disponible: false, motivo: "servicio_apagado" });
  }
}

/** POST /api/dictado — reenvía el audio grabado al servicio local de QVAC TranscribePsy. */
export async function POST(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;

  const base = urlServicioVoz();
  if (!base) {
    return NextResponse.json(
      { ok: false, disponible: false, error: "El dictado local con QVAC no está configurado en este entorno." },
      { status: 503 },
    );
  }

  let audioBytes: ArrayBuffer;
  let contentType = "audio/webm";
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const archivo = form.get("audio");
      if (!(archivo instanceof Blob) || archivo.size === 0) {
        return NextResponse.json({ ok: false, error: "Falta el archivo de audio." }, { status: 400 });
      }
      audioBytes = await archivo.arrayBuffer();
      contentType = archivo.type || contentType;
    } else {
      audioBytes = await req.arrayBuffer();
      if (ct) contentType = ct;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "No se pudo leer el audio enviado." }, { status: 400 });
  }

  if (audioBytes.byteLength === 0) {
    return NextResponse.json({ ok: false, error: "El audio grabado está vacío." }, { status: 400 });
  }

  try {
    const r = await fetch(`${base}/transcribir`, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: audioBytes,
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await r.json().catch(() => ({}))) as {
      ok?: boolean;
      text?: string;
      latency_ms?: number;
      error?: string;
      model?: string;
    };
    if (!r.ok || !data.ok) {
      return NextResponse.json(
        {
          ok: false,
          disponible: r.status !== 503,
          error: data.error ?? `Error del servicio QVAC Voz (${r.status}).`,
        },
        { status: r.status === 503 ? 503 : 502 },
      );
    }
    return NextResponse.json({
      ok: true,
      text: data.text ?? "",
      latency_ms: data.latency_ms ?? null,
      model: data.model ?? "PARAKEET_TRANSCRIBEPSY_250M_Q8_0",
      source: "qvac-sdk-local",
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        disponible: false,
        error: "Servicio local de QVAC Voz apagado. Inicia `npm run serve` en ops/qvac-voice-poc.",
      },
      { status: 503 },
    );
  }
}
