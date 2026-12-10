"use client";

import { useState } from "react";
import { ROLES, type AppRole } from "@/lib/roles";
import type { SelectionContext } from "@/lib/types";
import { MarkdownMessage } from "./MarkdownMessage";

const QUICK_PROMPTS: Record<AppRole, string[]> = {
  monitoreo: ["Priorizar esta zona", "Top críticos", "Plan y costos"],
  campo: ["Protocolo inundación", "Predio sin acceso", "Guía para familia"],
  ciudadania: ["¿Qué hacer ahora?", "Canales oficiales", "Ruta segura"],
};

export function QvacDrawer({
  role,
  selection,
  onClose,
}: {
  role: AppRole;
  selection: SelectionContext | null;
  onClose: () => void;
}) {
  const def = ROLES[role];
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [advice, setAdvice] = useState("");
  const [source, setSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function send(promptText?: string) {
    const q = (promptText ?? question).trim() || def.qvacCta;
    setAsked(q);
    setQuestion("");
    setLoading(true);
    setError("");
    setAdvice("");
    setSource("");
    try {
      const res = await fetch("/api/qvac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: def.qvacActor,
          id_zona: selection?.id_zona ?? "ZI-01",
          id_inmueble: def.canSeeInmuebles ? selection?.id_inmueble : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error QVAC");
      setAdvice(data.message || "");
      setSource(
        data.source === "qvac-fabric-fallback"
          ? "QVAC Fabric (fallback equipo)"
          : data.source === "qvac-fabric"
            ? "QVAC Fabric"
            : "Respaldo local",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="flex h-full flex-col justify-between border-l border-[#E5E7EB] bg-white p-5 text-[#111827]">
      <div className="space-y-4 overflow-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            <h2 className="text-base font-bold">
              {role === "campo" ? "QVAC Campo" : "QVAC IA"}
            </h2>
            <span className="rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-medium text-[#4B5563]">
              En línea · Local / Fabric
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm font-semibold text-[#6B7280] hover:bg-[#F3F4F6]"
            aria-label="Cerrar QVAC"
          >
            ×
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
          <div>
            <p className="text-[11px] text-[#6B7280]">Contexto activo</p>
            <p className="text-xs font-semibold text-[#111827]">
              {selection?.id_inmueble && def.canSeeInmuebles
                ? `${selection.id_inmueble} · Zona ${selection.id_zona}`
                : `Zona ${selection?.id_zona ?? "ZI-01"}`}
            </p>
          </div>
          <span className="text-xs font-bold text-[#DC2626]">
            {selection?.inmueble ? `${selection.inmueble.puntaje} pts` : def.label}
          </span>
        </div>

        {asked && (
          <div className="rounded-xl bg-[#111827] px-3.5 py-3 text-xs leading-relaxed text-white">
            {asked}
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#4B5563]">
            Consultando QVAC…
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {advice && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[#1F2937]">
            <MarkdownMessage>{advice}</MarkdownMessage>
            {source && (
              <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">
                Fuente: {source}
              </p>
            )}
          </div>
        )}

        {!asked && !advice && (
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-xs leading-relaxed text-[#4B5563]">
            Selecciona una consulta rápida o escribe tu pregunta para recibir orientación
            operativa de <strong>QVAC</strong> según tu rol ({def.label}).
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2.5 border-t border-[#F3F4F6] pt-3">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS[role].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => send(chip)}
              className="rounded-lg bg-[#F3F4F6] px-2.5 py-1.5 text-[11px] font-medium text-[#374151] hover:bg-[#E5E7EB]"
            >
              {chip}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-2 rounded-xl border border-[#D1D5DB] bg-white px-2.5 py-1.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pregunta sobre esta zona o visita..."
            className="min-w-0 flex-1 text-xs text-[#111827] outline-none placeholder:text-[#9CA3AF]"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
      </div>
    </aside>
  );
}
