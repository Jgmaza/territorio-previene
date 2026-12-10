"use client";

import { useEffect, useState } from "react";
import { formatCop } from "@/lib/format";
import type { PlanInmueble } from "@/lib/planInmueble";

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

  if (estado === "cargando") return <p className="text-xs text-stone-500">Cargando plan de mejoramiento…</p>;
  if (estado === "sin_plan" || !plan) return <p className="text-xs text-stone-500">Plan de mejoramiento aún no generado.</p>;

  return (
    <div className="rounded-lg border border-stone-200 p-3 text-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
        Plan de mejoramiento · prioridad {PRIORIDAD[plan.prioridad] ?? plan.prioridad}
      </p>
      <p className="mt-1 text-stone-700">{plan.narrativa}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-teal-700">
        {plan.narrativa_origen === "qvac-fabric" ? "Explicación redactada por QVAC" : "Resumen automático"}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {plan.acciones.map((a) => (
          <li key={a.id} className="rounded border border-stone-100 bg-stone-50 p-2 text-xs">
            <span className="font-medium text-stone-800">{a.titulo}</span>
            <span className="block text-stone-600">{a.detalle}</span>
            {mostrarCostos && a.costo_ref_cop !== undefined && (
              <span className="text-stone-500">Costo de referencia: {formatCop(a.costo_ref_cop)}</span>
            )}
            {mostrarCostos && a.costo_nota && <span className="text-stone-500">{a.costo_nota}</span>}
          </li>
        ))}
      </ul>
      {plan.alerta_lluvia && (
        <p className="mt-2 text-xs text-amber-800">Alerta de lluvia vigente en la zona ({plan.alerta_lluvia.replace("_", " ")}).</p>
      )}
    </div>
  );
}
