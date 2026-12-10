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
import { levelColor, levelLabel, nombreAmenaza } from "@/lib/format";
import { estadoGuardado, type EstadoVisita } from "@/lib/visitas";
import { estadoLluvia, type LluviaSnapshot } from "@/lib/lluviaView";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { LluviaBadge } from "./LluviaBadge";
import { RoleWelcomeBanner } from "./RoleWelcomeBanner";
import { Icon } from "./Icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MapView = dynamic(() => import("./MapView").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-canvas-soft text-xs text-mute">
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

const TONO_ESTADO: Record<EstadoVisita, { variant: "secondary" | "default" | "warning"; icono: string }> = {
  pendiente: { variant: "secondary", icono: "schedule" },
  realizada: { variant: "default", icono: "check" },
  no_se_pudo: { variant: "warning", icono: "do_not_disturb_on" },
};

const ICONO_TAB: Record<Tab, string> = {
  lista: "format_list_bulleted",
  mapa: "map",
  visita: "assignment_turned_in",
  alertas: "notifications",
};

function TarjetaPredio({ item, activo, onAbrir }: { item: ItemCola; activo: boolean; onAbrir: () => void }) {
  const i = item.inmueble;
  const tono = TONO_ESTADO[item.estado];
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-current={activo ? "true" : undefined}
      className={`w-full border bg-canvas px-4 py-3 text-left transition-colors hover:border-hairline-strong ${
        activo ? "border-ink shadow-[inset_3px_0_0_var(--color-ink-deep)]" : "border-hairline"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="id-mono text-[15px] font-medium text-ink">{i.id_inmueble}</p>
          <p className="truncate text-xs text-mute">
            {i.barrio}, zona <span className="id-mono">{i.id_zona}</span>
          </p>
        </div>
        <Badge variant={tono.variant}>
          <Icon name={tono.icono} size={14} />
          {ETIQUETA_ESTADO[item.estado]}
        </Badge>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-hairline pt-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-ink">
          <span className="size-2 rounded-full" style={{ background: levelColor(i.nivel) }} aria-hidden />
          {levelLabel(i.nivel)}
          <span className="cifra font-normal text-mute">{i.puntaje} pts</span>
        </span>
        <span className="truncate text-mute">{motivoPrioridad(item)}</span>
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
    <div className="space-y-4 p-4 lg:p-6">
      {alertas[0] && (
        <button
          type="button"
          onClick={() => setTab("alertas")}
          className="flex w-full items-start gap-3 border border-hairline border-l-4 border-l-riesgo-critico bg-canvas px-3.5 py-3 text-left transition-colors hover:bg-canvas-soft"
        >
          <Icon name="warning" filled size={20} className="mt-px text-riesgo-critico" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">
              Zona {alertas[0].id_zona}: {alertas[0].n_criticos} críticos, prioridad {alertas[0].orden}
            </span>
            <span className="text-xs text-body">{alertas.length} zonas con alerta de brigada</span>
          </span>
          <Icon name="chevron_right" size={20} className="mt-px text-mute" />
        </button>
      )}

      <dl className="grid grid-cols-3 gap-px border border-hairline bg-hairline">
        <div className="flex flex-col bg-canvas px-3 py-2.5">
          <dt className="text-xs text-mute">Por visitar</dt>
          <dd className="cifra order-first font-display text-2xl text-ink">{pendientes}</dd>
        </div>
        <div className="flex flex-col bg-canvas px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-xs text-mute">
            <span className="size-1.5 rounded-full bg-riesgo-critico" aria-hidden />
            Críticos
          </dt>
          <dd className="cifra order-first font-display text-2xl text-ink">{criticosSinVisita}</dd>
        </div>
        <div className="flex flex-col bg-canvas px-3 py-2.5">
          <dt className="text-xs text-mute">Visitados</dt>
          <dd className="cifra order-first font-display text-2xl text-ink">{hechas}</dd>
        </div>
      </dl>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label="Filtrar la cola">
        {FILTROS.map((f) => (
          <Button
            key={f.id}
            type="button"
            size="sm"
            variant={filtro === f.id ? "ink" : "outline"}
            onClick={() => {
              setFiltro(f.id);
              setLimite(PASO);
            }}
            aria-pressed={filtro === f.id}
            className="shrink-0 font-medium"
          >
            {f.label}
            <span className="cifra opacity-70">{filtrar(cola, f.id).length}</span>
          </Button>
        ))}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-mute">
        <Icon name="sort" size={16} />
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
        <p className="border border-dashed border-hairline-strong px-4 py-8 text-center text-sm text-mute">
          {filtro === "visitadas"
            ? "Todavía no has marcado visitas en este dispositivo."
            : "No hay predios con este filtro."}
        </p>
      )}
      {visibles.length > limite && (
        <Button variant="outline" onClick={() => setLimite((l) => l + PASO)} className="w-full">
          Mostrar {Math.min(PASO, visibles.length - limite)} más de {visibles.length - limite}
        </Button>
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
        <div className="flex h-full items-center justify-center text-xs text-mute">Preparando capas…</div>
      )}
      <p className="absolute right-3 top-3 z-[500] flex items-center gap-1.5 border border-hairline-strong bg-canvas px-2.5 py-1.5 text-xs font-medium text-body">
        <Icon name="filter_list" size={16} />
        <span className="cifra font-semibold text-ink">{puntosMapa.length}</span> predios en{" "}
        {FILTROS.find((f) => f.id === filtro)?.label.toLowerCase()}
      </p>
      {seleccion?.inmueble && (
        <div className="absolute inset-x-3 bottom-3 z-[500] flex items-center justify-between gap-3 border border-hairline-strong bg-canvas p-3 lg:hidden">
          <div className="min-w-0">
            <p className="id-mono text-[15px] font-medium text-ink">{seleccion.inmueble.id_inmueble}</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-mute">
              <span className="size-2 shrink-0 rounded-full" style={{ background: levelColor(seleccion.inmueble.nivel) }} aria-hidden />
              {levelLabel(seleccion.inmueble.nivel)}, {seleccion.inmueble.puntaje} pts, {seleccion.inmueble.barrio}
            </p>
          </div>
          <Button size="sm" onClick={() => setTab("visita")} className="shrink-0">
            Abrir visita
          </Button>
        </div>
      )}
    </div>
  );

  const alertasVista = (
    <ul className="space-y-2 p-4 lg:p-6">
      {alertas.map((a) => (
        <li key={a.id} className="border border-hairline border-l-4 border-l-riesgo-critico bg-canvas p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">
                Zona <span className="id-mono">{a.id_zona}</span>
              </p>
              <p className="text-xs text-mute">
                {nombreAmenaza(a.tipo_amenaza)}, {a.medida}, prioridad {a.orden}
              </p>
            </div>
            <Badge variant="destructive" className="font-semibold">
              <span className="size-1.5 rounded-full bg-riesgo-critico" aria-hidden />
              {a.n_criticos} críticos
            </Badge>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSeleccion({ kind: "zona", id_zona: a.id_zona, plan: planByZona[a.id_zona] });
                setTab("mapa");
              }}
              className="flex-1"
            >
              <Icon name="map" size={16} />
              Ver en mapa
            </Button>
            <Button
              size="sm"
              variant={confirmadas[a.id] ? "secondary" : "default"}
              onClick={() => setConfirmadas((p) => ({ ...p, [a.id]: !p[a.id] }))}
              aria-pressed={!!confirmadas[a.id]}
              className="flex-1"
            >
              <Icon name={confirmadas[a.id] ? "where_to_vote" : "pin_drop"} size={16} />
              {confirmadas[a.id] ? "En terreno" : "Confirmar en terreno"}
            </Button>
          </div>
        </li>
      ))}
      {alertas.length === 0 && <li className="py-8 text-center text-sm text-mute">No hay zonas con alerta de brigada.</li>}
    </ul>
  );

  const visita = seleccion ? (
    <div className="flex h-full flex-col bg-canvas">
      {siguiente && (
        <button
          type="button"
          onClick={() => abrirVisita(siguiente.inmueble)}
          className="flex items-center justify-between gap-2 border-b border-hairline bg-canvas-soft px-4 py-2.5 text-left text-xs transition-colors hover:bg-canvas-warm"
        >
          <span className="text-mute">
            Siguiente en la cola: <strong className="id-mono font-medium text-ink">{siguiente.inmueble.id_inmueble}</strong>
          </span>
          <span className="flex items-center gap-0.5 font-semibold text-ink">
            Ir
            <Icon name="chevron_right" size={18} />
          </span>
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
    <div className="flex h-full flex-col items-start justify-center gap-3 bg-canvas p-6">
      <Icon name="assignment_turned_in" size={28} className="text-mute" />
      <p className="font-display text-lg text-ink">Ninguna visita abierta</p>
      <p className="text-sm text-body">
        Elige un predio de la lista o del mapa para ver su ficha, el checklist y pedirle a QVAC qué verificar.
      </p>
      {cola[0] && (
        <Button onClick={() => abrirVisita(siguiente?.inmueble ?? cola[0].inmueble)}>
          Empezar por {(siguiente ?? cola[0]).inmueble.id_inmueble}
        </Button>
      )}
    </div>
  );

  const principal = tab === "mapa" ? mapa : tab === "alertas" ? alertasVista : lista;
  const tabEscritorio = tab === "visita" ? "lista" : tab;

  return (
    <div className="flex h-dvh flex-col bg-canvas-soft text-ink">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-hairline bg-canvas px-3 lg:h-16 lg:px-6">
        <div className="flex min-w-0 items-center gap-2 lg:gap-3">
          <BotonMenu onClick={onAbrirMenu} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg leading-tight text-ink">Campo</h1>
            <p className="cifra truncate text-xs text-mute">
              {pendientes} por visitar, {criticosSinVisita} críticos
            </p>
          </div>
          <LluviaBadge
            estado={estadoLluvia(lluvia, seleccion?.id_zona ?? visibles[0]?.inmueble.id_zona ?? "")}
          />
        </div>
        <Tabs value={tabEscritorio} onValueChange={(v) => setTab(v as Tab)} className="hidden self-stretch lg:flex">
          <TabsList variant="line" aria-label="Secciones de campo" className="h-full">
            {tabsMovil
              .filter((t) => t.id !== "visita")
              .map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="h-16">
                  {t.label}
                  {t.id === "alertas" && alertas.length > 0 && (
                    <span className="cifra bg-riesgo-critico px-1.5 text-[11px] font-semibold leading-5 text-white">
                      {alertas.length}
                    </span>
                  )}
                </TabsTrigger>
              ))}
          </TabsList>
        </Tabs>
      </header>

      <RoleWelcomeBanner role="campo" />

      {error && (
        <div role="alert" className="flex items-center gap-2 border-b border-hairline bg-[#fde8e8] px-4 py-2 text-xs text-negative-deep">
          <Icon name="error" size={16} />
          {error}
        </div>
      )}

      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_440px]">
        {/* Móvil: una pestaña a la vez. Escritorio: lista/mapa/alertas + la visita siempre a la derecha. */}
        <section
          className={`min-h-0 scroll-pb-20 overflow-y-auto pb-[calc(64px+env(safe-area-inset-bottom))] lg:block lg:pb-0 ${tab === "visita" ? "hidden" : ""}`}
        >
          {tab === "visita" ? lista : principal}
        </section>
        <aside
          className={`min-h-0 scroll-pb-20 overflow-y-auto bg-canvas pb-[calc(64px+env(safe-area-inset-bottom))] lg:block lg:border-l lg:border-hairline lg:pb-0 ${
            tab === "visita" ? "" : "hidden"
          }`}
        >
          {visita}
        </aside>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(64px+env(safe-area-inset-bottom))] border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Secciones de campo"
      >
        {tabsMovil.map((t) => {
          const activa = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={activa ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                activa ? "text-ink" : "text-mute"
              }`}
            >
              {activa && <span className="absolute inset-x-5 top-0 h-[3px] bg-primary" aria-hidden />}
              <span className="relative">
                <Icon name={ICONO_TAB[t.id]} filled={activa} size={22} />
                {t.id === "visita" && idActivo && (
                  <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-ink-deep ring-2 ring-canvas" aria-hidden />
                )}
                {t.id === "alertas" && alertas.length > 0 && (
                  <span className="cifra absolute -right-3 -top-1 min-w-4 rounded-full bg-riesgo-critico px-1 text-center text-[10px] font-bold leading-4 text-white">
                    {alertas.length}
                  </span>
                )}
              </span>
              {t.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
