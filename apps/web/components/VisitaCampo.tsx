"use client";

import { useEffect, useRef, useState } from "react";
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
import {
  detectarCodigosZonaSospechosos,
  normalizarNotasDictadas,
} from "@/lib/dictadoValidacion";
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
  const [estadoDictado, setEstadoDictado] = useState<"inactivo" | "grabando" | "transcribiendo">("inactivo");
  const [mensajeDictado, setMensajeDictado] = useState<string | null>(null);
  const [estadoVisor, setEstadoVisor] = useState<"inactivo" | "analizando">("inactivo");
  const [mensajeVisor, setMensajeVisor] = useState<string | null>(null);
  const [resultadoVisor, setResultadoVisor] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const cargada = cargarVisita(idInmueble);
    setV(cargada);
    onChange(cargada);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idInmueble]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!v) return null;

  function cambiar(next: VisitaLocal) {
    setV(next);
    guardarVisita(idInmueble, next);
    onChange(next);
  }

  async function alternarDictado() {
    if (estadoDictado === "transcribiendo") return;

    if (estadoDictado === "grabando") {
      recorderRef.current?.stop();
      return;
    }

    setMensajeDictado(null);
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMensajeDictado("Tu navegador no permite grabar audio aquí. Escribe las notas arriba.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/webm"].find((m) =>
        MediaRecorder.isTypeSupported(m),
      );
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (blob.size === 0) {
          setEstadoDictado("inactivo");
          setMensajeDictado("No se capturó audio. Intenta de nuevo.");
          return;
        }
        setEstadoDictado("transcribiendo");
        try {
          const form = new FormData();
          form.append("audio", blob, "nota.ogg");
          const resp = await fetch("/api/dictado", { method: "POST", body: form });
          const data = (await resp.json().catch(() => ({}))) as {
            ok?: boolean;
            text?: string;
            latency_ms?: number | null;
            error?: string;
          };
          if (!resp.ok || !data.ok) {
            setMensajeDictado(
              data.error ?? "Dictado local no disponible. Escribe las notas arriba.",
            );
            return;
          }
          const transcrito = (data.text ?? "").trim();
          if (!transcrito) {
            setMensajeDictado("QVAC no detectó voz clara en el audio. Intenta hablar más cerca del micrófono.");
            return;
          }
          const siguiente = normalizarNotasDictadas(v?.notas ?? "", transcrito, 500);
          if (v) cambiar({ ...v, notas: siguiente });
          const { sospechosos } = detectarCodigosZonaSospechosos(transcrito);
          const seg = data.latency_ms ? ` (${(data.latency_ms / 1000).toFixed(1)} s)` : "";
          setMensajeDictado(
            sospechosos.length > 0
              ? `Dictado con QVAC local${seg}. Revisa el código ${sospechosos.map((c) => `"${c}"`).join(", ")} (no coincide con las zonas del plan).`
              : `Dictado con QVAC local${seg}. Revisa códigos de zona y cifras antes de guardar.`,
          );
        } catch {
          setMensajeDictado("No se pudo conectar con el dictado local. Escribe las notas arriba.");
        } finally {
          setEstadoDictado("inactivo");
        }
      };

      recorder.start();
      setEstadoDictado("grabando");
    } catch {
      setMensajeDictado("No se concedió permiso de micrófono. Permite el micrófono en el navegador o escribe arriba.");
    }
  }

  async function analizarFotoSeleccionada(file: File) {
    if (estadoVisor === "analizando") return;
    setMensajeVisor(null);
    setResultadoVisor(null);
    setEstadoVisor("analizando");
    try {
      const form = new FormData();
      form.append("imagen", file);
      form.append("amenaza", tipoAmenaza);
      const resp = await fetch("/api/visor", { method: "POST", body: form });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        analisis?: string;
        latency_ms?: number | null;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        setMensajeVisor(
          data.error ?? "Visor local con QVAC no disponible. Marca lo que ves en el checklist.",
        );
        return;
      }
      const analisis = (data.analisis ?? "").trim();
      if (!analisis) {
        setMensajeVisor("QVAC no devolvió descripción para esta foto. Marca el checklist manualmente.");
        return;
      }
      setResultadoVisor(analisis);
      const seg = data.latency_ms ? ` (${(data.latency_ms / 1000).toFixed(1)} s)` : "";
      setMensajeVisor(`Análisis local con QVAC VisionPsy${seg}. Verifica antes de agregarlo a notas.`);
      if (v && v.fotos < MAX_FOTOS) {
        cambiar(actualizarFotos(v, 1));
      }
    } catch {
      setMensajeVisor("No se pudo conectar con el visor local QVAC. Marca lo que ves en el checklist.");
    } finally {
      setEstadoVisor("inactivo");
    }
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
                      ? "bg-ink text-white"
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
                      ? "border-ink bg-ink text-white"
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

      <input
        ref={fotoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void analizarFotoSeleccionada(f);
        }}
      />
      <button
        type="button"
        onClick={() => fotoInputRef.current?.click()}
        disabled={estadoVisor === "analizando"}
        className="flex w-full items-center justify-between gap-2 border border-dashed border-hairline-strong px-3 py-2.5 text-left text-xs text-body transition-colors hover:bg-canvas-soft disabled:opacity-60"
      >
        <span className="flex items-center gap-2 font-medium text-ink">
          <Icon name={estadoVisor === "analizando" ? "hourglass_top" : "image_search"} size={18} />
          {estadoVisor === "analizando"
            ? "Analizando foto con QVAC local…"
            : "Analizar daño en la foto con QVAC"}
        </span>
        <span className="bg-canvas-warm px-1.5 py-0.5 text-[11px] font-semibold text-body">
          QVAC local
        </span>
      </button>
      {resultadoVisor && (
        <div className="space-y-2 border-l-[3px] border-ink-deep bg-canvas-soft px-3 py-2.5 text-xs leading-relaxed text-ink">
          <p>{resultadoVisor}</p>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              cambiar({ ...v, notas: normalizarNotasDictadas(v.notas, resultadoVisor, 500) });
              setMensajeVisor("Descripción agregada a las notas. Revísala antes de guardar.");
            }}
          >
            Agregar a notas
          </Button>
        </div>
      )}
      {mensajeVisor && <AvisoCapa2 id="aviso-visor">{mensajeVisor}</AvisoCapa2>}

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
        onClick={alternarDictado}
        disabled={estadoDictado === "transcribiendo"}
        aria-live="polite"
        className={`flex w-full items-center justify-between gap-2 border px-3 py-2.5 text-left text-xs transition-colors ${
          estadoDictado === "grabando"
            ? "border-negative bg-negative/10 text-negative"
            : "border-dashed border-hairline-strong text-body hover:bg-canvas-soft"
        } disabled:opacity-60`}
      >
        <span className="flex items-center gap-2 font-medium text-ink">
          <Icon
            name={estadoDictado === "grabando" ? "stop_circle" : estadoDictado === "transcribiendo" ? "hourglass_top" : "mic"}
            size={18}
          />
          {estadoDictado === "grabando"
            ? "Detener dictado y transcribir"
            : estadoDictado === "transcribiendo"
              ? "Transcribiendo con QVAC local…"
              : "Dictar notas con QVAC"}
        </span>
        <span className="bg-canvas-warm px-1.5 py-0.5 text-[11px] font-semibold text-body">
          {estadoDictado === "grabando" ? "Grabando" : "QVAC local"}
        </span>
      </button>
      {mensajeDictado && <AvisoCapa2 id="aviso-dictado">{mensajeDictado}</AvisoCapa2>}
    </section>
  );
}
