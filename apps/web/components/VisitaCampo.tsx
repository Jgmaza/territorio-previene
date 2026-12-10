"use client";

import { useEffect, useState } from "react";
import {
  cargarVisita,
  checklistPara,
  guardarVisita,
  type EstadoVisita,
  type VisitaLocal,
} from "@/lib/visitas";

const ESTADOS: { id: EstadoVisita; label: string }[] = [
  { id: "pendiente", label: "Pendiente" },
  { id: "realizada", label: "Realizada" },
  { id: "no_se_pudo", label: "No se pudo" },
];

/** Asistencia de visita para el funcionario de campo: checklist por amenaza + notas, guardado en el dispositivo. */
export function VisitaCampo({
  idInmueble,
  tipoAmenaza,
  onChange,
}: {
  idInmueble: string;
  tipoAmenaza: string;
  onChange: (v: VisitaLocal) => void;
}) {
  const items = checklistPara(tipoAmenaza);
  const [v, setV] = useState<VisitaLocal | null>(null);

  useEffect(() => {
    const cargada = cargarVisita(idInmueble);
    setV(cargada);
    onChange(cargada);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idInmueble]);

  if (!v) return null;

  function cambiar(next: VisitaLocal) {
    setV(next);
    guardarVisita(idInmueble, next);
    onChange(next);
  }

  const cicla = (a: boolean | null | undefined) => (a === true ? false : a === false ? null : true);

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 p-3 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Visita</p>
        <p className="text-[10px] text-stone-400">Guardada en este dispositivo</p>
      </div>

      <div className="flex gap-1" role="radiogroup" aria-label="Estado de la visita">
        {ESTADOS.map((e) => (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={v.estado === e.id}
            onClick={() => cambiar({ ...v, estado: e.id })}
            className={`flex-1 rounded-md border px-2 py-1.5 text-xs font-medium ${
              v.estado === e.id
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-stone-300 text-stone-700 hover:bg-stone-50"
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>

      <ul className="space-y-1.5">
        {items.map((it) => {
          const a = v.checklist[it.id] ?? null;
          return (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => cambiar({ ...v, checklist: { ...v.checklist, [it.id]: cicla(a) } })}
                className="flex w-full items-start gap-2 text-left"
                aria-label={`${it.label}: ${a === true ? "cumple" : a === false ? "problema" : "sin revisar"}`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                    a === true
                      ? "border-teal-700 bg-teal-700 text-white"
                      : a === false
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-stone-300 text-transparent"
                  }`}
                >
                  {a === false ? "!" : "✓"}
                </span>
                <span className="text-stone-800">{it.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-[10px] text-stone-400">Toca para marcar: ✓ cumple · ! problema · vacío sin revisar</p>

      <label className="block">
        <span className="text-xs text-stone-500">Notas (sin nombres ni documentos)</span>
        <textarea
          value={v.notas}
          maxLength={500}
          rows={3}
          onChange={(e) => cambiar({ ...v, notas: e.target.value })}
          className="mt-1 w-full rounded-md border border-stone-300 p-2 text-sm"
        />
      </label>
    </div>
  );
}
