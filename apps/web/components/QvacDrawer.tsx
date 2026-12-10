"use client";

import { useState } from "react";
import { ROLES, type AppRole } from "@/lib/roles";
import type { SelectionContext } from "@/lib/types";
import { MarkdownMessage } from "./MarkdownMessage";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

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
          pregunta: q,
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

  const contexto =
    selection?.id_inmueble && def.canSeeInmuebles
      ? `${selection.id_inmueble}, zona ${selection.id_zona}`
      : `Zona ${selection?.id_zona ?? "ZI-01"}`;

  return (
    <aside className="flex h-full flex-col bg-canvas text-ink" aria-label="Asistente QVAC">
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center bg-ink text-white" aria-hidden>
            <Icon name="neurology" size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-tight">{role === "campo" ? "QVAC Campo" : "QVAC IA"}</h2>
            <p className="flex items-center gap-1.5 text-xs text-mute">
              <span className="live-dot size-1.5" aria-hidden />
              En línea, IA local (Fabric)
            </p>
          </div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Cerrar QVAC">
          <Icon name="close" size={20} />
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain px-5 py-4">
        <div className="flex items-center justify-between gap-3 border border-hairline bg-canvas-soft px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs text-mute">Contexto activo</p>
            <p className="id-mono truncate text-[13px] font-medium text-ink">{contexto}</p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-ink">
            {selection?.inmueble ? (
              <span className="cifra flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-riesgo-critico" aria-hidden />
                {selection.inmueble.puntaje} pts
              </span>
            ) : (
              def.label
            )}
          </span>
        </div>

        {asked && (
          <div className="ml-auto w-fit max-w-[90%] bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-white">
            {asked}
          </div>
        )}

        {loading && (
          <div className="space-y-2" role="status" aria-label="Consultando QVAC">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-2 border-l-[3px] border-negative bg-canvas-soft px-3 py-2.5 text-xs text-negative-deep">
            <Icon name="error" size={16} />
            {error}
          </p>
        )}

        {advice && (
          <div className="border-l-[3px] border-primary pl-3.5 text-ink">
            <MarkdownMessage>{advice}</MarkdownMessage>
            {source && <p className="mt-3 text-xs text-mute">Fuente: {source}</p>}
          </div>
        )}

        {!asked && !advice && (
          <p className="text-[13px] leading-relaxed text-body">
            Elige una consulta rápida o escribe tu pregunta para recibir orientación de QVAC según tu rol (
            {def.label}).
          </p>
        )}
      </div>

      <div className="space-y-2.5 border-t border-hairline px-5 py-3">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS[role].map((chip) => (
            <Button
              key={chip}
              type="button"
              variant="outline"
              size="xs"
              onClick={() => send(chip)}
              disabled={loading}
              className="font-medium text-body"
            >
              {chip}
            </Button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-2"
        >
          <Input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pregunta sobre esta zona o visita…"
            aria-label="Tu pregunta para QVAC"
          />
          <Button type="submit" variant="ink" size="icon" disabled={loading} aria-label="Enviar pregunta">
            <Icon name="arrow_upward" size={20} />
          </Button>
        </form>
      </div>
    </aside>
  );
}
