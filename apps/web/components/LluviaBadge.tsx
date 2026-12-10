"use client";

import type { EstadoLluvia, TonoLluvia } from "@/lib/lluviaView";

const ESTILO: Record<TonoLluvia, { fg: string; bg: string; dot: string }> = {
  normal: { fg: "#047857", bg: "#ECFDF5", dot: "#10B981" },
  alerta: { fg: "#B91C1C", bg: "#FEF2F2", dot: "#DC2626" },
  sin_umbral: { fg: "#4B5563", bg: "#F3F4F6", dot: "#9CA3AF" },
  sin_datos: { fg: "#4B5563", bg: "#F3F4F6", dot: "#9CA3AF" },
};

/** Badge de señal de lluvia por zona. El detalle (título) lleva el aviso de retraso. */
export function LluviaBadge({ estado }: { estado: EstadoLluvia }) {
  const e = ESTILO[estado.tono];
  return (
    <span
      title={estado.detalle || undefined}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ color: e.fg, backgroundColor: e.bg }}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: e.dot }} />
      <span className="truncate">{estado.etiqueta}</span>
    </span>
  );
}
