"use client";

import {
  accionesPreparacion,
  canalesParaAmenaza,
  nivelZonaFamilias,
} from "@/lib/familiasView";
import type { PlanZona } from "@/lib/types";

const NIVEL_STYLE = {
  alto: {
    badge: "bg-red-100 text-red-800 border-red-200",
    label: "Riesgo alto en tu zona",
  },
  medio: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    label: "Riesgo medio · Precaución",
  },
  bajo: {
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    label: "Riesgo bajo · Seguimiento",
  },
} as const;

/** Vista ciudadana L3: alerta simple, 3 acciones de preparación y canales oficiales verificados (Ley 1581). */
export function FamiliasPanel({ plan }: { plan: PlanZona }) {
  const nivel = nivelZonaFamilias(plan);
  const style = NIVEL_STYLE[nivel];
  const acciones = accionesPreparacion(plan.tipo_amenaza);
  const canales = canalesParaAmenaza(plan.tipo_amenaza);

  return (
    <div className="space-y-3 text-sm">
      <div className={`rounded-lg border p-3 ${style.badge}`}>
        <p className="text-xs font-semibold uppercase tracking-wide">{style.label}</p>
        <p className="mt-1 text-xs">
          Amenaza principal: <span className="font-semibold capitalize">{plan.tipo_amenaza.replace("_", " ")}</span>.
          Acción de la autoridad: <span className="font-semibold capitalize">{plan.medida}</span>.
        </p>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          3 acciones de preparación
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs text-stone-700">
          {acciones.map((acc) => (
            <li key={acc}>{acc}</li>
          ))}
        </ol>
      </div>

      <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          Canales oficiales verificados
        </p>
        <ul className="mt-2 space-y-2">
          {canales.map((c) => (
            <li key={c.id} className="rounded-md border border-stone-200 bg-white px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-900">{c.nombre}</span>
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-bold text-teal-900">
                  {c.contacto}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-stone-600">{c.para_que}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] text-stone-500">
          Consulta anónima (Ley 1581). No se muestran predios individuales ni datos de vecinos.
        </p>
      </div>
    </div>
  );
}
