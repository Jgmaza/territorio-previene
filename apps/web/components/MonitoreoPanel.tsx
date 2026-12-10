"use client";

import { formatCop, nombreAmenaza } from "@/lib/format";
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
        <div className="border border-hairline bg-canvas-soft p-2.5">
          <p className="text-[10px] font-semibold text-mute">
            Prevención total
          </p>
          <p className="mt-0.5 text-sm font-bold text-ink">
            {formatCop(resumen.costoPrevencionCop)}
          </p>
        </div>
        <div className="border border-primary-neutral bg-primary-pale p-2.5">
          <p className="text-[10px] font-semibold text-ink-deep">
            Costo oportunidad
          </p>
          <p className="mt-0.5 text-sm font-bold text-ink-deep">
            {formatCop(resumen.costoOportunidadCop)}
          </p>
          {resumen.factorAhorro > 0 && (
            <p className="text-[10px] font-medium text-ink-deep">
              Ahorro estimado {resumen.factorAhorro}×
            </p>
          )}
        </div>
      </div>

      <div className="border border-hairline p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-mute">
            Plan de zonas prioritarias
          </p>
          <p className="text-[10px] text-mute-soft">
            Meta: -{resumen.metaReduccionCriticos} críticos
          </p>
        </div>
        <ul className="mt-2 space-y-1">
          {ordenados.slice(0, 6).map((p) => (
            <li key={p.id_zona}>
              <button
                type="button"
                onClick={() => onSelect({ kind: "zona", id_zona: p.id_zona, plan: p })}
                className="flex w-full items-center justify-between px-2 py-1.5 text-left hover:bg-canvas-soft"
              >
                <span>
                  <span className="font-semibold text-ink">#{p.orden} {p.id_zona}</span>{" "}
                  <span className="text-xs capitalize text-mute">
                    {p.medida}, {nombreAmenaza(p.tipo_amenaza)}
                  </span>
                </span>
                <span className="text-xs font-medium text-negative-deep">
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
