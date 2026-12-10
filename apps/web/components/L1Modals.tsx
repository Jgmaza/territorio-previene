"use client";

import { useEffect, useState } from "react";
import { nombreAmenaza } from "@/lib/format";
import type { PlanZona } from "@/lib/types";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  construirCsvPlan,
  costosZona,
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
  // shadcn Dialog (Radix): foco atrapado, Esc, clic fuera y retorno del foco al botón que lo abrió.
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[92dvh] max-w-[600px] flex-col gap-0 p-0 sm:max-w-[600px]">
        <DialogHeader className="border-b border-hairline px-6 py-5 pr-14">
          <DialogTitle>{titulo}</DialogTitle>
          {subtitulo ? <DialogDescription>{subtitulo}</DialogDescription> : <DialogDescription className="sr-only">{titulo}</DialogDescription>}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-6 py-5">{children}</div>
        {footer && (
          <DialogFooter className="border-t border-hairline bg-canvas-soft px-6 py-3">{footer}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function BotonSecundario({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" variant="outline" onClick={onClick}>
      {children}
    </Button>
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
          <Button
            type="button"
            variant="destructive"
            disabled={!canales.length || !mensaje.trim()}
            onClick={() => onEnviar(zona, nivel, canales, mensaje)}
          >
            <Icon name="send" size={18} />
            Enviar alerta
          </Button>
        </>
      }
    >
      <div className="space-y-5 text-sm">
        <div className="space-y-1.5">
          <Label htmlFor="alerta-zona" className="text-xs font-semibold text-body">
            Zona
          </Label>
          <div className="relative">
            <select
              id="alerta-zona"
              value={zona.id_zona}
              onChange={(e) => cambiarZona(e.target.value)}
              className="h-10 w-full appearance-none border border-input bg-canvas py-2 pl-3 pr-10 text-sm text-ink focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
            >
              {ordenadas.map((p) => (
                <option key={p.id_zona} value={p.id_zona}>
                  {p.id_zona}: {nombreAmenaza(p.tipo_amenaza)}, {nivelZona(p).toLowerCase()}
                </option>
              ))}
            </select>
            <Icon
              name="expand_more"
              size={20}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mute"
            />
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-body">Nivel de alerta</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "alta", label: "Alta", desc: "Evacuación preventiva" },
                { id: "critica", label: "Crítica", desc: "Evacuar ya" },
              ] as const
            ).map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => cambiarNivel(op.id)}
                aria-pressed={nivel === op.id}
                className={`flex items-start gap-2.5 border px-3 py-2.5 text-left transition-colors ${
                  nivel === op.id
                    ? op.id === "critica"
                      ? "border-riesgo-critico bg-[#fde8e8]"
                      : "border-riesgo-alto bg-[#fff1e6]"
                    : "border-hairline hover:bg-canvas-soft"
                }`}
              >
                <span
                  className={`mt-1 size-2.5 shrink-0 rounded-full ${op.id === "critica" ? "bg-riesgo-critico" : "bg-riesgo-alto"}`}
                  aria-hidden
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">{op.label}</span>
                  <span className="block text-xs text-body">{op.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-body">Canales</legend>
          <div className="flex flex-wrap gap-2">
            {CANALES_ALERTA.map((c) => {
              const on = canales.includes(c);
              return (
                <Button
                  key={c}
                  type="button"
                  size="sm"
                  variant={on ? "ink" : "outline"}
                  onClick={() => toggleCanal(c)}
                  aria-pressed={on}
                  className="font-medium"
                >
                  {on && <Icon name="check" size={16} />}
                  {c}
                </Button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="alerta-mensaje" className="text-xs font-semibold text-body">
            Mensaje
          </Label>
          <Textarea
            id="alerta-mensaje"
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            rows={4}
            className="resize-none leading-relaxed"
          />
        </div>

        <p className="flex gap-2 border-l-[3px] border-warning bg-canvas-soft px-3 py-2.5 text-xs leading-relaxed text-warning-content">
          <Icon name="info" size={16} className="mt-px" />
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
          <Button
            type="button"
            onClick={() =>
              setMensaje(
                "Recálculo solicitado. En esta versión los datos son estáticos y el recálculo corre sin backend conectado.",
              )
            }
          >
            <Icon name="sync" size={18} />
            Recalcular ahora
          </Button>
        </>
      }
    >
      <ul className="divide-y divide-hairline border border-hairline text-sm">
        {filas.map((f) => (
          <li key={f.titulo} className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="font-semibold text-ink">{f.titulo}</p>
              <p className="mt-0.5 text-xs text-mute">{f.detalle}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-positive-deep">
              <Icon name="check_circle" filled size={16} className="text-positive" />
              {f.estado}
            </span>
          </li>
        ))}
      </ul>
      {mensaje && (
        <p role="status" className="mt-4 border-l-[3px] border-primary bg-canvas-soft px-3 py-2.5 text-xs leading-relaxed text-body">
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

const ETIQUETA_AMENAZA: Record<string, string> = {
  inundacion: "Inundación",
  deslizamiento: "Deslizamiento",
  incendio_forestal: "Incendio forestal",
};

function formatearAmenaza(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (ETIQUETA_AMENAZA[key]) return ETIQUETA_AMENAZA[key];
  const limpio = key.replace(/_/g, " ");
  return limpio ? limpio[0].toUpperCase() + limpio.slice(1) : "—";
}

function formatearMillones(cop: number): string {
  if (!Number.isFinite(cop)) return "—";
  const millones = cop / 1_000_000;
  return `$${millones.toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} M`;
}

function formatearFactor(factor: number): string {
  if (!Number.isFinite(factor)) return "—";
  return `${factor.toLocaleString("es-CO", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}×`;
}

function construirGraficoSvg(
  items: { zona: string; prevM: number; emergM: number }[],
): string {
  if (items.length === 0) return "";
  const maxVal = Math.max(...items.flatMap((d) => [d.prevM, d.emergM]), 1);
  // Escala limpia hacia arriba
  const step = maxVal > 2000 ? 1000 : maxVal > 800 ? 500 : maxVal > 300 ? 200 : 100;
  const axisMax = Math.ceil(maxVal / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= axisMax; v += step) ticks.push(v);

  const width = 620;
  const left = 56;
  const right = 58;
  const top = 28;
  const bottom = 30;
  const rowH = 30;
  const plotW = width - left - right;
  const plotH = items.length * rowH;
  const height = top + plotH + bottom;
  const x = (v: number) => left + (v / axisMax) * plotW;

  const grid = ticks
    .map((t) => {
      const tx = x(t).toFixed(1);
      const label = `$${t.toLocaleString("es-CO")} M`;
      return `
        <line x1="${tx}" y1="${top}" x2="${tx}" y2="${top + plotH}" stroke="#E5E7EB" stroke-width="0.75" />
        <text x="${tx}" y="${top + plotH + 15}" text-anchor="middle" font-size="8.5" fill="#525252">${escHtml(label)}</text>`;
    })
    .join("");

  const bars = items
    .map((d, i) => {
      const yBase = top + i * rowH;
      const barH = 9;
      const yPrev = yBase + 4;
      const yEmerg = yPrev + barH + 2;
      const wPrev = Math.max(1, (d.prevM / axisMax) * plotW);
      const wEmerg = Math.max(1, (d.emergM / axisMax) * plotW);
      return `
        <text x="${left - 8}" y="${yBase + 16}" text-anchor="end" font-size="9" font-weight="600" fill="#1A1A1A">${escHtml(d.zona)}</text>
        <rect x="${left}" y="${yPrev}" width="${wPrev.toFixed(1)}" height="${barH}" fill="#1B4965" />
        <text x="${(left + wPrev + 4).toFixed(1)}" y="${yPrev + 7.5}" font-size="8" fill="#1B4965">${escHtml(`$${Math.round(d.prevM).toLocaleString("es-CO")} M`)}</text>
        <rect x="${left}" y="${yEmerg}" width="${wEmerg.toFixed(1)}" height="${barH}" fill="#B85D19" />
        <text x="${(left + wEmerg + 4).toFixed(1)}" y="${yEmerg + 7.5}" font-size="8" fill="#525252">${escHtml(`$${Math.round(d.emergM).toLocaleString("es-CO")} M`)}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="display:block;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" role="img" aria-label="Comparación de costos de prevención frente a emergencia por zona">
    <rect width="${width}" height="${height}" fill="#FFFFFF" />
    <g>
      <rect x="${left}" y="6" width="10" height="7" fill="#1B4965" />
      <text x="${left + 15}" y="12.5" font-size="8.5" fill="#1A1A1A">Prevención</text>
      <rect x="${left + 84}" y="6" width="10" height="7" fill="#B85D19" />
      <text x="${left + 99}" y="12.5" font-size="8.5" fill="#1A1A1A">Emergencia estimada</text>
    </g>
    ${grid}
    <line x1="${left}" y1="${top}" x2="${left}" y2="${top + plotH}" stroke="#525252" stroke-width="0.8" />
    <line x1="${left}" y1="${top + plotH}" x2="${left + plotW}" y2="${top + plotH}" stroke="#525252" stroke-width="0.8" />
    ${bars}
  </svg>`;
}

function construirHtmlPdf(planes: PlanZona[], incluirSinCriticos: boolean): string {
  const ordenados = [...planes]
    .sort((a, b) => a.orden - b.orden)
    .filter((p) => incluirSinCriticos || p.n_criticos > 0);

  const fecha = new Date().toLocaleDateString("es-CO", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const totalZonas = ordenados.length;
  const totalCriticos = ordenados.reduce((acc, p) => acc + p.n_criticos, 0);
  const totalPrevCop = ordenados.reduce((acc, p) => acc + costosZona(p).prevencionCop, 0);
  const totalEmergCop = ordenados.reduce((acc, p) => acc + costosZona(p).emergenciaCop, 0);
  const factorGlobal = totalPrevCop > 0 ? totalEmergCop / totalPrevCop : 0;

  const filas = ordenados
    .map((p) => {
      const c = costosZona(p);
      const criticoClass = p.n_criticos > 0 ? "num strong" : "num muted";
      return `<tr>
        <td class="num">${escHtml(p.orden)}</td>
        <td class="code">${escHtml(p.id_zona)}</td>
        <td>${escHtml(formatearAmenaza(p.tipo_amenaza))}</td>
        <td>${escHtml(ETIQUETA_MEDIDA[p.medida])}</td>
        <td class="${criticoClass}">${escHtml(p.n_criticos.toLocaleString("es-CO"))}</td>
        <td class="num">${escHtml(formatearMillones(c.prevencionCop))}</td>
        <td class="num">${escHtml(formatearMillones(c.emergenciaCop))}</td>
        <td class="num">${escHtml(formatearFactor(c.factor))}</td>
      </tr>`;
    })
    .join("");

  const topGrafico = ordenados.slice(0, 6).map((p) => {
    const c = costosZona(p);
    return {
      zona: p.id_zona,
      prevM: c.prevencionCop / 1_000_000,
      emergM: c.emergenciaCop / 1_000_000,
    };
  });
  const svgGrafico = construirGraficoSvg(topGrafico);
  const alcanceTexto = incluirSinCriticos
    ? "Todas las zonas"
    : "Solo zonas con críticos";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Plan de zonas · Territorio Previene</title>
<style>
  @page {
    size: A4 portrait;
    margin: 20mm 22mm;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #FFFFFF;
    color: #1A1A1A;
    font-family: Georgia, "Liberation Serif", "Times New Roman", serif;
    font-size: 10pt;
    line-height: 1.35;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    max-width: 170mm;
    margin: 0 auto;
    padding: 8px 0;
  }
  header.doc-head {
    border-bottom: 1.2pt solid #1A1A1A;
    padding-bottom: 8pt;
    margin-bottom: 12pt;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12pt;
  }
  h1 {
    font-size: 17pt;
    font-weight: 700;
    line-height: 1.15;
    margin: 0;
    color: #1A1A1A;
  }
  .meta {
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 8pt;
    color: #525252;
    margin: 0;
    white-space: nowrap;
  }
  .summary-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10pt;
    border-bottom: 0.6pt solid #D4D4D4;
    padding: 2pt 0 10pt;
    margin-bottom: 14pt;
  }
  .summary-item .label {
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 7.5pt;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #525252;
    display: block;
    margin-bottom: 2pt;
  }
  .summary-item .value {
    font-size: 13pt;
    font-weight: 700;
    color: #1A1A1A;
    font-variant-numeric: tabular-nums;
  }
  .caption-top {
    font-size: 8.8pt;
    color: #1A1A1A;
    margin: 0 0 5pt;
    break-after: avoid;
  }
  .caption-bottom {
    font-size: 8.4pt;
    color: #525252;
    margin: 4pt 0 0;
  }
  .caption-label {
    font-weight: 700;
    color: #1A1A1A;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 8.5pt;
    font-variant-numeric: tabular-nums;
    border-top: 1.2pt solid #1A1A1A;
    border-bottom: 1.2pt solid #1A1A1A;
  }
  thead th {
    text-align: left;
    font-weight: 600;
    font-size: 7.8pt;
    color: #1A1A1A;
    padding: 5pt;
    border-bottom: 0.6pt solid #1A1A1A;
  }
  thead th.num { text-align: right; }
  tbody td {
    padding: 4.2pt 5pt;
    border-bottom: 0.4pt solid #E5E7EB;
  }
  tbody tr:last-child td { border-bottom: none; }
  tfoot td {
    padding: 5pt;
    border-top: 0.8pt solid #525252;
    font-weight: 700;
  }
  td.num { text-align: right; }
  td.code { font-weight: 600; color: #1B4965; }
  td.strong { font-weight: 600; }
  td.muted { color: #737373; }
  figure.chart-block {
    margin: 14pt 0 0;
    padding: 0;
    break-inside: avoid;
  }
  footer.doc-foot {
    margin-top: 12pt;
    padding-top: 6pt;
    border-top: 0.5pt solid #D4D4D4;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 7.5pt;
    color: #525252;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>
  <div class="page">
    <header class="doc-head">
      <h1>Plan de zonas · Territorio Previene</h1>
      <p class="meta">${escHtml(alcanceTexto)} · ${escHtml(fecha)}</p>
    </header>

    <div class="summary-strip">
      <div class="summary-item">
        <span class="label">Zonas</span>
        <span class="value">${escHtml(totalZonas)}</span>
      </div>
      <div class="summary-item">
        <span class="label">Predios críticos</span>
        <span class="value">${escHtml(totalCriticos.toLocaleString("es-CO"))}</span>
      </div>
      <div class="summary-item">
        <span class="label">Inversión prevención</span>
        <span class="value">${escHtml(formatearMillones(totalPrevCop))}</span>
      </div>
      <div class="summary-item">
        <span class="label">Retorno vs. emergencia</span>
        <span class="value">${escHtml(formatearFactor(factorGlobal))}</span>
      </div>
    </div>

    <p class="caption-top"><span class="caption-label">Tabla 1.</span> Priorización por zona y costos estimados de prevención frente a emergencia (millones de COP).</p>
    <table>
      <thead>
        <tr>
          <th class="num">Orden</th>
          <th>Zona</th>
          <th>Amenaza</th>
          <th>Medida</th>
          <th class="num">Críticos</th>
          <th class="num">Prevención</th>
          <th class="num">Emergencia</th>
          <th class="num">Razón</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
      <tfoot>
        <tr>
          <td colspan="4">Total</td>
          <td class="num">${escHtml(totalCriticos.toLocaleString("es-CO"))}</td>
          <td class="num">${escHtml(formatearMillones(totalPrevCop))}</td>
          <td class="num">${escHtml(formatearMillones(totalEmergCop))}</td>
          <td class="num">${escHtml(formatearFactor(factorGlobal))}</td>
        </tr>
      </tfoot>
    </table>

    ${
      svgGrafico
        ? `<figure class="chart-block">
      ${svgGrafico}
      <figcaption class="caption-bottom">
        <span class="caption-label">Figura 1.</span> Prevención frente a emergencia estimada en las ${escHtml(topGrafico.length)} zonas prioritarias (COP M).
      </figcaption>
    </figure>`
        : ""
    }

    <footer class="doc-foot">
      <span>Razón = costo emergencia / costo prevención</span>
      <span>Datos agregados por zona · Sin datos personales (Ley 1581)</span>
    </footer>
  </div>
</body>
</html>`;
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
          <Button type="button" onClick={descargar}>
            <Icon name={formato === "pdf" ? "print" : "download"} size={18} />
            {formato === "pdf" ? "Imprimir o guardar PDF" : "Descargar CSV"}
          </Button>
        </>
      }
    >
      <div className="space-y-5 text-sm">
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-xs font-semibold text-body">Formato</legend>
          {(
            [
              { id: "pdf", titulo: "PDF ejecutivo", desc: "Para imprimir o guardar desde el navegador" },
              { id: "csv", titulo: "CSV de datos", desc: "Abre en Excel o Sheets" },
            ] as const
          ).map((op) => (
            <label
              key={op.id}
              className={`flex cursor-pointer items-start gap-3 border px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring ${
                formato === op.id ? "border-ink bg-primary-pale/50" : "border-hairline hover:bg-canvas-soft"
              }`}
            >
              <input
                type="radio"
                name="formato"
                checked={formato === op.id}
                onChange={() => setFormato(op.id)}
                className="mt-1 size-4 accent-[#163300]"
              />
              <span>
                <span className="block font-semibold text-ink">{op.titulo}</span>
                <span className="text-xs text-mute">{op.desc}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="flex cursor-pointer items-center gap-3 border border-hairline px-4 py-3 hover:bg-canvas-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring">
          <input
            type="checkbox"
            checked={sinCriticos}
            onChange={(e) => setSinCriticos(e.target.checked)}
            className="size-4 accent-[#163300]"
          />
          <span>
            <span className="block font-semibold text-ink">Incluir zonas sin críticos</span>
            <span className="text-xs text-mute">Desmarca para exportar solo zonas con predios críticos</span>
          </span>
        </label>

        {error && (
          <p role="alert" className="flex items-center gap-1.5 text-negative-deep">
            <Icon name="error" size={16} />
            {error}
          </p>
        )}
      </div>
    </ModalBase>
  );
}
