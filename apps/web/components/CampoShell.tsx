"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { RiskPanel } from "./RiskPanel";
import { BotonMenu } from "./NavPrincipal";
import {
  construirCola,
  ETIQUETA_ESTADO,
  motivoPrioridad,
  siguientePendiente,
  type ItemCola,
} from "@/lib/colaCampo";
import { derivarAlertasBrigada } from "@/lib/campoFiltros";
import { levelColor, levelLabel } from "@/lib/format";
import { estadoGuardado, type EstadoVisita } from "@/lib/visitas";
import { estadoLluvia, type LluviaSnapshot } from "@/lib/lluviaView";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { LluviaBadge } from "./LluviaBadge";
import { RoleWelcomeBanner } from "./RoleWelcomeBanner";

const MapView = dynamic(() => import("./MapView").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-[#F3F4F6] text-xs text-[#6B7280]">
      Cargando mapa…
    </div>
  ),
});

type Tab = "lista" | "mapa" | "visita" | "alertas";
type Filtro = "pendientes" | "criticos" | "sin_acceso" | "visitadas" | "todos";

const FILTROS: { id: Filtro; label: string }[] = [
  { id: "pendientes", label: "Por visitar" },
  { id: "criticos", label: "Críticos" },
  { id: "sin_acceso", label: "Sin acceso" },
  { id: "visitadas", label: "Visitadas" },
  { id: "todos", label: "Todos" },
];

const PASO = 40;

function filtrar(cola: ItemCola[], f: Filtro): ItemCola[] {
  if (f === "pendientes") return cola.filter((c) => c.estado !== "realizada");
  if (f === "criticos") return cola.filter((c) => c.inmueble.nivel === "critico" && c.estado !== "realizada");
  if (f === "sin_acceso") return cola.filter((c) => c.estado === "no_se_pudo");
  if (f === "visitadas") return cola.filter((c) => c.estado === "realizada");
  return cola;
}

const TONO_ESTADO: Record<EstadoVisita, string> = {
  pendiente: "bg-[#F3F4F6] text-[#374151]",
  realizada: "bg-[#DCFCE7] text-[#166534]",
  no_se_pudo: "bg-[#FEF0C7] text-[#B54708]",
};

function Icono({ id }: { id: Tab }) {
  const p = {
    width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
  };
  if (id === "lista") return <svg {...p}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>;
  if (id === "mapa") return <svg {...p}><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></svg>;
  if (id === "visita") return <svg {...p}><path d="M9 3h6v4H9zM7 5H5v16h14V5h-2" /><path d="M9 13l2 2 4-4" /></svg>;
  return <svg {...p}><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>;
}

function TarjetaPredio({ item, activo, onAbrir }: { item: ItemCola; activo: boolean; onAbrir: () => void }) {
  const i = item.inmueble;
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-current={activo ? "true" : undefined}
      className={`campo-tarjeta w-full rounded-xl border bg-white px-4 py-3 text-left ${
        activo ? "border-[#0F3D3A] shadow-[inset_3px_0_0_#0F3D3A]" : "border-[#E5E7EB]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#111827]">{i.id_inmueble}</p>
          <p className="truncate text-xs text-[#6B7280]">
            {i.barrio} · {i.id_zona}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONO_ESTADO[item.estado]}`}>
          {ETIQUETA_ESTADO[item.estado]}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className="flex items-center gap-1.5 font-semibold" style={{ color: levelColor(i.nivel) }}>
          <span className="h-2 w-2 rounded-full" style={{ background: levelColor(i.nivel) }} />
          {levelLabel(i.nivel)} · {i.puntaje}
        </span>
        <span className="truncate text-[#6B7280]">{motivoPrioridad(item)}</span>
      </div>
    </button>
  );
}

