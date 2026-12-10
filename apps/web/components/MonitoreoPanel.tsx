"use client";

import { formatCop } from "@/lib/format";
import { ordenarPlanesPrioridad, resumenPortafolio } from "@/lib/monitoreoView";
import type { PlanZona, SelectionContext } from "@/lib/types";

/** Vista ejecutiva L1 cuando no hay zona seleccionada: portafolio de costos y ranking de zonas prioritarias. */
export function MonitoreoPanel({
  planes,
  onSelect,
}: {
  planes: PlanZona[];
  onSelect: (s: SelectionContext) => void;
}) {
  if (!planes.length) return null;

  const ordenados = ordenarPlanesPrioridad(planes);
  const resumen = resumenPortafolio(planes);

  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
            Prevención total
          </p>
          <p className="mt-0.5 text-sm font-bold text-stone-900">
            {formatCop(resumen.costoPrevencionCop)}
          </p>
        </div>
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-800">
            Costo oportunidad
          </p>
          <p className="mt-0.5 text-sm font-bold text-teal-900">
            {formatCop(resumen.costoOportunidadCop)}
          </p>
          {resumen.factorAhorro > 0 && (
            <p className="text-[10px] font-medium text-teal-700">
              Ahorro estimado {resumen.factorAhorro}×
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Plan de zonas prioritarias
          </p>
          <p className="text-[10px] text-stone-400">
            Meta: -{resumen.metaReduccionCriticos} críticos
          </p>
        </div>
        <ul className="mt-2 space-y-1">
          {ordenados.slice(0, 6).map((p) => (
            <li key={p.id_zona}>
              <button
                type="button"
                onClick={() => onSelect({ kind: "zona", id_zona: p.id_zona, plan: p })}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-stone-50"
              >
                <span>
                  <span className="font-semibold text-stone-900">#{p.orden} {p.id_zona}</span>{" "}
                  <span className="text-xs capitalize text-stone-500">
                    {p.medida} · {p.tipo_amenaza.replace("_", " ")}
                  </span>
                </span>
                <span className="text-xs font-medium text-red-700">
                  {p.n_criticos} crít.
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
