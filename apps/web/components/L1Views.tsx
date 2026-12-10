"use client";

import { useMemo, useState } from "react";
import type { PlanZona, RiesgoInmueble } from "@/lib/types";
import { levelColor } from "@/lib/format";
import { CANALES_OFICIALES_VERIFICADOS } from "@/lib/familiasView";
import type { EstadoLluvia } from "@/lib/lluviaView";
import { LluviaBadge } from "./LluviaBadge";
import {
  contarFiltros,
  copCorto,
  costosZona,
  ETIQUETA_MEDIDA,
  filtrarPlanes,
  nivelZona,
  type AlertaL1,
  type FiltroPlan,
} from "@/lib/l1Ui";
import {
  detalleLluvia,
  etiquetaSenal,
  nivelSenal,
  type NivelSenal,
  type SenalZona,
  type SenalesTerritorio,
} from "@/lib/senales";

/* ------------------------------------------------------------------ */
/* Átomos                                                              */
/* ------------------------------------------------------------------ */

export function NivelPill({ nivel }: { nivel: string }) {
  const color =
    nivel === "Crítico" || nivel === "critica" || nivel === "Crítica"
      ? "#DC2626"
      : nivel === "Alto" || nivel === "alta"
        ? "#EA580C"
        : "#CA8A04";
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ color, backgroundColor: `${color}14` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {nivel}
    </span>
  );
}

const TONO_SENAL: Record<NivelSenal, { fg: string; bg: string }> = {
  alerta: { fg: "#B42318", bg: "#FEE4E2" },
  vigilancia: { fg: "#B54708", bg: "#FEF0C7" },
  normal: { fg: "#3F6212", bg: "#ECFCCB" },
  sin_dato: { fg: "#6B7280", bg: "#F3F4F6" },
};

/** Badge del estado de señales (lluvia vs umbral, incidentes) de una zona. */
export function SenalBadge({ senal }: { senal: SenalZona | undefined }) {
  const t = TONO_SENAL[nivelSenal(senal)];
  const detalle = detalleLluvia(senal);
  return (
    <span
      className="inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium"
      style={{ color: t.fg, backgroundColor: t.bg }}
      title={detalle ?? undefined}
    >
      {etiquetaSenal(senal)}
    </span>
  );
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3">
      <p className="text-[11px] text-[#6B7280]">{label}</p>
      <p className="mt-1 text-xl font-semibold text-[#111827]">{value}</p>
      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">{hint}</p>
    </div>
  );
}

