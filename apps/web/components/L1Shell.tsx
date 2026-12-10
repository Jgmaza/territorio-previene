"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { QvacDrawer } from "./QvacDrawer";
import { BotonMenu } from "./NavPrincipal";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoleWelcomeBanner } from "./RoleWelcomeBanner";
import {
  AlertaDetalle,
  DetalleZona,
  L1AlertasView,
  L1PrevencionView,
} from "./L1Views";
import { ExportarModal, NuevaAlertaModal, SincronizarModal } from "./L1Modals";
import {
  alertasDesdePlanes,
  copCorto,
  crearAlertaManual,
  resumenEncabezado,
  type AlertaL1,
} from "@/lib/l1Ui";
import { estadoLluvia, type LluviaSnapshot } from "@/lib/lluviaView";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import type { SenalesTerritorio } from "@/lib/senales";

const MapView = dynamic(() => import("./MapView").then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-canvas-soft text-xs text-mute">
      Cargando mapa…
    </div>
  ),
});

type L1Tab = "mapa" | "prevencion" | "alertas";
type Modal = "nueva" | "sincronizar" | "exportar" | null;

const TABS: { id: L1Tab; label: string }[] = [
  { id: "mapa", label: "Mapa" },
  { id: "prevencion", label: "Prevención" },
  { id: "alertas", label: "Alertas" },
];

const ICONO_MOVIL = { mapa: "map", prevencion: "format_list_numbered", qvac: "neurology", alertas: "notifications" } as const;

