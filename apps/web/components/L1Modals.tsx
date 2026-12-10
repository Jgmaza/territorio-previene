"use client";

import { useEffect, useState } from "react";
import type { PlanZona } from "@/lib/types";
import {
  construirCsvPlan,
  costosZona,
  copCorto,
  ETIQUETA_MEDIDA,
  mensajeAlertaManual,
  nivelZona,
} from "@/lib/l1Ui";

const CANALES_ALERTA = ["PWA Familias (L3)", "Línea 123", "Brigada L2"] as const;

function ModalBase({
  titulo,
  subtitulo,
  onClose,
  footer,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-t-2xl bg-white text-[#111827] shadow-2xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">{titulo}</h2>
            {subtitulo && <p className="mt-0.5 text-xs text-[#6B7280]">{subtitulo}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md px-2 py-0.5 text-lg leading-none text-[#6B7280] hover:bg-[#F3F4F6]"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function BotonSecundario({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-[38px] rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB]"
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Enviar nueva alerta                                                  */
/* ------------------------------------------------------------------ */

export function NuevaAlertaModal({
  planes,
  zonaInicial,
  onClose,
  onEnviar,
}: {
  planes: PlanZona[];
  zonaInicial?: string;
  onClose: () => void;
  onEnviar: (zona: PlanZona, nivel: "critica" | "alta", canales: string[], mensaje: string) => void;
}) {
  const ordenadas = [...planes].sort((a, b) => a.orden - b.orden);
  const [zonaId, setZonaId] = useState(zonaInicial ?? ordenadas[0]?.id_zona ?? "");
  const zona = ordenadas.find((p) => p.id_zona === zonaId) ?? ordenadas[0];
  const [nivel, setNivel] = useState<"critica" | "alta">("critica");
  const [canales, setCanales] = useState<string[]>(["PWA Familias (L3)", "Línea 123"]);
  const [mensaje, setMensaje] = useState(() =>
    zona ? mensajeAlertaManual(zona, "critica") : "",
  );

  function cambiarZona(id: string) {
    setZonaId(id);
    const z = ordenadas.find((p) => p.id_zona === id);
    if (z) setMensaje(mensajeAlertaManual(z, nivel));
  }

  function cambiarNivel(n: "critica" | "alta") {
    setNivel(n);
    if (zona) setMensaje(mensajeAlertaManual(zona, n));
  }

  function toggleCanal(c: string) {
    setCanales((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  if (!zona) return null;

  return (
    <ModalBase
      titulo="Enviar nueva alerta"
      subtitulo="Aviso a familias y brigadas de una zona. Mensaje sin datos personales."
      onClose={onClose}
      footer={
        <>
          <BotonSecundario onClick={onClose}>Cancelar</BotonSecundario>
          <button
            type="button"
            disabled={!canales.length || !mensaje.trim()}
            onClick={() => onEnviar(zona, nivel, canales, mensaje)}
            className="h-[38px] rounded-md bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:bg-[#FCA5A5]"
          >
            Enviar alerta
          </button>
        </>
      }
    >
      <div className="space-y-5 text-xs">
        <label className="block space-y-1.5">
          <span className="font-medium text-[#374151]">Zona</span>
          <select
            value={zona.id_zona}
            onChange={(e) => cambiarZona(e.target.value)}
            className="h-[38px] w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-xs outline-none focus:border-[#111827]"
          >
            {ordenadas.map((p) => (
              <option key={p.id_zona} value={p.id_zona}>
                {p.id_zona} · {p.tipo_amenaza} · {nivelZona(p)}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="space-y-1.5">
          <legend className="font-medium text-[#374151]">Nivel de alerta</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "alta", label: "Alta · evacuación preventiva" },
                { id: "critica", label: "Crítica · evacuar ya" },
              ] as const
            ).map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => cambiarNivel(op.id)}
                aria-pressed={nivel === op.id}
                className={`rounded-md border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  nivel === op.id
                    ? op.id === "critica"
                      ? "border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]"
                      : "border-[#EA580C] bg-[#FFF7ED] text-[#EA580C]"
                    : "border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]"
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5">
          <legend className="font-medium text-[#374151]">Canales</legend>
          <div className="flex flex-wrap gap-2">
            {CANALES_ALERTA.map((c) => {
              const on = canales.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCanal(c)}
                  aria-pressed={on}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                    on
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#D1D5DB] bg-white text-[#374151]"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="block space-y-1.5">
          <span className="font-medium text-[#374151]">Mensaje</span>
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            rows={4}
            className="w-full resize-none rounded-md border border-[#D1D5DB] px-3 py-2 text-xs leading-relaxed outline-none focus:border-[#111827]"
          />
        </label>

        <p className="rounded-md bg-[#FFFBEB] px-3 py-2 text-[11px] leading-relaxed text-[#92400E]">
          Demo local: la alerta se agrega al Centro de alertas de esta sesión. No se envía por SMS
          ni WhatsApp hasta conectar el backend.
        </p>
      </div>
    </ModalBase>
  );
}

/* ------------------------------------------------------------------ */
/* Sincronizar datos y recálculo                                        */
/* ------------------------------------------------------------------ */

export function SincronizarModal({
  predios,
  zonas,
  onClose,
}: {
  predios: number;
  zonas: number;
  onClose: () => void;
}) {
  const [modelo, setModelo] = useState("cargando…");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/data/score_meta.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("sin metadatos"))))
      .then((meta: { model_version?: string }) => {
        if (!cancelled) setModelo(meta.model_version ?? "desconocido");
      })
      .catch(() => {
        if (!cancelled) setModelo("no disponible");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filas = [
    {
      titulo: "Predios y puntaje de riesgo",
      detalle: `${predios.toLocaleString("es-CO")} predios · modelo ${modelo}`,
      estado: "Cargado",
    },
    {
      titulo: "Plan de zonas y costos",
      detalle: `${zonas} zonas con medida y costos`,
      estado: "Cargado",
    },
    {
      titulo: "Capas geográficas",
      detalle: "Zonas de amenaza y cauces (GeoJSON)",
      estado: "Cargado",
    },
  ];

  return (
    <ModalBase
      titulo="Sincronización de datos y recálculo"
      subtitulo="Estado de las fuentes que alimentan el mapa, el plan y las alertas."
      onClose={onClose}
      footer={
        <>
          <BotonSecundario onClick={onClose}>Cerrar</BotonSecundario>
          <button
            type="button"
            onClick={() =>
              setMensaje(
                "Recálculo solicitado. En esta versión los datos son estáticos y el recálculo corre sin backend conectado.",
              )
            }
            className="h-[38px] rounded-md bg-[#111827] px-4 text-xs font-semibold text-white hover:bg-[#1F2937]"
          >
            Recalcular ahora
          </button>
        </>
      }
    >
      <ul className="divide-y divide-[#F3F4F6] rounded-md border border-[#E5E7EB] text-xs">
        {filas.map((f) => (
          <li key={f.titulo} className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="font-semibold text-[#111827]">{f.titulo}</p>
              <p className="mt-0.5 text-[#6B7280]">{f.detalle}</p>
            </div>
            <span className="whitespace-nowrap rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
              {f.estado}
            </span>
          </li>
        ))}
      </ul>
      {mensaje && (
        <p className="mt-4 rounded-md bg-[#F9FAFB] px-3 py-2 text-[11px] leading-relaxed text-[#374151]">
          {mensaje}
        </p>
      )}
    </ModalBase>
  );
}

/* ------------------------------------------------------------------ */
/* Exportar PDF / CSV                                                   */
/* ------------------------------------------------------------------ */

function escHtml(s: string | number): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function construirHtmlPdf(planes: PlanZona[], incluirSinCriticos: boolean): string {
  const filas = [...planes]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => incluirSinCriticos || p.n_criticos > 0)
    .map((p) => {
      const c = costosZona(p);
      return `<tr><td>${escHtml(p.orden)}</td><td>${escHtml(p.id_zona)}</td><td>${escHtml(p.tipo_amenaza)}</td><td>${escHtml(ETIQUETA_MEDIDA[p.medida])}</td><td>${escHtml(p.n_criticos)}</td><td>${escHtml(copCorto(c.prevencionCop))}</td><td>${escHtml(copCorto(c.emergenciaCop))}</td><td>x${escHtml(c.factor)}</td></tr>`;
    })
    .join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Plan de zonas · Territorio Previene</title>
<style>body{font-family:Arial,sans-serif;color:#111827;margin:32px}h1{font-size:18px;margin:0 0 4px}p{font-size:12px;color:#6B7280;margin:0 0 16px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border-bottom:1px solid #E5E7EB;padding:6px;text-align:left}th{background:#F9FAFB;text-transform:uppercase;font-size:10px;color:#6B7280}</style>
</head><body><h1>Plan de zonas · Territorio Previene</h1><p>Prevención vs emergencia por zona. Datos agregados por zona, sin datos personales.</p>
<table><thead><tr><th>Prioridad</th><th>Zona</th><th>Amenaza</th><th>Medida</th><th>Críticos</th><th>Prevención</th><th>Emergencia</th><th>Ahorro</th></tr></thead><tbody>${filas}</tbody></table></body></html>`;
}

export function ExportarModal({
  planes,
  onClose,
}: {
  planes: PlanZona[];
  onClose: () => void;
}) {
  const [formato, setFormato] = useState<"pdf" | "csv">("pdf");
  const [sinCriticos, setSinCriticos] = useState(true);
  const [error, setError] = useState("");

  function descargar() {
    setError("");
    if (formato === "csv") {
      const blob = new Blob(["\uFEFF" + construirCsvPlan(planes, sinCriticos)], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "plan_zonas_territorio_previene.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onClose();
      return;
    }
    const ventana = window.open("", "_blank");
    if (!ventana) {
      setError("El navegador bloqueó la ventana. Permite pop-ups para exportar el PDF.");
      return;
    }
    ventana.document.write(construirHtmlPdf(planes, sinCriticos));
    ventana.document.close();
    ventana.focus();
    ventana.print();
    onClose();
  }

  return (
    <ModalBase
      titulo="Exportar reporte de zonas y costos"
      subtitulo="Resumen de prevención vs emergencia por zona. Sin datos personales."
      onClose={onClose}
      footer={
        <>
          <BotonSecundario onClick={onClose}>Cancelar</BotonSecundario>
          <button
            type="button"
            onClick={descargar}
            className="h-[38px] rounded-md bg-[#111827] px-4 text-xs font-semibold text-white hover:bg-[#1F2937]"
          >
            {formato === "pdf" ? "Imprimir / guardar PDF" : "Descargar CSV"}
          </button>
        </>
      }
    >
      <div className="space-y-5 text-xs">
        <fieldset className="space-y-2">
          <legend className="mb-1.5 font-medium text-[#374151]">Formato</legend>
          {(
            [
              { id: "pdf", titulo: "PDF ejecutivo", desc: "Para imprimir o guardar desde el navegador" },
              { id: "csv", titulo: "CSV de datos", desc: "Abre en Excel o Sheets" },
            ] as const
          ).map((op) => (
            <label
              key={op.id}
              className={`flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3 ${
                formato === op.id ? "border-[#111827] bg-[#F9FAFB]" : "border-[#E5E7EB]"
              }`}
            >
              <input
                type="radio"
                name="formato"
                checked={formato === op.id}
                onChange={() => setFormato(op.id)}
                className="mt-0.5 accent-[#111827]"
              />
              <span>
                <span className="block font-semibold text-[#111827]">{op.titulo}</span>
                <span className="text-[#6B7280]">{op.desc}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="flex cursor-pointer items-center gap-3 rounded-md border border-[#E5E7EB] px-4 py-3">
          <input
            type="checkbox"
            checked={sinCriticos}
            onChange={(e) => setSinCriticos(e.target.checked)}
            className="accent-[#111827]"
          />
          <span>
            <span className="block font-semibold text-[#111827]">Incluir zonas sin críticos</span>
            <span className="text-[#6B7280]">Desmarca para exportar solo zonas con predios críticos</span>
          </span>
        </label>

        {error && <p className="text-[#B91C1C]">{error}</p>}
      </div>
    </ModalBase>
  );
}
