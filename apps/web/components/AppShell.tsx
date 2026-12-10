"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { FeatureCollection } from "geojson";
import { RiskPanel } from "./RiskPanel";
import { RoleGate } from "./RoleGate";
import { RoleWelcomeBanner } from "./RoleWelcomeBanner";
import { QvacDrawer } from "./QvacDrawer";
import { L1Shell } from "./L1Shell";
import { BotonMenu, DialogoCodigo, NavDrawer, NavLateral } from "./NavPrincipal";
import { CampoShell } from "./CampoShell";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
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
import type { LluviaSnapshot } from "@/lib/lluviaView";

const MapView = dynamic(
  () => import("./MapView").then((m) => m.MapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-canvas-soft text-xs text-mute">
        Cargando mapa…
      </div>
    ),
  },
);

/**
 * Qué superficie se ve. La landing pública vive en "/" (components/landing); aquí empieza la app:
 * "inicio" es el selector de perfil y "mapa-ciudadano" el mapa anónimo de zonas para familias.
 */
type Vista = "inicio" | "mapa-ciudadano" | "monitoreo" | "campo";

const VISTA_A_ROL: Partial<Record<Vista, AppRole>> = {
  "mapa-ciudadano": "ciudadania",
  monitoreo: "monitoreo",
  campo: "campo",
};

/** Enlaces desde la landing: /app?vista=mapa | monitoreo | campo. */
function vistaDesdeUrl(): "mapa-ciudadano" | "monitoreo" | "campo" | null {
  const v = new URLSearchParams(window.location.search).get("vista");
  if (v === "mapa") return "mapa-ciudadano";
  if (v === "monitoreo" || v === "campo") return v;
  return null;
}

/** Cambio de vista con View Transition (mismo documento) cuando el navegador la soporta y hay movimiento. */
function conTransicion(cambio: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return cambio();
  doc.startViewTransition(() => flushSync(cambio));
}

async function leerSesion(): Promise<SesionAcceso> {
  try {
    return normalizarSesion(await fetch("/api/acceso").then((r) => r.json()));
  } catch {
    return SIN_SESION;
  }
}

