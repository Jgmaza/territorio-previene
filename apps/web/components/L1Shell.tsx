"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { QvacDrawer } from "./QvacDrawer";
import { BotonMenu } from "./NavPrincipal";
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
    <div className="flex h-full items-center justify-center bg-[#F3F4F6] text-xs text-[#6B7280]">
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

/* Íconos mínimos para la barra inferior móvil (trazo, sin librerías). */
function Icono({ nombre }: { nombre: "mapa" | "plan" | "qvac" | "alertas" }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (nombre) {
    case "mapa":
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case "plan":
      return (
        <svg {...common}>
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
      );
    case "qvac":
      return (
        <svg {...common}>
          <path d="M4 5h16v11H9l-5 4z" />
        </svg>
      );
    case "alertas":
      return (
        <svg {...common}>
          <path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
      );
  }
}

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
    <div className="flex h-dvh flex-col bg-white text-[#111827] [font-family:var(--font-inter),system-ui,sans-serif]">
      {/* Cabecera */}
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[#E5E7EB] bg-white px-4 py-2.5 lg:h-[70px] lg:flex-nowrap lg:px-6 lg:py-0">
        <div className="flex min-w-0 items-center gap-3 lg:gap-6">
          <BotonMenu onClick={onAbrirMenu} />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold leading-tight">Territorio Previene</p>
            <p className="truncate text-[11px] text-[#6B7280]">Monitoreo · Admin / Gestión (L1)</p>
          </div>
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Secciones de monitoreo">
            {TABS.map((t) => {
              const activa = tab === t.id && !qvacOpen;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setQvacOpen(false);
                  }}
                  aria-current={activa ? "page" : undefined}
                  className={`text-[13px] transition ${
                    activa
                      ? "font-semibold text-[#111827]"
                      : "font-normal text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:gap-3">
          <p className="hidden text-xs text-[#6B7280] xl:block">
            {resumen.predios.toLocaleString("es-CO")} predios · {resumen.criticos} críticos ·{" "}
            {copCorto(resumen.prevencionCop)} COP
          </p>
          <button
            type="button"
            onClick={() => setModal("exportar")}
            className="hidden h-[32px] rounded-md border border-[#E5E7EB] px-3 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] md:inline-flex md:items-center"
          >
            Exportar PDF/CSV
          </button>
          <button
            type="button"
            onClick={() => setModal("sincronizar")}
            className="hidden h-[32px] rounded-md border border-[#E5E7EB] px-3 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] md:inline-flex md:items-center"
          >
            Sincronizar
          </button>
          <button
            type="button"
            onClick={() => setQvacOpen((v) => !v)}
            aria-pressed={qvacOpen}
            className={`inline-flex h-[32px] items-center gap-2 rounded-md border px-3 text-xs font-medium transition ${
              qvacOpen
                ? "border-[#111827] bg-[#111827] text-white"
                : "border-[#E5E7EB] bg-[#F9FAFB] text-[#111827] hover:bg-[#F3F4F6]"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
            QVAC IA
          </button>
        </div>
      </header>

      <RoleWelcomeBanner role="monitoreo" />

      {/* Cuerpo */}
      <main className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_480px] lg:grid-rows-[minmax(0,1fr)]">
        <section className="min-h-0 overflow-y-auto pb-[58px] lg:pb-0">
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
                <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                  Preparando capas…
                </div>
              )}
            </div>
          )}

          {tab === "prevencion" && (
            <>
              {/* Escritorio: mapa con badges de alerta sobre la tabla, sincronizados por la zona activa (#89). */}
              <div className="relative isolate hidden h-[38dvh] border-b border-[#E5E7EB] lg:block">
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

        <aside className="hidden min-h-0 overflow-y-auto border-l border-[#E5E7EB] lg:block">
          {panelDerecho}
        </aside>
      </main>

      {/* Móvil: ficha o alerta en hoja inferior */}
      {hojaMovil && (
        <div className="fixed inset-x-0 bottom-[58px] z-30 max-h-[56dvh] overflow-y-auto rounded-t-2xl border-t border-[#E5E7EB] bg-white shadow-[0_-8px_24px_rgba(15,23,42,0.12)] lg:hidden">
          <div className="sticky top-0 flex justify-center bg-white pt-2">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label="Cerrar ficha"
              className="h-1 w-10 rounded-full bg-[#D1D5DB]"
            />
          </div>
          {hojaMovil}
        </div>
      )}

      {/* Móvil: QVAC a pantalla completa */}
      {qvacOpen && selectionCtx && (
        <div className="fixed inset-0 z-40 bg-white pb-[58px] lg:hidden">
          <QvacDrawer key={selectionCtx.id_zona} role="monitoreo" selection={selectionCtx} onClose={() => setQvacOpen(false)} />
        </div>
      )}

      {/* Barra inferior móvil */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex h-[58px] items-stretch border-t border-[#E5E7EB] bg-white lg:hidden"
        aria-label="Navegación móvil"
      >
        {navMovil.map((n) => {
          const activa =
            n.id === "qvac" ? qvacOpen : !qvacOpen && tab === n.id;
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
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activa ? "text-[#111827]" : "text-[#9CA3AF]"
              }`}
            >
              <Icono nombre={n.id === "prevencion" ? "plan" : n.id} />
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