"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { FeatureCollection } from "geojson";
import { RoleGate } from "./RoleGate";
import { L1Shell } from "./L1Shell";
import { DialogoCodigo, NavDrawer, NavLateral } from "./NavPrincipal";
import { CampoShell } from "./CampoShell";
import { getTerritorioDataSource } from "@/lib/dataSource";
import { clearStoredRole, loadStoredRole, storeRole, type AppRole } from "@/lib/roles";
import {
  normalizarSesion,
  puedeEntrar,
  SIN_SESION,
  type Destino,
  type SesionAcceso,
} from "@/lib/navegacion";
import type { PlanZona, RiesgoInmueble } from "@/lib/types";
import type { LluviaSnapshot } from "@/lib/lluviaView";

/**
 * Superficies institucionales en /app (#112).
 * Ciudadanía vive en la landing (`/` / `#consulta`), no en un selector de 3 roles.
 */
type Vista = "inicio" | "monitoreo" | "campo";

const VISTA_A_ROL: Partial<Record<Vista, AppRole>> = {
  monitoreo: "monitoreo",
  campo: "campo",
};

/** Deep links: /app?vista=monitoreo | campo. `vista=mapa` redirige a la landing ciudadana. */
function vistaDesdeUrl(): "monitoreo" | "campo" | "ciudadano-landing" | null {
  const v = new URLSearchParams(window.location.search).get("vista");
  if (v === "mapa" || v === "ciudadano") return "ciudadano-landing";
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
  const [vista, setVista] = useState<Vista>("inicio");
  const [sesion, setSesion] = useState<SesionAcceso>(SIN_SESION);
  const [hydrated, setHydrated] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [pidiendoCodigo, setPidiendoCodigo] = useState(false);
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null);
  const [inmuebles, setInmuebles] = useState<RiesgoInmueble[]>([]);
  const [planes, setPlanes] = useState<PlanZona[]>([]);
  const [lluvia, setLluvia] = useState<LluviaSnapshot | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const s = await leerSesion();
      const guardada = loadStoredRole();
      const pedida = vistaDesdeUrl();
      setSesion(s);
      if (pedida === "ciudadano-landing" || guardada === "ciudadania") {
        clearStoredRole();
        window.location.replace("/#consulta");
        return;
      }
      if (pedida) {
        window.history.replaceState(null, "", "/app");
        if (puedeEntrar(pedida, s)) {
          storeRole(pedida);
          setVista(pedida);
        } else setPidiendoCodigo(true);
      } else if (guardada === "monitoreo" || guardada === "campo") {
        if (puedeEntrar(guardada, s)) setVista(guardada);
        else clearStoredRole();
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
        setLluvia(snapshot.lluvia);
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
      setMenuAbierto(false);
    });
  }

  /** Tras validar: el código (o elección en modo abierto) decide monitoreo | campo. */
  async function entrarValidado(rol: "monitoreo" | "campo") {
    const s = await leerSesion();
    setSesion(s);
    setPidiendoCodigo(false);
    // En modo abierto no hay cookie de rol: se respeta lo que eligió el usuario.
    const destino = s.abierto ? rol : (s.rol ?? rol);
    if (puedeEntrar(destino, s)) abrirVista(destino);
  }

  function irA(destino: Destino) {
    if (destino === "ciudadano") {
      window.location.href = "/#consulta";
      return;
    }
    if (puedeEntrar(destino, sesion)) return abrirVista(destino);
    setPidiendoCodigo(true);
  }

  function cerrarSesion() {
    fetch("/api/acceso", { method: "DELETE" }).catch(() => {});
    clearStoredRole();
    setSesion((s) => ({ ...s, rol: null }));
    abrirVista("inicio");
  }

  const abrirMenu = useCallback(() => setMenuAbierto(true), []);
  const cerrarMenu = useCallback(() => setMenuAbierto(false), []);
  const cancelarCodigo = useCallback(() => setPidiendoCodigo(false), []);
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
          <DialogoCodigo onValidado={(r) => entrarValidado(r)} onCancelar={cancelarCodigo} />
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
    return <RoleGate onSelect={(rol) => entrarValidado(rol)} />;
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
