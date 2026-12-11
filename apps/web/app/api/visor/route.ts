import { NextRequest, NextResponse } from "next/server";
import { autorizar } from "@/lib/autorizar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function urlServicioLocal(): string | null {
  // QVAC_VOICE_URL canónico; QVAC_LOCAL_URL = alias docs/#109.
  const custom = (process.env.QVAC_VOICE_URL || process.env.QVAC_LOCAL_URL)?.trim();
  if (custom) return custom.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return "http://127.0.0.1:11436";
  return null;
}

/** GET /api/visor — verifica si el servicio local de QVAC está encendido. */
export async function GET(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;

  const base = urlServicioLocal();
  if (!base) {
    return NextResponse.json({ disponible: false, motivo: "deshabilitado" });
  }
  try {
    const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return NextResponse.json({ disponible: false, motivo: `http_${r.status}` });
    const data = (await r.json()) as { visionReady?: boolean; visionModel?: string };
    return NextResponse.json({
      disponible: true,
      cargado: Boolean(data.visionReady),
      modelo: data.visionModel ?? "VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M",
    });
  } catch {
    return NextResponse.json({ disponible: false, motivo: "servicio_apagado" });
  }
}

/** POST /api/visor — reenvía una foto de evidencia al servicio local de QVAC VisionPsy Nano. */
export async function POST(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;

  const base = urlServicioLocal();
  if (!base) {
    return NextResponse.json(
      { ok: false, disponible: false, error: "El visor local con QVAC no está configurado en este entorno." },
      { status: 503 },
    );
  }

  let imgBytes: ArrayBuffer;
  let contentType = "image/jpeg";
  let amenaza = "";
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const archivo = form.get("imagen");
      if (!(archivo instanceof Blob) || archivo.size === 0) {
        return NextResponse.json({ ok: false, error: "Falta la imagen a analizar." }, { status: 400 });
      }
      imgBytes = await archivo.arrayBuffer();
      contentType = archivo.type || contentType;
      const a = form.get("amenaza");
      if (typeof a === "string") amenaza = a.slice(0, 60);
    } else {
      imgBytes = await req.arrayBuffer();
      if (ct) contentType = ct;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "No se pudo leer la imagen enviada." }, { status: 400 });
  }

  if (imgBytes.byteLength === 0) {
    return NextResponse.json({ ok: false, error: "La imagen está vacía." }, { status: 400 });
  }

  try {
    const r = await fetch(`${base}/analizar-foto`, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        ...(amenaza ? { "X-Amenaza": amenaza } : {}),
      },
      body: imgBytes,
      signal: AbortSignal.timeout(90_000),
    });
    const data = (await r.json().catch(() => ({}))) as {
      ok?: boolean;
      analisis?: string;
      latency_ms?: number;
      error?: string;
      model?: string;
    };
    if (!r.ok || !data.ok) {
      return NextResponse.json(
        {
          ok: false,
          disponible: r.status !== 503,
          error: data.error ?? `Error del visor local QVAC (${r.status}).`,
        },
        { status: r.status === 503 ? 503 : 502 },
      );
    }
    return NextResponse.json({
      ok: true,
      analisis: data.analisis ?? "",
      latency_ms: data.latency_ms ?? null,
      model: data.model ?? "VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M",
      source: "qvac-sdk-local",
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        disponible: false,
        error: "Servicio local de QVAC apagado. Inicia `npm run serve` en ops/qvac-voice-poc.",
      },
      { status: 503 },
    );
  }
}
