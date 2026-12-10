"use client";

import { useEffect, useState } from "react";
import { formatCop } from "@/lib/format";
import type { PlanInmueble } from "@/lib/planInmueble";
import { Icon } from "./Icon";
import { Skeleton } from "@/components/ui/skeleton";

type Vista = Omit<PlanInmueble, "costo_estimado_cop"> & { costo_estimado_cop?: number };

const PRIORIDAD: Record<string, string> = { urgente: "Urgente", alta: "Alta", media: "Media", baja: "Baja" };

/** Plan de mejoramiento del inmueble (lo genera el worker). La base es determinista; la explicación puede venir de QVAC. */
export function PlanInmuebleCard({
  idInmueble,
  mostrarCostos = true,
}: {
  idInmueble: string;
  /**
   * Costos de referencia por acción. El servidor ya los quita a una sesión de campo; esto los oculta también
   * cuando la pantalla es de campo y la sesión es de monitoreo (o modo desarrollo abierto).
   */
  mostrarCostos?: boolean;
}) {
  const [plan, setPlan] = useState<Vista | null>(null);
  const [estado, setEstado] = useState<"cargando" | "ok" | "sin_plan">("cargando");

  useEffect(() => {
    let cancelado = false;
    setEstado("cargando");
    fetch(`/api/plan?id_inmueble=${encodeURIComponent(idInmueble)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (!cancelado) { setPlan(d.plan); setEstado("ok"); } })
      .catch(() => { if (!cancelado) setEstado("sin_plan"); });
    return () => { cancelado = true; };
  }, [idInmueble]);

  if (estado === "cargando")
    return (
      <div className="space-y-2" role="status" aria-label="Cargando plan de mejoramiento">
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  if (estado === "sin_plan" || !plan) return <p className="text-xs text-mute">Plan de mejoramiento aún no generado.</p>;

  return (
    <section className="text-sm" aria-labelledby={`plan-${idInmueble}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`plan-${idInmueble}`} className="text-sm font-semibold text-ink">
          Plan de mejoramiento
        </h3>
        <span className="text-xs text-mute">
          Prioridad <span className="font-semibold text-ink">{(PRIORIDAD[plan.prioridad] ?? plan.prioridad).toLowerCase()}</span>
        </span>
      </div>
      <p className="mt-1.5 leading-relaxed text-body">{plan.narrativa}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-mute">
        <Icon name={plan.narrativa_origen === "qvac-fabric" ? "neurology" : "auto_awesome_motion"} size={14} />
        {plan.narrativa_origen === "qvac-fabric" ? "Explicación redactada por QVAC" : "Resumen automático"}
      </p>
      <ol className="mt-3 divide-y divide-hairline border border-hairline">
        {plan.acciones.map((a, i) => (
          <li key={a.id} className="flex gap-3 px-3 py-2.5 text-[13px]">
            <span className="cifra mt-px flex size-5 shrink-0 items-center justify-center bg-canvas-soft text-xs font-semibold text-body">
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block font-medium text-ink">{a.titulo}</span>
              <span className="block text-body">{a.detalle}</span>
              {mostrarCostos && a.costo_ref_cop !== undefined && (
                <span className="cifra block text-xs text-mute">Costo de referencia: {formatCop(a.costo_ref_cop)}</span>
              )}
              {mostrarCostos && a.costo_nota && <span className="block text-xs text-mute">{a.costo_nota}</span>}
            </span>
          </li>
        ))}
      </ol>
      {plan.alerta_lluvia && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-warning-content">
          <Icon name="rainy" size={16} className="text-warning-deep" />
          Alerta de lluvia vigente en la zona ({plan.alerta_lluvia.replace("_", " ")}).
        </p>
      )}
    </section>
  );
}
