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

/** Herramienta en formato OpenAI `tools` (el servidor de Fabric del evento la soporta, ver docs/QVAC_SDK_PLAN.md). */
export interface Herramienta {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

/** Ejecuta una tool en el servidor. Debe devolver algo serializable; un error se devuelve como `{ error }` al modelo. */
export type EjecutorTool = (nombre: string, args: unknown) => unknown;

export interface OpcionesTools {
  defs: Herramienta[];
  ejecutar: EjecutorTool;
  /** Rondas máximas de tool calls antes de forzar la respuesta final (default 3). */
  maxRondas?: number;
}

export type FabricResultado =
  | { ok: true; message: string; model: string; latencyMs: number; truncada: boolean; herramientas: string[] }
  | { ok: false; reason: string };

const MAX_RESULTADO_TOOL = 8000; // caracteres que le volvemos a pasar al modelo por tool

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

type Llamada = { ok: true; data: any } | { ok: false; reason: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function llamar(cfg: QvacConfig, cuerpo: Record<string, unknown>, timeoutMs: number): Promise<Llamada> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      signal: ctl.signal,
      headers: {
        "Content-Type": "application/json",
        ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
      },
      body: JSON.stringify({ ...(cfg.model ? { model: cfg.model } : {}), temperature: 0.3, max_tokens: cfg.maxTokens, ...cuerpo }),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    return { ok: true, data: await res.json() };
  } catch (e) {
    if (ctl.signal.aborted) return { ok: false, reason: "timeout" };
    const code = String((e as { cause?: { code?: string } })?.cause?.code ?? "");
    return { ok: false, reason: /CERT|TLS|SSL/i.test(code) ? "tls" : "red" };
  } finally {
    clearTimeout(timer);
  }
}

const REINTENTABLE = /^(red|timeout|http_(429|5\d\d))$/;

async function conReintento(cfg: QvacConfig, cuerpo: Record<string, unknown>, timeoutMs: number): Promise<Llamada> {
  let r = await llamar(cfg, cuerpo, timeoutMs);
  if (!r.ok && REINTENTABLE.test(r.reason)) {
    await new Promise((ok) => setTimeout(ok, 800));
    r = await llamar(cfg, cuerpo, timeoutMs);
  }
  return r;
}

type Mensaje = Record<string, unknown>;

function resultadoTool(ejecutar: EjecutorTool, nombre: string, argsJson: unknown): string {
  let args: unknown;
  try {
    args = typeof argsJson === "string" && argsJson ? JSON.parse(argsJson) : (argsJson ?? {});
  } catch {
    return JSON.stringify({ error: "argumentos no son JSON válido" });
  }
  try {
    return JSON.stringify(ejecutar(nombre, args)).slice(0, MAX_RESULTADO_TOOL);
  } catch {
    return JSON.stringify({ error: "la herramienta falló" });
  }
}

/**
 * Pregunta a Fabric. Con `tools`, el modelo puede pedir datos en varias rondas (tool calling de OpenAI):
 * el servidor ejecuta cada tool con sus propios filtros por rol y le devuelve el resultado. Si el servidor
 * rechaza `tools` (HTTP 400) se repite la pregunta sin ellas: el contexto inyectado ya alcanza para responder.
 */
export async function preguntarFabric(
  system: string, user: string, cfg = leerConfig(), tools?: OpcionesTools,
): Promise<FabricResultado> {
  if (cfg.mode === "off") return { ok: false, reason: "desactivado" };
  if (!cfg.token && !esLocal(cfg.url)) return { ok: false, reason: "sin_token" };

  const t0 = Date.now();
  const presupuesto = cfg.timeoutMs * 2; // varias rondas no pueden colgar la UI
  const maxRondas = tools?.maxRondas ?? 3;
  const mensajes: Mensaje[] = [{ role: "system", content: system }, { role: "user", content: user }];
  const usadas: string[] = [];
  let conTools = !!tools?.defs.length;

  for (let ronda = 0; ; ronda++) {
    const restante = presupuesto - (Date.now() - t0);
    if (restante <= 0) return { ok: false, reason: "timeout" };
    const ofrecer = conTools && ronda < maxRondas;
    const r = await conReintento(
      cfg,
      { messages: mensajes, ...(ofrecer ? { tools: tools!.defs, tool_choice: "auto" } : {}) },
      Math.min(cfg.timeoutMs, restante),
    );
    if (!r.ok) {
      if (r.reason === "http_400" && ofrecer && ronda === 0) { conTools = false; continue; }
      return { ok: false, reason: r.reason };
    }
    const choice = r.data?.choices?.[0];
    const llamadas = ofrecer ? (choice?.message?.tool_calls as { id: string; function: { name: string; arguments: unknown } }[] | undefined) : undefined;
    if (llamadas?.length) {
      // Se devuelve el mensaje del asistente sin `reasoning_content`: no se reenvía el razonamiento interno.
      mensajes.push({ role: "assistant", content: choice.message.content ?? null, tool_calls: llamadas });
      for (const c of llamadas) {
        usadas.push(c.function.name);
        mensajes.push({ role: "tool", tool_call_id: c.id, content: resultadoTool(tools!.ejecutar, c.function.name, c.function.arguments) });
      }
      continue;
    }
    // Solo `content`: `reasoning_content` es el razonamiento interno del modelo, no una respuesta.
    const message = limpiarRespuesta(String(choice?.message?.content ?? ""));
    if (!message) return { ok: false, reason: choice?.finish_reason === "length" ? "sin_tokens" : "respuesta_vacia" };
    return {
      ok: true, message, model: String(r.data?.model ?? cfg.model ?? "qvac-fabric"), latencyMs: Date.now() - t0,
      truncada: choice?.finish_reason === "length", herramientas: usadas,
    };
  }
}
