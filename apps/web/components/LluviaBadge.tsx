"use client";

import type { EstadoLluvia, TonoLluvia } from "@/lib/lluviaView";
import { Badge } from "@/components/ui/badge";

const ESTILO: Record<TonoLluvia, { variant: "secondary" | "destructive"; dot: string }> = {
  normal: { variant: "secondary", dot: "bg-positive" },
  alerta: { variant: "destructive", dot: "bg-riesgo-critico" },
  sin_umbral: { variant: "secondary", dot: "bg-mute-soft" },
  sin_datos: { variant: "secondary", dot: "bg-mute-soft" },
};

/** Badge de señal de lluvia por zona. El detalle (título) lleva el aviso de retraso. */
export function LluviaBadge({ estado }: { estado: EstadoLluvia }) {
  const e = ESTILO[estado.tono];
  return (
    <Badge variant={e.variant} title={estado.detalle || undefined} className="max-w-full">
      <span className={`size-1.5 shrink-0 rounded-full ${e.dot}`} aria-hidden />
      <span className="truncate">{estado.etiqueta}</span>
    </Badge>
  );
}
