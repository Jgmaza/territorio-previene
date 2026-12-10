"use client";

import { useEffect, useMemo, useState } from "react";
import {
  contarResumenCampo,
  derivarAlertasBrigada,
  filtrarInmueblesCampo,
  type FiltroCampo,
} from "@/lib/campoFiltros";
import { levelLabel } from "@/lib/format";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { estadoGuardado, type EstadoVisita } from "@/lib/visitas";

const MAX = 8;

const FILTROS: { id: FiltroCampo; label: string }[] = [
  { id: "sin_visita", label: "Sin visita" },
  { id: "criticos", label: "Críticos" },
  { id: "sin_acceso", label: "Sin acceso" },
  { id: "todos", label: "Todos" },
];

/** Cola de visitas para el funcionario: alertas de brigada, filtros y predios priorizados. */
export function ColaVisitas({
  inmuebles,
  planByZona,
  filtro = "sin_visita",
  onFiltroChange,
  onSelect,
}: {
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  filtro?: FiltroCampo;
  onFiltroChange?: (f: FiltroCampo) => void;
  onSelect: (s: SelectionContext) => void;
}) {
  const [estados, setEstados] = useState<Record<string, EstadoVisita>>({});

  const cola = useMemo(
    () =>
      inmuebles
        .filter((i) => i.nivel === "critico" || i.nivel === "alto")
        .sort(
          (a, b) =>
            (planByZona[a.id_zona]?.orden ?? 99) - (planByZona[b.id_zona]?.orden ?? 99) ||
            b.puntaje - a.puntaje,
        ),
    [inmuebles, planByZona],
  );

  useEffect(() => {
    const next: Record<string, EstadoVisita> = {};
    for (const i of cola) next[i.id_inmueble] = estadoGuardado(i.id_inmueble);
    setEstados(next);
  }, [cola]);

  const alertas = useMemo(() => derivarAlertasBrigada(Object.values(planByZona)), [planByZona]);
  const resumen = useMemo(() => contarResumenCampo(cola, estados), [cola, estados]);
  const visibles = useMemo(() => filtrarInmueblesCampo(cola, filtro, estados), [cola, filtro, estados]);

  if (!cola.length) return null;

  const alertaTop = alertas[0];

  return (
    <div className="space-y-3 text-sm">
      {alertaTop && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-red-800">
              Alerta brigada · {alertaTop.id}
            </p>
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-800">
              Orden #{alertaTop.orden}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-red-950">
            Zona {alertaTop.id_zona} · {alertaTop.tipo_amenaza.replace("_", " ")} ({alertaTop.n_criticos} críticos)
          </p>
          <p className="mt-0.5 text-[11px] text-red-800">
            Plan L1: <span className="capitalize">{alertaTop.medida}</span> · {resumen.criticosSinVisita} críticos sin visita
          </p>
        </div>
      )}

      <div className="rounded-lg border border-stone-200 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Siguientes visitas</p>
          <p className="text-[10px] text-stone-400">
            {resumen.realizadas} hechas · {resumen.pendientes} pendientes
          </p>
        </div>

        {onFiltroChange && (
          <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Filtros de campo">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onFiltroChange(f.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                  filtro === f.id
                    ? "bg-teal-800 text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}

        <ul className="mt-2 space-y-1">
          {visibles.slice(0, MAX).map((i) => (
            <li key={i.id_inmueble}>
              <button
                type="button"
                onClick={() =>
                  onSelect({
                    kind: "inmueble",
                    id_zona: i.id_zona,
                    id_inmueble: i.id_inmueble,
                    plan: planByZona[i.id_zona],
                    inmueble: i,
                  })
                }
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-stone-50"
              >
                <span>
                  <span className="font-medium">{i.id_inmueble}</span>{" "}
                  <span className="text-stone-500">
                    {i.id_zona} · {i.barrio}
                  </span>
                </span>
                <span className="text-xs text-stone-600">
                  {levelLabel(i.nivel)} · {i.puntaje}
                </span>
              </button>
            </li>
          ))}
          {visibles.length === 0 && (
            <li className="py-2 text-center text-xs text-stone-400">
              No hay predios para este filtro.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
