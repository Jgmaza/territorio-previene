"use client";

import { useEffect, useMemo, useState } from "react";
import { levelLabel } from "@/lib/format";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { estadoGuardado } from "@/lib/visitas";

const MAX = 8;

/** Cola de visitas para el funcionario: inmuebles críticos y altos, primero por orden de la zona y luego por puntaje. */
export function ColaVisitas({
  inmuebles,
  planByZona,
  onSelect,
}: {
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  onSelect: (s: SelectionContext) => void;
}) {
  const [hechas, setHechas] = useState<Set<string>>(new Set());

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
    setHechas(new Set(cola.filter((i) => estadoGuardado(i.id_inmueble) === "realizada").map((i) => i.id_inmueble)));
  }, [cola]);

  const pendientes = cola.filter((i) => !hechas.has(i.id_inmueble));
  if (!cola.length) return null;

  return (
    <div className="rounded-lg border border-stone-200 p-3 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Siguientes visitas</p>
        <p className="text-[10px] text-stone-400">
          {hechas.size} hechas · {pendientes.length} pendientes
        </p>
      </div>
      <ul className="mt-2 space-y-1">
        {pendientes.slice(0, MAX).map((i) => (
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
      </ul>
    </div>
  );
}
