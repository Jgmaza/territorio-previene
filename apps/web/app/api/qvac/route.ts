import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

type Actor = "prevencion" | "campo" | "familias";

function fallbackMessage(actor: Actor, context: Record<string, unknown>): string {
  const plan = (context.plan || {}) as Record<string, unknown>;
  const inm = (context.inmueble || {}) as Record<string, unknown>;
  const zona = String(context.id_zona || plan.id_zona || "zona");
  const medida = String(plan.medida || "comunicar");
  const criticos = Number(plan.n_criticos || 0);
  const hogares = Number(plan.n_hogares || 0);

  if (actor === "prevencion") {
    return [
      `Zona ${zona}: priorizar medida «${medida}» (orden del plan).`,
      `Hay ${criticos} inmuebles críticos y ${hogares} hogares expuestos.`,
      "Prevenir ahora reduce el costo de reubicación/asistencia post-desastre.",
      "Siguiente paso: validar umbral de lluvia IDEAM y visitas en críticos.",
      "(Respuesta local de respaldo — QVAC Fabric no respondió o no hay token.)",
    ].join("\n");
  }
  if (actor === "campo") {
    return [
      `Visita ${inm.id_inmueble || "priorizada"} en ${zona}.`,
      `Verificar: amenaza ${inm.tipo_amenaza || plan.tipo_amenaza || "local"}, factores ${inm.factores_top || "del score"}.`,
      `Actuar alineado a «${medida}»: documentar estado estructural, drenaje/muro/vegetación según tipo.`,
      "Reportar vulnerables (menores, mayores, discapacidad) y foto de evidencia.",
      "(Respuesta local de respaldo.)",
    ].join("\n");
  }
  return [
    `Alerta para familias en ${zona}: riesgo asociado a ${plan.tipo_amenaza || "la amenaza local"}.`,
    "Prepárense: kit básico, puntos altos, documentos a mano.",
    "Canales oficiales sugeridos:",
    "• Emergencias 123 / NUSE",
    "• Defensa Civil / Bomberos según el tipo de evento",
    "• Canales digitales verificados de la Alcaldía / gestión del riesgo",
    "No usen números no oficiales. Si hay evacuación, sigan indicaciones del funcionario de zona.",
    "(Respuesta local de respaldo.)",
  ].join("\n");
}

async function loadPrompt(actor: Actor): Promise<string> {
  const file =
    actor === "prevencion"
      ? "chat_mapa.md"
      : actor === "campo"
        ? "campo_intervencion.md"
        : "familia_canales.md";
  try {
    const p = path.join(process.cwd(), "..", "..", "prompts", file);
    return await readFile(p, "utf8");
  } catch {
    return `Eres asistente QVAC para el actor ${actor}. Responde en español, concreto.`;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const actor = (body.actor || "prevencion") as Actor;
    const context = (body.context || {}) as Record<string, unknown>;

    const system = await loadPrompt(actor);
    const userContent = JSON.stringify(
      {
        instruccion:
          actor === "prevencion"
            ? "Qué prevenir y por qué, amarrado al plan"
            : actor === "campo"
              ? "Qué actuar en la visita"
              : "Alertar y recomendar canales oficiales",
        context,
      },
      null,
      2,
    );

    const mode = process.env.QVAC_MODE || "fabric";
    const url =
      process.env.QVAC_API_URL ||
      "https://64.226.114.64/v1/chat/completions";
    const token = process.env.QVAC_API_TOKEN;

    if (mode === "fabric" && token) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messages: [
              { role: "system", content: system.slice(0, 6000) },
              { role: "user", content: userContent.slice(0, 8000) },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const message =
            data?.choices?.[0]?.message?.content ||
            data?.choices?.[0]?.message?.reasoning_content ||
            "";
          if (message) {
            return NextResponse.json({
              message,
              source: "qvac-fabric",
              actor,
            });
          }
        }
      } catch {
        // fall through to local fallback
      }
    }

    return NextResponse.json({
      message: fallbackMessage(actor, context),
      source: "fallback-local",
      actor,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Error QVAC" },
      { status: 500 },
    );
  }
}
