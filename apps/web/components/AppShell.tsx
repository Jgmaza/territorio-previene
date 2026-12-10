"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { RiskPanel } from "./RiskPanel";
import { RoleGate } from "./RoleGate";
import { LandingCiudadana } from "./LandingCiudadana";
import { QvacDrawer } from "./QvacDrawer";
import { L1Shell } from "./L1Shell";
import { BotonMenu, DialogoCodigo, NavDrawer, NavLateral } from "./NavPrincipal";
import { L2AlertasView, L2ColaView, L2ReportesView } from "./L2Views";
import type { FiltroCampo } from "@/lib/campoFiltros";
import { getTerritorioDataSource } from "@/lib/dataSource";
import {
  clearStoredRole,
  loadStoredRole,
  ROLES,
  storeRole,
  type AppRole,
} from "@/lib/roles";
import {
  normalizarSesion,
  puedeEntrar,
  SIN_SESION,
  type Destino,
  type SesionAcceso,
} from "@/lib/navegacion";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";

const MapView = dynamic(
  () => import("./MapView").then((m) => m.MapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-[#F3F4F6] text-xs text-[#6B7280]">
        Cargando mapa…
      </div>
    ),
  },
);

type NavTab = "mapa" | "prevencion" | "alertas" | "cola" | "reportes";

const ROLE_TABS: Record<AppRole, { id: NavTab; label: string; alert?: boolean }[]> = {
  monitoreo: [
    { id: "mapa", label: "Mapa" },
    { id: "prevencion", label: "Prevención" },
    { id: "alertas", label: "Alertas" },
  ],
  campo: [
    { id: "cola", label: "Cola de visitas" },
    { id: "mapa", label: "Mapa de campo" },
    { id: "reportes", label: "Reportes" },
    { id: "alertas", label: "Alertas", alert: true },
  ],
  ciudadania: [{ id: "mapa", label: "Mi zona y canales" }],
};

/** Qué superficie se ve. "mapa-ciudadano" es el mapa anónimo de zonas al que se llega desde la landing. */
type Vista = "ciudadano" | "mapa-ciudadano" | "monitoreo" | "campo";

const VISTA_A_ROL: Partial<Record<Vista, AppRole>> = {
  "mapa-ciudadano": "ciudadania",
  monitoreo: "monitoreo",
  campo: "campo",
};

async function leerSesion(): Promise<SesionAcceso> {
  try {
    return normalizarSesion(await fetch("/api/acceso").then((r) => r.json()));
  } catch {
    return SIN_SESION;
  }
}