function FiltroBoton({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
        activo
          ? "bg-[#111827] text-white"
          : "border border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB]"
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Mini mapa de predios (proyección real de lat/lon de la zona)        */
/* ------------------------------------------------------------------ */

function MiniMapa({
  predios,
  resaltadoId,
}: {
  predios: RiesgoInmueble[];
  resaltadoId?: string;
}) {
  const W = 416;
  const H = 192;
  const P = 18;
  const pts = predios.slice(0, 80);
  if (!pts.length) {
    return <div className="h-48 rounded-md border border-[#E5E7EB] bg-[#F9FAFB]" />;
  }
  const lats = pts.map((p) => p.latitud);
  const lons = pts.map((p) => p.longitud);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const sx = (lon: number) =>
    maxLon === minLon ? W / 2 : P + ((lon - minLon) / (maxLon - minLon)) * (W - 2 * P);
  const sy = (lat: number) =>
    maxLat === minLat ? H / 2 : P + ((maxLat - lat) / (maxLat - minLat)) * (H - 2 * P);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-48 w-full rounded-md border border-[#E5E7EB] bg-[#F9FAFB]"
      role="img"
      aria-label="Mapa de predios de la zona seleccionada"
    >
      <path
        d={`M0 ${H / 4}H${W}M0 ${H / 2}H${W}M0 ${(3 * H) / 4}H${W}M${W / 4} 0V${H}M${W / 2} 0V${H}M${(3 * W) / 4} 0V${H}`}
        stroke="#E5E7EB"
        strokeWidth={1}
        fill="none"
      />
      {pts.map((p) => {
        const destacado = p.id_inmueble === resaltadoId;
        return (
          <circle
            key={p.id_inmueble}
            cx={sx(p.longitud)}
            cy={sy(p.latitud)}
            r={destacado ? 6 : 3.5}
            fill={levelColor(p.nivel)}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de zona (panel derecho desktop / ficha móvil)               */
/* ------------------------------------------------------------------ */

export function DetalleZona({
  plan,
  inmuebles,
  asignada,
  tieneAlerta,
  lluvia,
  onAsignar,
  onVerAlerta,
  senal,
  onPreguntarQvac,
}: {
  plan: PlanZona;
  inmuebles: RiesgoInmueble[];
  asignada: boolean;
  tieneAlerta: boolean;
  lluvia: EstadoLluvia;
  onAsignar: () => void;
  onVerAlerta: () => void;
  senal?: SenalZona;
  /** Abre QVAC (actor prevencion) con el contexto de esta zona. */
  onPreguntarQvac?: () => void;
}) {
  const c = costosZona(plan);
  const predios = useMemo(
    () =>
      inmuebles
        .filter((i) => i.id_zona === plan.id_zona)
        .sort((a, b) => b.puntaje - a.puntaje),
    [inmuebles, plan.id_zona],
  );
  const top = predios[0];
  const nivel = nivelZona(plan);

  return (
    <div className="flex flex-col gap-5 p-5 lg:p-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
            Predio prioritario · {plan.id_zona}
          </p>
          <LluviaBadge estado={lluvia} />
        </div>
        <p className="mt-1 text-lg font-semibold text-[#111827]">
          {top?.id_inmueble ?? plan.id_zona}
        </p>
        <p className="text-xs text-[#6B7280]">
          {top
            ? `${top.barrio} · ${top.localidad} · ${plan.tipo_amenaza}`
            : `${plan.tipo_amenaza} · ${plan.n_inmuebles} predios`}
        </p>
      </div>

      <MiniMapa predios={predios} resaltadoId={top?.id_inmueble} />

      <div className="flex items-end justify-between gap-4">
        <div className="flex items-end gap-1">
          <span className="text-[38px] font-semibold leading-none text-[#111827]">
            {Math.round(top?.puntaje ?? plan.puntaje_promedio)}
          </span>
          <span className="pb-1 text-lg text-[#9CA3AF]">/ 100</span>
        </div>
        <div className="text-right">
          <NivelPill nivel={top?.nivel === "critico" ? "Crítico" : nivel} />
          <p className="mt-1 text-[11px] text-[#6B7280]">
            {plan.n_criticos} críticos en la zona
          </p>
        </div>
      </div>

      <dl className="divide-y divide-[#F3F4F6] rounded-md border border-[#E5E7EB] text-xs">
        <div className="flex justify-between gap-4 px-3 py-2">
          <dt className="text-[#6B7280]">Factores principales</dt>
          <dd className="text-right font-medium text-[#111827]">
            {top?.factores_top || "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-4 px-3 py-2">
          <dt className="text-[#6B7280]">Personas · hogares</dt>
          <dd className="font-medium text-[#111827]">
            {plan.n_personas} · {plan.n_hogares}
          </dd>
        </div>
        <div className="flex justify-between gap-4 px-3 py-2">
          <dt className="text-[#6B7280]">Medida del plan</dt>
          <dd className="font-medium text-[#111827]">
            {ETIQUETA_MEDIDA[plan.medida]} · prioridad {plan.orden}
          </dd>
        </div>
        <div className="flex justify-between gap-4 px-3 py-2">
          <dt className="text-[#6B7280]">Meta de reducción</dt>
          <dd className="font-medium text-[#111827]">
            {plan.meta_reduccion_criticos} críticos menos
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-3 py-2">
          <dt className="text-[#6B7280]">Señal</dt>
          <dd className="text-right">
            <SenalBadge senal={senal} />
            {detalleLluvia(senal) && (
              <p className="mt-0.5 text-[11px] text-[#6B7280]">{detalleLluvia(senal)}</p>
            )}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
          <span>Prevención vs emergencia</span>
          <span>
            Ahorro estimado <strong className="text-[#111827]">x{c.factor}</strong>
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-[#D1D5DB]">
          <div
            className="h-full rounded-full bg-[#111827]"
            style={{ width: `${c.pctPrevencion}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="font-medium text-[#111827]">{copCorto(c.prevencionCop)} prevención</span>
          <span className="font-medium text-[#DC2626]">{copCorto(c.emergenciaCop)} emergencia</span>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[#6B7280] line-clamp-3">
        {plan.justificacion}
      </p>

      {onPreguntarQvac && (
        <button
          type="button"
          onClick={onPreguntarQvac}
          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-md border border-[#111827] bg-white px-4 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
          Explicar esta zona con QVAC
        </button>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAsignar}
          disabled={asignada}
          className="h-[42px] flex-1 rounded-md bg-[#111827] px-4 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:bg-[#374151]"
        >
          {asignada ? "Asignada a Campo" : "Asignar a Campo"}
        </button>
        <button
          type="button"
          onClick={onVerAlerta}
          disabled={!tieneAlerta}
          className="h-[42px] flex-1 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] disabled:text-[#9CA3AF]"
        >
          Ver alerta
        </button>
      </div>
      {asignada && (
        <p className="text-[11px] text-[#6B7280]">
          Asignación registrada en esta sesión. La brigada la verá en Mapa de campo cuando el
          backend esté conectado.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista Prevención: zonas del plan (tabla desktop, tarjetas móvil)     */
/* ------------------------------------------------------------------ */

export function L1PrevencionView({
  planes,
  selectedZonaId,
  asignadas,
  senales,
  onSelect,
}: {
  planes: PlanZona[];
  selectedZonaId?: string | null;
  asignadas: Set<string>;
  /** Señales del worker por zona (/api/senales); null mientras cargan o si no hay. */
  senales?: SenalesTerritorio | null;
  onSelect: (plan: PlanZona) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroPlan>("todos");
  const [query, setQuery] = useState("");
  const conteos = contarFiltros(planes);
  const filas = filtrarPlanes(planes, filtro, query);

  const FILTROS: { id: FiltroPlan; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "criticos", label: "Críticos" },
    { id: "mitigacion", label: "Mitigación" },
    { id: "vigilancia", label: "Vigilancia" },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-3 border-b border-[#E5E7EB] px-4 py-3 lg:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar zona, amenaza o medida..."
            aria-label="Buscar zona"
            className="h-[38px] w-full rounded-md border border-[#D1D5DB] px-3 text-xs text-[#111827] outline-none placeholder:text-[#9CA3AF] focus:border-[#111827] lg:max-w-[300px]"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {FILTROS.map((f) => (
            <FiltroBoton
              key={f.id}
              activo={filtro === f.id}
              onClick={() => setFiltro(f.id)}
            >
              {f.label} ({conteos[f.id]})
            </FiltroBoton>
          ))}
        </div>
      </div>

      {/* Tabla desktop/tablet */}
      <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
              <th className="py-2.5 pl-4 pr-1 text-right font-medium" title="Orden de intervención del plan">Orden</th>
              <th className="px-2 py-2.5 font-medium">Zona</th>
              <th className="px-2 py-2.5 font-medium" title="Nivel de la zona y puntaje promedio (ponderado-v1)">Nivel · score</th>
              <th className="px-2 py-2.5 font-medium">Medida</th>
              <th className="px-2 py-2.5 text-right font-medium" title="Reubicar + mitigar + visitas">Costo plan</th>
              <th className="px-2 py-2.5 text-right font-medium" title="Críticos + altos × 135 M: techo, no predicción">No actuar</th>
              <th className="px-4 py-2.5 font-medium">Señal</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((p, i) => {
              const activa = selectedZonaId === p.id_zona;
              return (
                <tr
                  key={p.id_zona}
                  onClick={() => onSelect(p)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(p);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={activa}
                  className={`l1-fila cursor-pointer border-b border-[#F3F4F6] align-middle transition ${
                    activa
                      ? "bg-[#F3F4F6] shadow-[inset_3px_0_0_#111827]"
                      : i % 2 === 0
                        ? "bg-[#F7F8F9] hover:bg-[#F3F4F6]"
                        : "bg-white hover:bg-[#F9FAFB]"
                  }`}
                >
                  <td className="h-[58px] py-3 pl-4 pr-1 text-right text-sm font-semibold tabular-nums text-[#111827]">
                    {p.orden}
                  </td>
                  <td className="px-2 py-3">
                    <p className="font-semibold text-[#111827]">{p.id_zona}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {p.tipo_amenaza.replace(/_/g, " ")}
                      {asignadas.has(p.id_zona) && " · asignada a Campo"}
                    </p>
                  </td>
                  <td className="px-2 py-3">
                    <NivelPill nivel={nivelZona(p)} />
                    <p className="mt-0.5 text-[11px] tabular-nums text-[#6B7280]">
                      {p.puntaje_promedio.toLocaleString("es-CO")} · {p.n_criticos} críticos
                    </p>
                  </td>
                  <td className="px-2 py-3 font-medium text-[#111827]">{ETIQUETA_MEDIDA[p.medida]}</td>
                  <td className="px-2 py-3 text-right font-medium tabular-nums text-[#111827]">
                    {copCorto(p.costo_plan_cop ?? costosZona(p).prevencionCop)}
                  </td>
                  <td className="px-2 py-3 text-right font-medium tabular-nums text-[#B42318]">
                    {p.costo_no_actuar_cop ? copCorto(p.costo_no_actuar_cop) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {senales ? <SenalBadge senal={senales.zonas[p.id_zona]} /> : <span className="text-[#9CA3AF]">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filas.length && (
          <p className="px-6 py-10 text-center text-xs text-[#6B7280]">
            Ninguna zona coincide con la búsqueda o filtro.
          </p>
        )}
      </div>

      {/* Tarjetas móvil */}
      <ul className="space-y-2 p-4 md:hidden">
        {filas.map((p) => {
          const c = costosZona(p);
          const activa = selectedZonaId === p.id_zona;
          return (
            <li key={p.id_zona}>
              <button
                type="button"
                onClick={() => onSelect(p)}
                aria-pressed={activa}
                className={`w-full rounded-lg border px-4 py-3 text-left transition ${
                  activa ? "border-[#111827] bg-[#F9FAFB]" : "border-[#E5E7EB] bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">{p.id_zona}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {p.tipo_amenaza} · {ETIQUETA_MEDIDA[p.medida]}
                    </p>
                  </div>
                  <NivelPill nivel={nivelZona(p)} />
                </div>
                <p className="mt-2 text-xs text-[#374151]">
                  Orden {p.orden} · score {p.puntaje_promedio.toLocaleString("es-CO")} · plan{" "}
                  {copCorto(p.costo_plan_cop ?? c.prevencionCop)} · no actuar{" "}
                  {p.costo_no_actuar_cop ? copCorto(p.costo_no_actuar_cop) : "—"}
                </p>
                {senales && (
                  <div className="mt-1.5">
                    <SenalBadge senal={senales.zonas[p.id_zona]} />
                  </div>
                )}
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  {p.n_criticos} críticos · {p.n_hogares} hogares · {p.n_personas} personas
                </p>
              </button>
            </li>
          );
        })}
        {!filas.length && (
          <li className="py-10 text-center text-xs text-[#6B7280]">
            Ninguna zona coincide con la búsqueda o filtro.
          </li>
        )}
      </ul>

      <p className="mt-auto border-t border-[#F3F4F6] px-4 py-3 text-[11px] text-[#6B7280] lg:px-6">
        Mostrando {filas.length} de {planes.length} zonas · ordenado por prioridad del plan
        {senales?.generado_en && (
          <>
            {" "}· lluvia IDEAM {senales.tiempo_real ? "en tiempo real" : `con ${Math.round(senales.retraso_horas ?? 0)} h de retraso`}
          </>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista Alertas: centro de alertas (tabla desktop, tarjetas móvil)    */
/* ------------------------------------------------------------------ */

export function L1AlertasView({
  alertas,
  selectedId,
  onSelect,
  onNueva,
}: {
  alertas: AlertaL1[];
  selectedId?: string | null;
  onSelect: (alerta: AlertaL1) => void;
  onNueva: () => void;
}) {
  const hogares = alertas.reduce((acc, a) => acc + a.n_hogares, 0);
  const personas = alertas.reduce((acc, a) => acc + a.n_personas, 0);

  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-4 border-b border-[#E5E7EB] px-4 py-4 lg:px-6">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard label="Alertas activas" value={String(alertas.length)} hint="Desde el plan y envíos de esta sesión" />
          <KpiCard label="Hogares en alerta" value={hogares.toLocaleString("es-CO")} hint={`${personas.toLocaleString("es-CO")} personas`} />
          <KpiCard label="Canales oficiales" value={String(CANALES_OFICIALES_VERIFICADOS.length)} hint="Línea 123, UNGRD, Cruz Roja…" />
          <KpiCard label="Zonas con crítico" value={String(alertas.filter((a) => a.origen === "plan").length)} hint="Según el plan de zonas" />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onNueva}
            className="h-[38px] rounded-md bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]"
          >
            + Nueva alerta
          </button>
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
              <th className="px-6 py-2.5 font-medium">Alerta</th>
              <th className="px-3 py-2.5 font-medium">Amenaza</th>
              <th className="px-3 py-2.5 font-medium">Nivel</th>
              <th className="px-3 py-2.5 text-right font-medium">Afectación</th>
              <th className="px-3 py-2.5 font-medium">Canal / estado</th>
              <th className="px-6 py-2.5 font-medium">Origen</th>
            </tr>
          </thead>
          <tbody>
            {alertas.map((a, i) => {
              const activa = selectedId === a.id;
              return (
                <tr
                  key={a.id}
                  onClick={() => onSelect(a)}
                  aria-selected={activa}
                  className={`cursor-pointer border-b border-[#F3F4F6] transition ${
                    activa
                      ? "bg-[#F3F4F6] shadow-[inset_3px_0_0_#111827]"
                      : i % 2 === 0
                        ? "bg-[#F7F8F9] hover:bg-[#F3F4F6]"
                        : "bg-white hover:bg-[#F9FAFB]"
                  }`}
                >
                  <td className="h-[62px] px-6 py-3">
                    <p className="font-semibold text-[#111827]">{a.id}</p>
                    <p className="text-[11px] text-[#6B7280]">Zona {a.id_zona}</p>
                  </td>
                  <td className="px-3 py-3 text-[#374151]">{a.tipo_amenaza}</td>
                  <td className="px-3 py-3">
                    <NivelPill nivel={a.nivel === "critica" ? "Crítica" : "Alta"} />
                  </td>
                  <td className="px-3 py-3 text-right text-[#374151]">
                    {a.n_hogares} hogares · {a.n_personas} pers.
                  </td>
                  <td className="px-3 py-3 text-[#374151]">{a.canal}</td>
                  <td className="px-6 py-3 text-[#6B7280]">
                    {a.origen === "plan" ? "Plan de zona" : "Envío manual"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 p-4 md:hidden">
        {alertas.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onSelect(a)}
              aria-pressed={selectedId === a.id}
              className={`w-full rounded-lg border px-4 py-3 text-left ${
                selectedId === a.id ? "border-[#111827] bg-[#F9FAFB]" : "border-[#E5E7EB] bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#111827]">{a.id}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Zona {a.id_zona} · {a.tipo_amenaza}
                  </p>
                </div>
                <NivelPill nivel={a.nivel === "critica" ? "Crítica" : "Alta"} />
              </div>
              <p className="mt-2 text-xs text-[#374151]">{a.canal}</p>
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-auto border-t border-[#F3F4F6] px-4 py-3 text-[11px] text-[#6B7280] lg:px-6">
        {alertas.length} alertas · mensajes sin datos personales ni coordenadas
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de alerta (panel derecho / hoja móvil)                       */
/* ------------------------------------------------------------------ */

export function AlertaDetalle({
  alerta,
  plan,
  onVerZona,
  onVerPlan,
}: {
  alerta: AlertaL1;
  plan?: PlanZona;
  onVerZona: () => void;
  onVerPlan: () => void;
}) {
  return (
    <div className="flex flex-col gap-5 p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
            Detalle de alerta
          </p>
          <p className="mt-1 text-lg font-semibold text-[#111827]">{alerta.id}</p>
          <p className="text-xs text-[#6B7280]">
            Zona {alerta.id_zona} · {alerta.tipo_amenaza}
          </p>
        </div>
        <NivelPill nivel={alerta.nivel === "critica" ? "Crítica" : "Alta"} />
      </div>

      <dl className="divide-y divide-[#F3F4F6] rounded-md border border-[#E5E7EB] text-xs">
        <div className="flex justify-between px-3 py-2">
          <dt className="text-[#6B7280]">Hogares / personas</dt>
          <dd className="font-medium text-[#111827]">
            {alerta.n_hogares} · {alerta.n_personas}
          </dd>
        </div>
        <div className="flex justify-between px-3 py-2">
          <dt className="text-[#6B7280]">Canal</dt>
          <dd className="font-medium text-[#111827]">{alerta.canal}</dd>
        </div>
        <div className="flex justify-between px-3 py-2">
          <dt className="text-[#6B7280]">Origen</dt>
          <dd className="font-medium text-[#111827]">
            {alerta.origen === "plan" ? "Plan de zona" : "Envío manual"}
          </dd>
        </div>
      </dl>

      <div className="rounded-md bg-[#F9FAFB] p-4">
        <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
          Mensaje enviado
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#111827]">{alerta.mensaje}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onVerZona}
          className="h-[42px] flex-1 rounded-md bg-[#111827] px-4 text-xs font-semibold text-white hover:bg-[#1F2937]"
        >
          Ver zona en mapa
        </button>
        <button
          type="button"
          onClick={onVerPlan}
          disabled={!plan}
          className="h-[42px] flex-1 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] disabled:text-[#9CA3AF]"
        >
          Ver plan de zona
        </button>
      </div>
    </div>
  );
}