"use client";

import { useEffect, useState } from "react";
import {
  actualizarFotos,
  cargarVisita,
  checklistPara,
  guardarVisita,
  MAX_FOTOS,
  MOTIVOS_SIN_ACCESO,
  progresoChecklist,
  type EstadoVisita,
  type VisitaLocal,
} from "@/lib/visitas";

/**
 * Reservado para la capa 2 (QVAC SDK en el dispositivo, docs/QVAC_SDK_PLAN.md). No se usa el dictado del
 * navegador (Web Speech API) porque manda el audio a la nube del proveedor: la regla es QVAC o nada.
 */
function AvisoCapa2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} role="status" className="rounded-md border border-stone-200 bg-white px-2.5 py-2 text-[11px] leading-relaxed text-stone-600">
      {children}
    </p>
  );
}

function IconoMic() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

function IconoVisor() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

const ESTADOS: { id: EstadoVisita; label: string }[] = [
  { id: "pendiente", label: "Pendiente" },
  { id: "realizada", label: "Realizada" },
  { id: "no_se_pudo", label: "Sin acceso" },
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
  const [aviso, setAviso] = useState<"dictado" | "visor" | null>(null);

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
  const progreso = progresoChecklist(v, items);

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 p-3 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          Visita · {progreso.completados}/{progreso.total}
        </p>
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
                ? e.id === "no_se_pudo"
                  ? "border-amber-700 bg-amber-600 text-white"
                  : "border-teal-700 bg-teal-700 text-white"
                : "border-stone-300 text-stone-700 hover:bg-stone-50"
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>

      {v.estado === "no_se_pudo" && (
        <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-2.5">
          <p className="text-[11px] font-semibold text-amber-900">Motivo de predio sin acceso</p>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVOS_SIN_ACCESO.map((motivo) => (
              <button
                key={motivo}
                type="button"
                onClick={() => cambiar({ ...v, motivoSinAcceso: motivo })}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  v.motivoSinAcceso === motivo
                    ? "border-amber-700 bg-amber-700 text-white"
                    : "border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                }`}
              >
                {motivo}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={v.motivoSinAcceso ?? ""}
            maxLength={120}
            placeholder="Otro motivo (sin datos personales)…"
            onChange={(e) => cambiar({ ...v, motivoSinAcceso: e.target.value })}
            className="w-full rounded border border-amber-300 bg-white px-2 py-1 text-xs text-stone-800"
          />
        </div>
      )}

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

      <div className="flex items-center justify-between rounded-md border border-stone-200 bg-stone-50 px-2.5 py-2">
        <div>
          <p className="text-xs font-medium text-stone-800">
            Evidencia fotográfica ({v.fotos}/{MAX_FOTOS})
          </p>
          <p className="text-[10px] text-stone-500">Sin rostros ni datos personales (Ley 1581)</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={v.fotos <= 0}
            onClick={() => cambiar(actualizarFotos(v, -1))}
            className="h-7 w-7 rounded border border-stone-300 bg-white text-xs font-semibold text-stone-700 disabled:opacity-40"
            aria-label="Quitar foto"
          >
            −
          </button>
          <button
            type="button"
            disabled={v.fotos >= MAX_FOTOS}
            onClick={() => cambiar(actualizarFotos(v, 1))}
            className="rounded border border-teal-700 bg-teal-700 px-2 py-1 text-xs font-medium text-white disabled:opacity-40"
          >
            + Foto
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAviso(aviso === "visor" ? null : "visor")}
        aria-expanded={aviso === "visor"}
        aria-controls="aviso-visor"
        className="flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-stone-300 px-2.5 py-2 text-left text-xs text-stone-700 hover:bg-stone-50"
      >
        <span className="flex items-center gap-2 font-medium">
          <IconoVisor />
          Analizar daño en la foto con QVAC
        </span>
        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">Capa 2</span>
      </button>
      {aviso === "visor" && (
        <AvisoCapa2 id="aviso-visor">
          El visor describe grietas, humedad o socavación en la foto y lo cruza con la ficha del predio. Corre con
          QVAC en el dispositivo y llega en la fase SDK, si se confirma un modelo multimodal. Por ahora marca lo
          que ves en el checklist.
        </AvisoCapa2>
      )}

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

      <button
        type="button"
        onClick={() => setAviso(aviso === "dictado" ? null : "dictado")}
        aria-expanded={aviso === "dictado"}
        aria-controls="aviso-dictado"
        className="flex w-full items-center justify-center gap-2 rounded-md border border-teal-800 px-3 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
      >
        <IconoMic />
        Dictar notas con QVAC
        <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">Capa 2</span>
      </button>
      {aviso === "dictado" && (
        <AvisoCapa2 id="aviso-dictado">
          Asistido por QVAC: el dictado transcribe la entrevista en el propio teléfono, sin enviar el audio a
          ningún servidor. Se conecta en la fase SDK; mientras tanto escribe las notas arriba.
        </AvisoCapa2>
      )}
    </div>
  );
}
