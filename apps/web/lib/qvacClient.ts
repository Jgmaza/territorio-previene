/**
 * Cliente server-side de QVAC (Fabric, API compatible con OpenAI). Solo se usa desde rutas del servidor:
 * el token nunca llega al navegador ni a los logs. Sin nubes de inferencia externas.
 *
 * Modos (QVAC_MODE): `fabric` (default, servidor del evento o Fabric propio) | `off` (solo respaldo local).
 * Si QVAC_API_URL apunta a localhost, el token es opcional (Fabric corriendo en la propia máquina).
 */
export interface QvacConfig {
  mode: string;
  url: string;
  token: string;
  model?: string;
  timeoutMs: number;
  maxTokens: number;
}

export type FabricResultado =
  | { ok: true; message: string; model: string; latencyMs: number; truncada: boolean }
  | { ok: false; reason: string };

export function leerConfig(env: NodeJS.ProcessEnv = process.env): QvacConfig {
  return {
    mode: (env.QVAC_MODE || "fabric").toLowerCase(),
    url: env.QVAC_API_URL || "https://64.226.114.64/v1/chat/completions",
    token: env.QVAC_API_TOKEN || "",
    model: env.QVAC_MODEL || undefined,
    timeoutMs: Number(env.QVAC_TIMEOUT_MS) || 30000,
    // El modelo escribe su razonamiento antes de la respuesta y ambos cuentan: con 700 la respuesta salía cortada.
    maxTokens: Number(env.QVAC_MAX_TOKENS) || 2000,
  };
}

const esLocal = (url: string) => {
  try {
    const h = new URL(url).hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  } catch {
    return false;
  }
};

/** Qwen3 puede devolver su razonamiento entre <think>…</think>; no se le muestra a nadie. */
export function limpiarRespuesta(s: string): string {
  return s.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*<\/think>/i, "").trim();
}

async function intento(cfg: QvacConfig, system: string, user: string): Promise<FabricResultado> {
  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      signal: ctl.signal,
      headers: {
        "Content-Type": "application/json",
        ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
      },
      body: JSON.stringify({
        ...(cfg.model ? { model: cfg.model } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.3,
        max_tokens: cfg.maxTokens,
      }),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    const data = await res.json();
    // Solo `content`: `reasoning_content` es el razonamiento interno del modelo, no una respuesta.
    const message = limpiarRespuesta(String(data?.choices?.[0]?.message?.content ?? ""));
    if (!message) return { ok: false, reason: data?.choices?.[0]?.finish_reason === "length" ? "sin_tokens" : "respuesta_vacia" };
    return {
      ok: true, message, model: String(data?.model ?? cfg.model ?? "qvac-fabric"), latencyMs: Date.now() - t0,
      truncada: data?.choices?.[0]?.finish_reason === "length",
    };
  } catch (e) {
    if (ctl.signal.aborted) return { ok: false, reason: "timeout" };
    const code = String((e as { cause?: { code?: string } })?.cause?.code ?? "");
    return { ok: false, reason: /CERT|TLS|SSL/i.test(code) ? "tls" : "red" };
  } finally {
    clearTimeout(timer);
  }
}

const REINTENTABLE = /^(red|timeout|http_(429|5\d\d))$/;

export async function preguntarFabric(system: string, user: string, cfg = leerConfig()): Promise<FabricResultado> {
  if (cfg.mode === "off") return { ok: false, reason: "desactivado" };
  if (!cfg.token && !esLocal(cfg.url)) return { ok: false, reason: "sin_token" };
  let r = await intento(cfg, system, user);
  if (!r.ok && REINTENTABLE.test(r.reason)) {
    await new Promise((ok) => setTimeout(ok, 800));
    r = await intento(cfg, system, user);
  }
  return r;
}