export function AppShell() {
  // La vista y la sesión institucional van por separado: ir a la consulta ciudadana no cierra la sesión.
  const [vista, setVista] = useState<Vista>("inicio");
  const [sesion, setSesion] = useState<SesionAcceso>(SIN_SESION);
  const [qvacOpen, setQvacOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [pidiendoCodigo, setPidiendoCodigo] = useState<"monitoreo" | "campo" | null>(null);
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null);
  const [inmuebles, setInmuebles] = useState<RiesgoInmueble[]>([]);
  const [planes, setPlanes] = useState<PlanZona[]>([]);
  const [lluvia, setLluvia] = useState<LluviaSnapshot | null>(null);
  const [selection, setSelection] = useState<SelectionContext | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      // La vista guardada en el navegador no es una credencial: se confirma con la sesión del servidor.
      const s = await leerSesion();
      const guardada = loadStoredRole();
      const pedida = vistaDesdeUrl();
      setSesion(s);
      if (pedida) {
        // El parámetro solo elige la vista de entrada; la URL queda limpia.
        window.history.replaceState(null, "", "/app");
        if (pedida === "mapa-ciudadano") {
          storeRole("ciudadania");
          setVista(pedida);
        } else if (puedeEntrar(pedida, s)) {
          storeRole(pedida);
          setVista(pedida);
        } else setPidiendoCodigo(pedida);
      } else if (guardada === "ciudadania") setVista("mapa-ciudadano");
      else if (guardada && puedeEntrar(guardada, s)) setVista(guardada);
      else clearStoredRole();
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
        setLluvia(snapshot.lluvia);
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

  function abrirVista(next: Vista) {
    const rol = VISTA_A_ROL[next];
    if (rol) storeRole(rol);
    else clearStoredRole();
    conTransicion(() => {
      setVista(next);
      setSelection(null);
      setQvacOpen(false);
      setMenuAbierto(false);
    });
  }

  /** Tras validar el código en el servidor: relee la sesión (cookie nueva) y entra. */
  async function entrarValidado(destino: "monitoreo" | "campo") {
    const s = await leerSesion();
    setSesion(s);
    setPidiendoCodigo(null);
    if (puedeEntrar(destino, s)) abrirVista(destino);
  }

  function irA(destino: Destino) {
    if (destino === "ciudadano") return abrirVista("mapa-ciudadano");
    if (puedeEntrar(destino, sesion)) return abrirVista(destino);
    setPidiendoCodigo(destino);
  }

  function cerrarSesion() {
    fetch("/api/acceso", { method: "DELETE" }).catch(() => {});
    setSesion((s) => ({ ...s, rol: null }));
    if (vista === "monitoreo" || vista === "campo") abrirVista("inicio");
  }

  const abrirMenu = useCallback(() => setMenuAbierto(true), []);
  const cerrarMenu = useCallback(() => setMenuAbierto(false), []);
  const cancelarCodigo = useCallback(() => setPidiendoCodigo(null), []);
  const destinoActual: Destino = vista === "monitoreo" || vista === "campo" ? vista : "ciudadano";

  function envolver(superficie: React.ReactNode) {
    return (
      <div className="flex h-dvh overflow-hidden bg-canvas-soft">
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
      <div className="flex h-dvh items-center justify-center bg-canvas-soft text-sm text-mute">
        Cargando…
      </div>
    );
  }

  if (vista === "inicio") {
    // Selector de perfil: la explicación completa está en la landing ("/").
    return (
      <>
        <RoleGate onSelect={(r) => (r === "ciudadania" ? abrirVista("mapa-ciudadano") : entrarValidado(r))} />
        {pidiendoCodigo && (
          <DialogoCodigo
            destino={pidiendoCodigo}
            onValidado={() => entrarValidado(pidiendoCodigo)}
            onCancelar={cancelarCodigo}
          />
        )}
      </>
    );
  }

  if (vista === "monitoreo") {
    return envolver(
      <L1Shell
        geojson={geojson}
        inmuebles={inmuebles}
        planes={planes}
        lluvia={lluvia}
        onAbrirMenu={abrirMenu}
      />,
    );
  }

  if (vista === "campo") {
    return envolver(
      <CampoShell
        geojson={geojson}
        inmuebles={inmuebles}
        planes={planes}
        planByZona={planByZona}
        lluvia={lluvia}
        error={error}
        onAbrirMenu={abrirMenu}
      />,
    );
  }

  // Mapa anónimo de zonas para la ciudadanía (desde la landing).
  const def = ROLES.ciudadania;

  return envolver(
    <div className="flex h-dvh flex-col bg-canvas-soft text-ink">
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-hairline bg-canvas px-4 py-2 lg:h-16 lg:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <BotonMenu onClick={abrirMenu} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg leading-tight text-ink">Mapa de zonas</h1>
            <p className="truncate text-xs text-mute">{def.who}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <p className="hidden items-center gap-1.5 text-right text-xs text-mute md:flex">
            <Icon name="visibility_off" size={16} />
            {ready ? `${planes.length} zonas. Consulta anónima (Ley 1581)` : "Cargando…"}
          </p>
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

      <RoleWelcomeBanner role="ciudadania" />

      {error && (
        <div role="alert" className="border-b border-hairline bg-[#fde8e8] px-5 py-2 text-xs text-negative-deep">
          {error}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_420px]">
        <div className="relative min-h-[50vh] overflow-hidden lg:min-h-0">
          {geojson ? (
            <MapView
              role="ciudadania"
              geojson={geojson}
              inmuebles={inmuebles}
              planByZona={planByZona}
              onSelect={setSelection}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-mute">
              Preparando capas…
            </div>
          )}
        </div>
        <div className="min-h-[40vh] overflow-hidden border-t border-hairline bg-canvas lg:min-h-0 lg:border-l lg:border-t-0">
          {qvacOpen ? (
            <QvacDrawer role="ciudadania" selection={selection} onClose={() => setQvacOpen(false)} />
          ) : (
            <RiskPanel
              role="ciudadania"
              selection={selection}
              inmuebles={inmuebles}
              planByZona={planByZona}
              onSelect={setSelection}
            />
          )}
        </div>
      </div>
    </div>,
  );
}