export function CampoShell({
  geojson,
  inmuebles,
  planes,
  planByZona,
  lluvia,
  error,
  onAbrirMenu,
}: {
  geojson: FeatureCollection | null;
  inmuebles: RiesgoInmueble[];
  planes: PlanZona[];
  planByZona: Record<string, PlanZona>;
  lluvia: LluviaSnapshot | null;
  error?: string;
  onAbrirMenu: () => void;
}) {
  const [tab, setTab] = useState<Tab>("lista");
  const [filtro, setFiltro] = useState<Filtro>("pendientes");
  const [limite, setLimite] = useState(PASO);
  const [seleccion, setSeleccion] = useState<SelectionContext | null>(null);
  const [estados, setEstados] = useState<Record<string, EstadoVisita>>({});
  const [confirmadas, setConfirmadas] = useState<Record<string, boolean>>({});

  // Los estados viven en el dispositivo (lib/visitas.ts); se releen al guardar una visita.
  const releerEstados = useCallback(() => {
    const next: Record<string, EstadoVisita> = {};
    for (const i of inmuebles) {
      if (i.nivel === "critico" || i.nivel === "alto") next[i.id_inmueble] = estadoGuardado(i.id_inmueble);
    }
    setEstados(next);
  }, [inmuebles]);
  useEffect(releerEstados, [releerEstados]);

  const cola = useMemo(() => construirCola(inmuebles, planByZona, estados), [inmuebles, planByZona, estados]);
  const visibles = useMemo(() => filtrar(cola, filtro), [cola, filtro]);
  const alertas = useMemo(() => derivarAlertasBrigada(planes), [planes]);
  const pendientes = cola.filter((c) => c.estado !== "realizada").length;
  const hechas = cola.length - pendientes;
  const criticosSinVisita = cola.filter((c) => c.inmueble.nivel === "critico" && c.estado !== "realizada").length;
  const idActivo = seleccion?.id_inmueble;
  const siguiente = siguientePendiente(cola, idActivo);
  // El mapa muestra solo lo que hay que atender: la cola con el filtro activo, no todo el territorio.
  const puntosMapa = useMemo(() => visibles.map((c) => c.inmueble), [visibles]);

  function abrirVisita(i: RiesgoInmueble, irATab = true) {
    setSeleccion({ kind: "inmueble", id_zona: i.id_zona, id_inmueble: i.id_inmueble, plan: planByZona[i.id_zona], inmueble: i });
    if (irATab) setTab("visita");
  }

  const tabsMovil: { id: Tab; label: string }[] = [
    { id: "lista", label: "Lista" },
    { id: "mapa", label: "Mapa" },
    { id: "visita", label: "Visita" },
    { id: "alertas", label: "Alertas" },
  ];

  const lista = (
    <div className="space-y-3 p-4 lg:p-6">
      {alertas[0] && (
        <button
          type="button"
          onClick={() => setTab("alertas")}
          className="campo-tarjeta flex w-full items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-left text-xs"
        >
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#DC2626]" />
          <span className="min-w-0">
            <span className="block font-semibold text-[#991B1B]">
              Zona {alertas[0].id_zona}: {alertas[0].n_criticos} críticos · prioridad {alertas[0].orden}
            </span>
            <span className="text-[#B91C1C]">
              {alertas.length} zonas con alerta de brigada. Ver alertas
            </span>
          </span>
        </button>
      )}

      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-[#E5E7EB] px-2 py-2.5">
          <dt className="text-[11px] text-[#6B7280]">Por visitar</dt>
          <dd className="text-lg font-bold tabular-nums text-[#111827]">{pendientes}</dd>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] px-2 py-2.5">
          <dt className="text-[11px] text-[#6B7280]">Críticos</dt>
          <dd className="text-lg font-bold tabular-nums text-[#DC2626]">{criticosSinVisita}</dd>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] px-2 py-2.5">
          <dt className="text-[11px] text-[#6B7280]">Visitados</dt>
          <dd className="text-lg font-bold tabular-nums text-[#111827]">{hechas}</dd>
        </div>
      </dl>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Filtrar la cola">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFiltro(f.id);
              setLimite(PASO);
            }}
            aria-pressed={filtro === f.id}
            className={`campo-tarjeta shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
              filtro === f.id ? "bg-[#0F3D3A] text-white" : "bg-[#F3F4F6] text-[#374151]"
            }`}
          >
            {f.label} ({filtrar(cola, f.id).length})
          </button>
        ))}
      </div>

      <p className="text-[11px] text-[#6B7280]">
        Orden: zona según el plan, críticos primero y más personas vulnerables primero.
      </p>

      <ul className="space-y-2">
        {visibles.slice(0, limite).map((c) => (
          <li key={c.inmueble.id_inmueble}>
            <TarjetaPredio item={c} activo={c.inmueble.id_inmueble === idActivo} onAbrir={() => abrirVisita(c.inmueble)} />
          </li>
        ))}
      </ul>
      {visibles.length === 0 && (
        <p className="rounded-xl bg-[#F9FAFB] px-4 py-8 text-center text-sm text-[#6B7280]">
          {filtro === "visitadas"
            ? "Todavía no has marcado visitas en este dispositivo."
            : "No hay predios con este filtro."}
        </p>
      )}
      {visibles.length > limite && (
        <button
          type="button"
          onClick={() => setLimite((l) => l + PASO)}
          className="campo-tarjeta w-full rounded-xl border border-[#E5E7EB] py-2.5 text-xs font-semibold text-[#374151]"
        >
          Mostrar {Math.min(PASO, visibles.length - limite)} más de {visibles.length - limite}
        </button>
      )}
    </div>
  );

  const mapa = (
    <div className="relative isolate h-full min-h-[60dvh]">
      {geojson ? (
        <MapView
          role="campo"
          geojson={geojson}
          inmuebles={puntosMapa}
          planByZona={planByZona}
          onSelect={(ctx) => (ctx.inmueble ? abrirVisita(ctx.inmueble, false) : setSeleccion(ctx))}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">Preparando capas…</div>
      )}
      <p className="absolute right-3 top-3 z-[500] rounded-lg bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-[#374151] shadow">
        {puntosMapa.length} predios · {FILTROS.find((f) => f.id === filtro)?.label}
      </p>
      {seleccion?.inmueble && (
        <div className="absolute inset-x-3 bottom-3 z-[500] flex items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-lg lg:hidden">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111827]">{seleccion.inmueble.id_inmueble}</p>
            <p className="truncate text-xs text-[#6B7280]">
              {levelLabel(seleccion.inmueble.nivel)} · {seleccion.inmueble.puntaje} · {seleccion.inmueble.barrio}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab("visita")}
            className="shrink-0 rounded-lg bg-[#0F3D3A] px-3 py-2 text-xs font-semibold text-white"
          >
            Abrir visita
          </button>
        </div>
      )}
    </div>
  );

  const alertasVista = (
    <ul className="space-y-2 p-4 lg:p-6">
      {alertas.map((a) => (
        <li key={a.id} className="rounded-xl border border-[#E5E7EB] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#111827]">Zona {a.id_zona}</p>
              <p className="text-xs capitalize text-[#6B7280]">
                {a.tipo_amenaza.replace(/_/g, " ")} · {a.medida} · prioridad {a.orden}
              </p>
            </div>
            <span className="rounded-full bg-[#FEE4E2] px-2 py-0.5 text-[11px] font-semibold text-[#B42318]">
              {a.n_criticos} críticos
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setSeleccion({ kind: "zona", id_zona: a.id_zona, plan: planByZona[a.id_zona] });
                setTab("mapa");
              }}
              className="campo-tarjeta flex-1 rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs font-semibold text-[#111827]"
            >
              Ver en mapa
            </button>
            <button
              type="button"
              onClick={() => setConfirmadas((p) => ({ ...p, [a.id]: !p[a.id] }))}
              aria-pressed={!!confirmadas[a.id]}
              className={`campo-tarjeta flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                confirmadas[a.id] ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#111827] text-white"
              }`}
            >
              {confirmadas[a.id] ? "En terreno" : "Confirmar en terreno"}
            </button>
          </div>
        </li>
      ))}
      {alertas.length === 0 && (
        <li className="py-8 text-center text-sm text-[#6B7280]">No hay zonas con alerta de brigada.</li>
      )}
    </ul>
  );

  const visita = seleccion ? (
    <div className="flex h-full flex-col">
      {siguiente && (
        <button
          type="button"
          onClick={() => abrirVisita(siguiente.inmueble)}
          className="campo-tarjeta flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-left text-xs"
        >
          <span className="text-[#6B7280]">
            Siguiente en la cola: <strong className="text-[#111827]">{siguiente.inmueble.id_inmueble}</strong>
          </span>
          <span className="font-semibold text-[#0F3D3A]">Ir</span>
        </button>
      )}
      <div className="min-h-0 flex-1">
        <RiskPanel
          key={seleccion.id_inmueble ?? seleccion.id_zona}
          role="campo"
          selection={seleccion}
          inmuebles={inmuebles}
          planByZona={planByZona}
          onSelect={(s) => (s.inmueble ? abrirVisita(s.inmueble) : setSeleccion(s))}
          onVisitaChange={releerEstados}
        />
      </div>
    </div>
  ) : (
    <div className="flex h-full flex-col items-start justify-center gap-3 p-6">
      <p className="text-base font-semibold text-[#111827]">Ninguna visita abierta</p>
      <p className="text-sm text-[#6B7280]">
        Elige un predio de la lista o del mapa para ver su ficha, el checklist y pedirle a QVAC qué verificar.
      </p>
      {cola[0] && (
        <button
          type="button"
          onClick={() => abrirVisita(siguiente?.inmueble ?? cola[0].inmueble)}
          className="rounded-lg bg-[#0F3D3A] px-4 py-2.5 text-sm font-semibold text-white"
        >
          Empezar por {(siguiente ?? cola[0]).inmueble.id_inmueble}
        </button>
      )}
    </div>
  );

  const principal = tab === "mapa" ? mapa : tab === "alertas" ? alertasVista : lista;

  return (
    <div className="flex h-dvh flex-col bg-white text-[#111827] [font-family:var(--font-inter),system-ui,sans-serif]">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-3 lg:h-[64px] lg:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <BotonMenu onClick={onAbrirMenu} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Campo</p>
            <p className="truncate text-[11px] text-[#6B7280]">
              {pendientes} por visitar · {criticosSinVisita} críticos
            </p>
          </div>
          <LluviaBadge
            estado={estadoLluvia(
              lluvia,
              seleccion?.id_zona ?? visibles[0]?.inmueble.id_zona ?? "",
            )}
          />
        </div>
        <nav className="hidden items-center gap-5 lg:flex" aria-label="Secciones de campo">
          {tabsMovil
            .filter((t) => t.id !== "visita")
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id || (tab === "visita" && t.id === "lista") ? "page" : undefined}
                className={`text-[13px] ${
                  tab === t.id || (tab === "visita" && t.id === "lista")
                    ? "font-semibold text-[#111827]"
                    : "text-[#6B7280] hover:text-[#111827]"
                }`}
              >
                {t.label}
              </button>
            ))}
        </nav>
      </header>

      <RoleWelcomeBanner role="campo" />

      {error && <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{error}</div>}

      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_440px]">
        {/* Móvil: una pestaña a la vez. Escritorio: lista/mapa/alertas + la visita siempre a la derecha. */}
        <section className={`min-h-0 overflow-y-auto pb-[64px] lg:block lg:pb-0 ${tab === "visita" ? "hidden" : ""}`}>
          {tab === "visita" ? lista : principal}
        </section>
        <aside
          className={`min-h-0 overflow-y-auto pb-[64px] lg:block lg:border-l lg:border-[#E5E7EB] lg:pb-0 ${
            tab === "visita" ? "" : "hidden"
          }`}
        >
          {visita}
        </aside>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[64px] border-t border-[#E5E7EB] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Secciones de campo"
      >
        {tabsMovil.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={`campo-tarjeta relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              tab === t.id ? "text-[#0F3D3A]" : "text-[#9CA3AF]"
            }`}
          >
            <Icono id={t.id} />
            {t.label}
            {t.id === "visita" && idActivo && (
              <span className="absolute right-[calc(50%-18px)] top-2 h-2 w-2 rounded-full bg-[#0F3D3A]" aria-hidden />
            )}
            {t.id === "alertas" && alertas.length > 0 && (
              <span className="absolute right-[calc(50%-20px)] top-1.5 rounded-full bg-[#DC2626] px-1 text-[9px] font-bold leading-4 text-white">
                {alertas.length}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