export function L1Shell({
  geojson,
  inmuebles,
  planes,
  lluvia,
  onAbrirMenu,
}: {
  geojson: FeatureCollection | null;
  inmuebles: RiesgoInmueble[];
  planes: PlanZona[];
  lluvia: LluviaSnapshot | null;
  /** Abre el drawer de navegación principal en móvil (#88). */
  onAbrirMenu: () => void;
}) {
  const ordenadas = useMemo(() => [...planes].sort((a, b) => a.orden - b.orden), [planes]);
  const planByZona = useMemo(() => {
    const m: Record<string, PlanZona> = {};
    for (const p of planes) m[p.id_zona] = p;
    return m;
  }, [planes]);

  const [tab, setTab] = useState<L1Tab>("prevencion");
  const [zonaId, setZonaId] = useState<string | null>(null);
  const [alertaId, setAlertaId] = useState<string | null>(null);
  const [qvacOpen, setQvacOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [asignadas, setAsignadas] = useState<Set<string>>(() => new Set());
  const [manuales, setManuales] = useState<AlertaL1[]>([]);
  const [senales, setSenales] = useState<SenalesTerritorio | null>(null);

  useEffect(() => {
    // Lluvia vs umbral e incidentes por zona (worker). Si falla, la tabla muestra "—" en la columna Señal.
    fetch("/api/senales")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSenales)
      .catch(() => setSenales(null));
  }, []);

  const zonaActivaId = zonaId ?? ordenadas[0]?.id_zona ?? null;
  const planActivo = ordenadas.find((p) => p.id_zona === zonaActivaId);
  const alertas = useMemo(
    () => [...manuales, ...alertasDesdePlanes(planes)],
    [manuales, planes],
  );
  const alertaActiva = alertas.find((a) => a.id === alertaId) ?? alertas[0];
  const planDeAlerta = alertaActiva ? planByZona[alertaActiva.id_zona] : undefined;
  const resumen = resumenEncabezado(inmuebles, planes);
  const estadoLluviaZona = estadoLluvia(lluvia, zonaActivaId ?? "");

  const selectionCtx: SelectionContext | null = planActivo
    ? { kind: "zona", id_zona: planActivo.id_zona, plan: planActivo }
    : null;

  function seleccionarZona(id: string, abrirFicha = true) {
    setZonaId(id);
    setSheetOpen(abrirFicha);
  }

  function seleccionarDesdeMapa(ctx: SelectionContext) {
    seleccionarZona(ctx.id_zona);
  }

  function irAPlanZona(id: string) {
    setZonaId(id);
    setTab("prevencion");
    setSheetOpen(true);
  }

  function irAMapaZona(id: string) {
    setZonaId(id);
    setTab("mapa");
    setSheetOpen(true);
  }

  function asignar(id: string) {
    setAsignadas((prev) => new Set(prev).add(id));
  }

  function enviarAlerta(zona: PlanZona, nivel: "critica" | "alta", canales: string[], mensaje: string) {
    const nueva = crearAlertaManual(zona, nivel, canales, mensaje, manuales.length);
    setManuales((prev) => [nueva, ...prev]);
    setAlertaId(nueva.id);
    setZonaId(zona.id_zona);
    setModal(null);
    setTab("alertas");
  }

  /* Panel derecho desktop */
  const panelDerecho = qvacOpen && selectionCtx ? (
    <QvacDrawer key={selectionCtx.id_zona} role="monitoreo" selection={selectionCtx} onClose={() => setQvacOpen(false)} />
  ) : tab === "alertas" && alertaActiva ? (
    <AlertaDetalle
      alerta={alertaActiva}
      plan={planDeAlerta}
      onVerZona={() => irAMapaZona(alertaActiva.id_zona)}
      onVerPlan={() => irAPlanZona(alertaActiva.id_zona)}
    />
  ) : planActivo ? (
    <DetalleZona
      plan={planActivo}
      inmuebles={inmuebles}
      asignada={asignadas.has(planActivo.id_zona)}
      tieneAlerta={alertas.some((a) => a.id_zona === planActivo.id_zona)}
      lluvia={estadoLluviaZona}
      senal={senales?.zonas[planActivo.id_zona]}
      onPreguntarQvac={() => setQvacOpen(true)}
      onAsignar={() => asignar(planActivo.id_zona)}
      onVerAlerta={() => {
        const a = alertas.find((x) => x.id_zona === planActivo.id_zona);
        if (a) setAlertaId(a.id);
        setTab("alertas");
      }}
    />
  ) : null;

  /* Hoja móvil (ficha de zona o alerta) */
  const hojaMovil =
    sheetOpen && !qvacOpen ? (
      tab === "alertas" && alertaActiva ? (
        <AlertaDetalle
          alerta={alertaActiva}
          plan={planDeAlerta}
          onVerZona={() => irAMapaZona(alertaActiva.id_zona)}
          onVerPlan={() => irAPlanZona(alertaActiva.id_zona)}
        />
      ) : planActivo ? (
        <DetalleZona
          plan={planActivo}
          inmuebles={inmuebles}
          asignada={asignadas.has(planActivo.id_zona)}
          tieneAlerta={alertas.some((a) => a.id_zona === planActivo.id_zona)}
          lluvia={estadoLluviaZona}
          senal={senales?.zonas[planActivo.id_zona]}
          onPreguntarQvac={() => setQvacOpen(true)}
          onAsignar={() => asignar(planActivo.id_zona)}
          onVerAlerta={() => {
            const a = alertas.find((x) => x.id_zona === planActivo.id_zona);
            if (a) setAlertaId(a.id);
            setTab("alertas");
            setSheetOpen(true);
          }}
        />
      ) : null
    ) : null;

  const navMovil: { id: "mapa" | "prevencion" | "qvac" | "alertas"; label: string }[] = [
    { id: "mapa", label: "Mapa" },
    { id: "prevencion", label: "Plan" },
    { id: "qvac", label: "QVAC" },
    { id: "alertas", label: "Alertas" },
  ];

  return (
    <div className="flex h-dvh flex-col bg-canvas-soft text-ink">
      {/* Cabecera */}
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-hairline bg-canvas px-4 py-2 lg:h-16 lg:flex-nowrap lg:px-6 lg:py-0">
        <div className="flex min-w-0 items-center gap-2 lg:gap-8">
          <BotonMenu onClick={onAbrirMenu} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg leading-tight text-ink">Monitoreo</h1>
            <p className="truncate text-xs text-mute">Plan por zona, alertas y costos</p>
          </div>
          <Tabs value={tab} onValueChange={(v) => setTab(v as L1Tab)} className="hidden self-stretch lg:flex">
            <TabsList variant="line" aria-label="Secciones de monitoreo" className="h-full">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="h-16">
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <dl className="mr-2 hidden items-center text-xs text-mute xl:flex">
            <div className="flex items-baseline gap-1 pr-3">
              <dd className="cifra font-semibold text-ink">{resumen.predios.toLocaleString("es-CO")}</dd>
              <dt>predios</dt>
            </div>
            <div className="flex items-baseline gap-1 border-l border-hairline px-3">
              <dd className="cifra flex items-center gap-1 font-semibold text-ink">
                <span className="size-1.5 rounded-full bg-riesgo-critico" aria-hidden />
                {resumen.criticos}
              </dd>
              <dt>críticos</dt>
            </div>
            <div className="flex items-baseline gap-1 border-l border-hairline pl-3">
              <dd className="cifra font-semibold text-ink">{copCorto(resumen.prevencionCop)}</dd>
              <dt>COP en prevención</dt>
            </div>
          </dl>
          <Button variant="outline" size="sm" onClick={() => setModal("exportar")} className="hidden md:inline-flex">
            <Icon name="download" size={16} />
            Exportar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setModal("sincronizar")} className="hidden md:inline-flex">
            <Icon name="sync" size={16} />
            Sincronizar
          </Button>
          <Button
            variant={qvacOpen ? "ink" : "default"}
            size="sm"
            onClick={() => setQvacOpen((v) => !v)}
            aria-pressed={qvacOpen}
          >
            <Icon name="neurology" size={16} />
            QVAC IA
          </Button>
        </div>
      </header>

      <RoleWelcomeBanner role="monitoreo" />

      {/* Cuerpo */}
      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1fr)_480px]">
        <section className="min-h-0 scroll-pb-16 overflow-y-auto pb-[calc(58px+env(safe-area-inset-bottom))] lg:pb-0">
          {tab === "mapa" && (
            <div className="relative isolate h-[44dvh] lg:h-full">
              {geojson ? (
                <MapView
                  role="monitoreo"
                  geojson={geojson}
                  inmuebles={inmuebles}
                  planByZona={planByZona}
                  onSelect={seleccionarDesdeMapa}
                  selectedZonaId={zonaActivaId}
                  senales={senales}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-mute">Preparando capas…</div>
              )}
            </div>
          )}

          {tab === "prevencion" && (
            <>
              {/* Escritorio: mapa con badges de alerta sobre la tabla, sincronizados por la zona activa (#89). */}
              <div className="relative isolate hidden h-[38dvh] border-b border-hairline lg:block">
                {geojson && (
                  <MapView
                    role="monitoreo"
                    geojson={geojson}
                    inmuebles={inmuebles}
                    planByZona={planByZona}
                    onSelect={seleccionarDesdeMapa}
                    selectedZonaId={zonaActivaId}
                    senales={senales}
                  />
                )}
              </div>
              <L1PrevencionView
                planes={planes}
                selectedZonaId={zonaActivaId}
                asignadas={asignadas}
                senales={senales}
                onSelect={(p) => seleccionarZona(p.id_zona)}
              />
            </>
          )}

          {tab === "alertas" && (
            <L1AlertasView
              alertas={alertas}
              selectedId={alertaActiva?.id}
              onSelect={(a) => {
                setAlertaId(a.id);
                setSheetOpen(true);
              }}
              onNueva={() => setModal("nueva")}
            />
          )}
        </section>

        <aside className="hidden min-h-0 overflow-y-auto border-l border-hairline bg-canvas lg:block">{panelDerecho}</aside>
      </main>

      {/* Móvil: ficha o alerta en hoja inferior (no modal: el mapa sigue usable) */}
      {hojaMovil && (
        <section
          aria-label={tab === "alertas" ? "Detalle de la alerta" : "Ficha de la zona"}
          className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 max-h-[56dvh] overflow-y-auto overscroll-contain border-t border-hairline-strong bg-canvas lg:hidden"
        >
          <div className="sticky top-0 z-10 flex justify-end border-b border-hairline bg-canvas px-2 py-1">
            <Button variant="ghost" size="icon-sm" onClick={() => setSheetOpen(false)} aria-label="Cerrar ficha">
              <Icon name="close" size={20} />
            </Button>
          </div>
          {hojaMovil}
        </section>
      )}

      {/* Móvil: QVAC a pantalla completa */}
      {qvacOpen && selectionCtx && (
        <div className="fixed inset-0 z-40 bg-canvas pb-[calc(58px+env(safe-area-inset-bottom))] lg:hidden">
          <QvacDrawer key={selectionCtx.id_zona} role="monitoreo" selection={selectionCtx} onClose={() => setQvacOpen(false)} />
        </div>
      )}

      {/* Barra inferior móvil */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(58px+env(safe-area-inset-bottom))] items-stretch border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Navegación móvil"
      >
        {navMovil.map((n) => {
          const activa = n.id === "qvac" ? qvacOpen : !qvacOpen && tab === n.id;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (n.id === "qvac") {
                  setQvacOpen(true);
                  return;
                }
                setQvacOpen(false);
                setTab(n.id);
                if (n.id === "mapa") setSheetOpen(true);
              }}
              aria-current={activa ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                activa ? "text-ink" : "text-mute"
              }`}
            >
              {activa && <span className="absolute inset-x-5 top-0 h-[3px] bg-primary" aria-hidden />}
              <Icon name={ICONO_MOVIL[n.id]} filled={activa} size={22} />
              {n.label}
            </button>
          );
        })}
      </nav>

      {modal === "nueva" && (
        <NuevaAlertaModal
          planes={planes}
          zonaInicial={zonaActivaId ?? undefined}
          onClose={() => setModal(null)}
          onEnviar={enviarAlerta}
        />
      )}
      {modal === "sincronizar" && (
        <SincronizarModal
          predios={inmuebles.length}
          zonas={planes.length}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "exportar" && <ExportarModal planes={planes} onClose={() => setModal(null)} />}
    </div>
  );
}