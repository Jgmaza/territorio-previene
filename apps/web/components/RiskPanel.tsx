"use client";

import { useState } from "react";
import type { ActorMode, SelectionContext } from "@/lib/types";
import { formatCop, levelLabel } from "@/lib/format";

export function RiskPanel({
  mode,
  selection,
}: {
  mode: ActorMode;
  selection: SelectionContext | null;
}) {
  const [advice, setAdvice] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  const plan = selection?.plan;
  const inm = selection?.inmueble;

  async function askQvac() {
    if (!selection) return;
    setLoading(true);
    setError("");
    setAdvice("");
    try {
      const res = await fetch("/api/qvac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: mode,
          context: {
            id_zona: selection.id_zona,
            id_inmueble: selection.id_inmueble,
            plan,
            inmueble: inm,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error QVAC");
      setAdvice(data.message || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      setLoading(false);
    }
  }

  const cta =
    mode === "prevencion"
      ? "¿Qué prevenir aquí?"
      : mode === "campo"
        ? "¿Qué actuar en visita?"
        : "¿A qué canales conectarse?";

  return (
    <aside className="flex h-full flex-col gap-3 overflow-auto border-l border-stone-200 bg-white p-4 text-stone-900">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-800">
          Territorio Previene
        </p>
        <h2 className="mt-1 font-serif text-xl leading-tight text-stone-900">
          {selection
            ? selection.kind === "zona"
              ? `Zona ${selection.id_zona}`
              : `Inmueble ${selection.id_inmueble}`
            : "Selecciona en el mapa"}
        </h2>
      </div>

      {!selection && (
        <p className="text-sm text-stone-600">
          Haz clic en un polígono de amenaza o en un punto de inmueble. Verás nivel,
          medida del plan y costo de oportunidad.
        </p>
      )}

      {plan && (
        <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Popup ×3 (gestor)
          </p>
          <div>
            <span className="text-stone-500">1. Riesgo / familias</span>
            <p className="font-medium">
              Promedio {plan.puntaje_promedio} · {plan.n_criticos} críticos ·{" "}
              {plan.n_hogares} hogares · {plan.n_personas} personas
            </p>
          </div>
          <div>
            <span className="text-stone-500">2. Medida + orden</span>
            <p className="font-medium capitalize">
              #{plan.orden} · {plan.medida} · {plan.tipo_amenaza.replace("_", " ")}
            </p>
          </div>
          <div>
            <span className="text-stone-500">3. Costo oportunidad</span>
            <p className="font-medium">
              Estimado {formatCop(plan.costo_oportunidad_estimado_cop)}
            </p>
            <p className="text-xs text-stone-500">
              Mitigar {formatCop(plan.costo_mitigar_cop)} · Reubicar{" "}
              {formatCop(plan.costo_reubicar_cop)}
            </p>
          </div>
          {plan.meta_reduccion_criticos > 0 && (
            <p className="text-xs text-teal-800">
              Meta: {plan.meta_reduccion_criticos} críticos bajarían de nivel si se
              ejecuta el plan.
            </p>
          )}
        </div>
      )}

      {inm && (
        <div className="rounded-lg border border-stone-200 p-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Inmueble
          </p>
          <p className="font-medium">
            {levelLabel(inm.nivel)} · {inm.puntaje} pts · rank #{inm.rank}
          </p>
          <p className="text-stone-600">
            {inm.barrio} · {inm.localidad}
          </p>
          <p className="text-xs text-stone-500">
            Vulnerables: {inm.menores_5} menores · {inm.adultos_mayores} mayores ·{" "}
            {inm.personas_discapacidad} discapacidad
          </p>
          <p className="text-xs text-stone-500">Factores: {inm.factores_top}</p>
        </div>
      )}

      <button
        type="button"
        disabled={!selection || loading}
        onClick={askQvac}
        className="rounded-lg bg-teal-800 px-3 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {loading ? "Consultando QVAC…" : cta}
      </button>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {advice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm whitespace-pre-wrap text-stone-800">
          {advice}
        </div>
      )}
    </aside>
  );
}
