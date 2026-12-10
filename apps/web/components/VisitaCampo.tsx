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
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Reservado para la capa 2 (QVAC SDK en el dispositivo, docs/QVAC_SDK_PLAN.md). No se usa el dictado del
 * navegador (Web Speech API) porque manda el audio a la nube del proveedor: la regla es QVAC o nada.
 */
function AvisoCapa2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} role="status" className="border-l-[3px] border-hairline-strong bg-canvas-soft px-3 py-2.5 text-xs leading-relaxed text-body">
      {children}
    </p>
  );
}

function EtiquetaCapa2() {
  return <span className="bg-canvas-warm px-1.5 py-0.5 text-[11px] font-semibold text-body">Capa 2</span>;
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
    <section className="space-y-4 text-sm" aria-labelledby={`visita-${idInmueble}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`visita-${idInmueble}`} className="text-sm font-semibold text-ink">
          Visita{" "}
          <span className="cifra font-normal text-mute">
            {progreso.completados} de {progreso.total} revisados
          </span>
        </h3>
        <p className="flex items-center gap-1 text-xs text-mute">
          <Icon name="smartphone" size={14} />
          Guardada en este dispositivo
        </p>
      </div>

      <div className="h-1 bg-hairline" aria-hidden>
        <div
          className="h-full bg-ink-deep transition-[width]"
          style={{ width: `${progreso.total ? (progreso.completados / progreso.total) * 100 : 0}%` }}
        />
      </div>

      <div className="grid grid-cols-3 border border-hairline-strong" role="radiogroup" aria-label="Estado de la visita">
        {ESTADOS.map((e, i) => {
          const activo = v.estado === e.id;
          return (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => cambiar({ ...v, estado: e.id })}
              className={`h-10 px-2 text-xs font-semibold transition-colors ${i > 0 ? "border-l border-hairline-strong" : ""} ${
                activo
                  ? e.id === "no_se_pudo"
                    ? "bg-warning text-warning-content"
                    : e.id === "realizada"
                      ? "bg-primary text-ink-deep"
                      : "bg-ink text-white"
                  : "bg-canvas text-body hover:bg-canvas-soft"
              }`}
            >
              {e.label}
            </button>
          );
        })}
      </div>

      {v.estado === "no_se_pudo" && (
        <div className="space-y-2.5 border-l-[3px] border-warning bg-canvas-soft p-3">
          <p className="text-xs font-semibold text-warning-content">Motivo de predio sin acceso</p>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVOS_SIN_ACCESO.map((motivo) => (
              <Button
                key={motivo}
                type="button"
                size="xs"
                variant={v.motivoSinAcceso === motivo ? "ink" : "outline"}
                onClick={() => cambiar({ ...v, motivoSinAcceso: motivo })}
                aria-pressed={v.motivoSinAcceso === motivo}
                className="font-medium"
              >
                {motivo}
              </Button>
            ))}
          </div>
          <Input
            type="text"
            value={v.motivoSinAcceso ?? ""}
            maxLength={120}
            placeholder="Otro motivo (sin datos personales)…"
            aria-label="Otro motivo"
            onChange={(e) => cambiar({ ...v, motivoSinAcceso: e.target.value })}
            className="h-9"
          />
        </div>
      )}

      <ul className="divide-y divide-hairline border-y border-hairline">
        {items.map((it) => {
          const a = v.checklist[it.id] ?? null;
          return (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => cambiar({ ...v, checklist: { ...v.checklist, [it.id]: cicla(a) } })}
                className="flex w-full items-start gap-3 py-2.5 text-left transition-colors hover:bg-canvas-soft"
                aria-label={`${it.label}: ${a === true ? "cumple" : a === false ? "problema" : "sin revisar"}`}
              >
                <span
                  className={`mt-px flex size-5 shrink-0 items-center justify-center border ${
                    a === true
                      ? "border-ink-deep bg-primary text-ink-deep"
                      : a === false
                        ? "border-negative bg-negative text-white"
                        : "border-hairline-strong bg-canvas text-transparent"
                  }`}
                  aria-hidden
                >
                  <Icon name={a === false ? "priority_high" : "check"} size={16} />
                </span>
                <span className="text-ink">{it.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-mute">Toca para marcar: cumple, problema o sin revisar.</p>

      <div className="flex items-center justify-between gap-3 border border-hairline px-3 py-2.5">
        <div>
          <p className="cifra text-[13px] font-medium text-ink">
            Evidencia fotográfica ({v.fotos} de {MAX_FOTOS})
          </p>
          <p className="text-xs text-mute">Sin rostros ni datos personales (Ley 1581)</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            disabled={v.fotos <= 0}
            onClick={() => cambiar(actualizarFotos(v, -1))}
            aria-label="Quitar foto"
          >
            <Icon name="remove" size={18} />
          </Button>
          <Button
            type="button"
            variant="ink"
            size="sm"
            disabled={v.fotos >= MAX_FOTOS}
            onClick={() => cambiar(actualizarFotos(v, 1))}
          >
            <Icon name="add_a_photo" size={16} />
            Foto
          </Button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAviso(aviso === "visor" ? null : "visor")}
        aria-expanded={aviso === "visor"}
        aria-controls="aviso-visor"
        className="flex w-full items-center justify-between gap-2 border border-dashed border-hairline-strong px-3 py-2.5 text-left text-xs text-body transition-colors hover:bg-canvas-soft"
      >
        <span className="flex items-center gap-2 font-medium text-ink">
          <Icon name="image_search" size={18} />
          Analizar daño en la foto con QVAC
        </span>
        <EtiquetaCapa2 />
      </button>
      {aviso === "visor" && (
        <AvisoCapa2 id="aviso-visor">
          El visor describe grietas, humedad o socavación en la foto y lo cruza con la ficha del predio. Corre con
          QVAC en el dispositivo y llega en la fase SDK, si se confirma un modelo multimodal. Por ahora marca lo
          que ves en el checklist.
        </AvisoCapa2>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`notas-${idInmueble}`} className="text-xs font-semibold text-body">
          Notas (sin nombres ni documentos)
        </Label>
        <Textarea
          id={`notas-${idInmueble}`}
          value={v.notas}
          maxLength={500}
          rows={3}
          onChange={(e) => cambiar({ ...v, notas: e.target.value })}
        />
      </div>

      <button
        type="button"
        onClick={() => setAviso(aviso === "dictado" ? null : "dictado")}
        aria-expanded={aviso === "dictado"}
        aria-controls="aviso-dictado"
        className="flex w-full items-center justify-between gap-2 border border-dashed border-hairline-strong px-3 py-2.5 text-left text-xs text-body transition-colors hover:bg-canvas-soft"
      >
        <span className="flex items-center gap-2 font-medium text-ink">
          <Icon name="mic" size={18} />
          Dictar notas con QVAC
        </span>
        <EtiquetaCapa2 />
      </button>
      {aviso === "dictado" && (
        <AvisoCapa2 id="aviso-dictado">
          Asistido por QVAC: el dictado transcribe la entrevista en el propio teléfono, sin enviar el audio a
          ningún servidor. Se conecta en la fase SDK; mientras tanto escribe las notas arriba.
        </AvisoCapa2>
      )}
    </section>
  );
}