export function AppShell() {
  // La vista y la sesión institucional van por separado: ir a la consulta ciudadana no cierra la sesión.
  const [vista, setVista] = useState<Vista>("ciudadano");
  const [sesion, setSesion] = useState<SesionAcceso>(SIN_SESION);
  const [tab, setTab] = useState<NavTab>("mapa");
  const [qvacOpen, setQvacOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [gateAbierto, setGateAbierto] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [pidiendoCodigo, setPidiendoCodigo] = useState<"monitoreo" | "campo" | null>(null);
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null);
  const [inmuebles, setInmuebles] = useState<RiesgoInmueble[]>([]);
  const [planes, setPlanes] = useState<PlanZona[]>([]);
  const [selection, setSelection] = useState<SelectionContext | null>(null);
  const [campoFiltro, setCampoFiltro] = useState<FiltroCampo>("sin_visita");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      // La vista guardada en el navegador no es una credencial: se confirma con la sesión del servidor.
      const s = await leerSesion();
      const guardada = loadStoredRole();
      setSesion(s);
      if (guardada === "ciudadania") setVista("mapa-ciudadano");
      else if (guardada && puedeEntrar(guardada, s)) {
        setVista(guardada);
        if (guardada === "campo") setTab("cola");
      } else clearStoredRole();
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const snapshot = await getTerritorioDataSource().loadSnapshot();
        if (cancelled) return;
        setGeojson(snapshot.geojson);
        setInmuebles(snapshot.inmuebles);
        setPlanes(snapshot.planes);
        setReady(true);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Error cargando datos");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const planByZona = useMemo(() => {
    const m: Record<string, PlanZona> = {};
    for (const p of planes) m[p.id_zona] = p;
    return m;
  }, [planes]);

  const criticos = inmuebles.filter((i) => i.nivel === "critico").length;

  function abrirVista(next: Vista) {
    const rol = VISTA_A_ROL[next];
    if (rol) storeRole(rol);
    else clearStoredRole();
    setVista(next);
    setGateAbierto(false);
    setSelection(null);
    setQvacOpen(false);
    setTab(next === "campo" ? "cola" : "mapa");
  }

  /** Tras validar el código en el servidor: relee la sesión (cookie nueva) y entra. */
  async function entrarValidado(destino: "monitoreo" | "campo") {
    const s = await leerSesion();
    setSesion(s);
    setPidiendoCodigo(null);
    if (puedeEntrar(destino, s)) abrirVista(destino);
  }

  function irA(destino: Destino) {
    if (destino === "ciudadano") return abrirVista("ciudadano");
    if (puedeEntrar(destino, sesion)) return abrirVista(destino);
    setPidiendoCodigo(destino);
  }

  function cerrarSesion() {
    fetch("/api/acceso", { method: "DELETE" }).catch(() => {});
    setSesion((s) => ({ ...s, rol: null }));
    if (vista === "monitoreo" || vista === "campo") abrirVista("ciudadano");
  }

  const abrirMenu = useCallback(() => setMenuAbierto(true), []);
  const cerrarMenu = useCallback(() => setMenuAbierto(false), []);
  const cancelarCodigo = useCallback(() => setPidiendoCodigo(null), []);
  const destinoActual: Destino = vista === "monitoreo" || vista === "campo" ? vista : "ciudadano";

  function envolver(superficie: React.ReactNode) {
    return (
      <div className="flex h-dvh overflow-hidden bg-white">
        <NavLateral actual={destinoActual} sesion={sesion} onIr={irA} onCerrarSesion={cerrarSesion} />
        <div className="min-w-0 flex-1 overflow-y-auto">{superficie}</div>
        <NavDrawer
          abierto={menuAbierto}
          onCerrar={cerrarMenu}
          actual={destinoActual}
          sesion={sesion}
          onIr={irA}
          onCerrarSesion={cerrarSesion}
        />
        {pidiendoCodigo && (
          <DialogoCodigo
            destino={pidiendoCodigo}
            onValidado={() => entrarValidado(pidiendoCodigo)}
            onCancelar={cancelarCodigo}
          />
        )}
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#F9FAFB] text-sm text-[#6B7280]">
        Cargando…
      </div>
    );
  }

  if (vista === "ciudadano") {
    // Entrada pública = landing ciudadana (#87); "Acceso institucional" abre el selector con código.
    if (gateAbierto) {
      return envolver(
        <RoleGate
          onSelect={(r) => (r === "ciudadania" ? abrirVista("mapa-ciudadano") : entrarValidado(r))}
          onVolver={() => setGateAbierto(false)}
        />,
      );
    }
    return envolver(
      <LandingCiudadana
        planes={planes}
        inmuebles={inmuebles}
        datosListos={ready}
        onAccesoInstitucional={() => setGateAbierto(true)}
        onVerMapa={() => abrirVista("mapa-ciudadano")}
        onAbrirMenu={abrirMenu}
      />,
    );
  }

  if (vista === "monitoreo") {
    return envolver(
      <L1Shell geojson={geojson} inmuebles={inmuebles} planes={planes} onAbrirMenu={abrirMenu} />,
    );
  }

  const role: AppRole = vista === "campo" ? "campo" : "ciudadania";
  const def = ROLES[role];
  const tabs = ROLE_TABS[role];

  return envolver(
    <div className="flex h-dvh flex-col bg-white text-[#111827]">
      <header className="flex min-h-[68px] flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white px-5 py-2.5">
        <div className="flex items-center gap-5">
          <BotonMenu onClick={abrirMenu} />
          <div>
            <p className="text-sm font-bold tracking-tight text-[#111827]">Territorio Previene</p>
            <p className="text-[11px] text-[#6B7280]">{def.who}</p>
          </div>

          <div className="hidden h-6 w-px bg-[#E5E7EB] sm:block" />

          <nav className="flex items-center gap-4" aria-label="Secciones">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`text-[13px] transition ${
                    active
                      ? t.alert
                        ? "font-bold text-[#DC2626]"
                        : "font-semibold text-[#111827]"
                      : t.alert
                        ? "font-semibold text-[#DC2626]/80 hover:text-[#DC2626]"
                        : "font-normal text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right text-xs text-[#6B7280] md:block">
            {ready
              ? role === "ciudadania"
                ? `${planes.length} zonas · Consulta anónima (Ley 1581)`
                : `${inmuebles.length} predios · ${criticos} críticos · ${planes.length} zonas`
              : "Cargando…"}
          </div>


          <button
            type="button"
            onClick={() => setQvacOpen((v) => !v)}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
              qvacOpen
                ? "border-[#111827] bg-[#111827] text-white"
                : "border-[#E5E7EB] bg-[#F9FAFB] text-[#111827] hover:bg-[#F3F4F6]"
            }`}
          >
            + {role === "campo" ? "QVAC Campo" : "QVAC IA"}
          </button>
        </div>
      </header>

      {error && (
        <div className="border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_420px]">
        <div className="relative min-h-[50vh] overflow-hidden lg:min-h-0">
          {role === "campo" && tab === "cola" ? (
            <L2ColaView
              inmuebles={inmuebles}
              planByZona={planByZona}
              selectedInmId={selection?.id_inmueble}
              onSelect={setSelection}
              onOpenAlertas={() => setTab("alertas")}
            />
          ) : role === "campo" && tab === "reportes" ? (
            <L2ReportesView
              inmuebles={inmuebles}
              planByZona={planByZona}
              onSelect={setSelection}
            />
          ) : role === "campo" && tab === "alertas" ? (
            <L2AlertasView
              planes={planes}
              onGoToMap={(p) => {
                setSelection({ kind: "zona", id_zona: p.id_zona, plan: p });
                setTab("mapa");
              }}
            />
          ) : geojson ? (
            <MapView
              role={role}
              geojson={geojson}
              inmuebles={inmuebles}
              planByZona={planByZona}
              campoFiltro={role === "campo" ? campoFiltro : "todos"}
              onSelect={setSelection}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
              Preparando capas…
            </div>
          )}
        </div>
        <div className="min-h-[40vh] overflow-hidden lg:min-h-0">
          {qvacOpen ? (
            <QvacDrawer
              role={role}
              selection={selection}
              onClose={() => setQvacOpen(false)}
            />
          ) : (
            <RiskPanel
              role={role}
              selection={selection}
              inmuebles={inmuebles}
              planByZona={planByZona}
              campoFiltro={campoFiltro}
              onCampoFiltroChange={setCampoFiltro}
              onSelect={setSelection}
            />
          )}
        </div>
      </div>
    </div>
  );
}
