"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { FeatureCollection } from "geojson";
import { ModeSwitcher } from "./ModeSwitcher";
import { RiskPanel } from "./RiskPanel";
import { RoleGate } from "./RoleGate";
import { loadPlanZonas, loadRiesgoInmuebles, loadZonasGeoJSON } from "@/lib/loadData";
import type { FiltroCampo } from "@/lib/campoFiltros";
import {
  clearStoredRole,
  loadStoredRole,
  ROLES,
  storeRole,
  type AppRole,
} from "@/lib/roles";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";

const MapView = dynamic(
  () => import("./MapView").then((m) => m.MapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-stone-100 text-stone-600">
        Cargando mapa…
      </div>
    ),
  },
);

export function AppShell() {
  const [role, setRole] = useState<AppRole | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [geojson, setGeojson] = useState<FeatureCollection | null>(null);
  const [inmuebles, setInmuebles] = useState<RiesgoInmueble[]>([]);
  const [planes, setPlanes] = useState<PlanZona[]>([]);
  const [selection, setSelection] = useState<SelectionContext | null>(null);
  const [campoFiltro, setCampoFiltro] = useState<FiltroCampo>("sin_visita");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setRole(loadStoredRole());
    setHydrated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [g, r, p] = await Promise.all([
          loadZonasGeoJSON(),
          loadRiesgoInmuebles(),
          loadPlanZonas(),
        ]);
        if (cancelled) return;
        setGeojson(g as FeatureCollection);
        setInmuebles(r);
        setPlanes(p);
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

  function selectRole(next: AppRole) {
    storeRole(next);
    setRole(next);
    setSelection(null);
  }

  function changeRole(next: AppRole) {
    storeRole(next);
    setRole(next);
    setSelection(null);
  }

  function exitRole() {
    clearStoredRole();
    setRole(null);
    setSelection(null);
  }

  if (!hydrated) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#0f3d3a] text-teal-100">
        Cargando…
      </div>
    );
  }

  if (!role) {
    return <RoleGate onSelect={selectRole} />;
  }

  const def = ROLES[role];

  return (
    <div className="flex h-dvh flex-col bg-stone-100 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#0f3d3a] px-4 py-3 text-white">
        <div>
          <p className="font-serif text-lg tracking-tight">Territorio Previene</p>
          <p className="text-xs text-teal-100/90">{def.who}</p>
        </div>
        <div className="min-w-[280px] max-w-md flex-1">
          <ModeSwitcher role={role} onChange={changeRole} />
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right text-xs text-teal-50">
            {ready ? (
              role === "ciudadania" ? (
                <>
                  <div>{planes.length} zonas</div>
                  <div>Vista agregada</div>
                </>
              ) : (
                <>
                  <div>{inmuebles.length} inmuebles</div>
                  <div>
                    {criticos} críticos · {planes.length} zonas
                  </div>
                </>
              )
            ) : (
              "Cargando…"
            )}
          </div>
          <button
            type="button"
            onClick={exitRole}
            className="rounded-md border border-teal-600/50 px-2 py-1 text-[11px] text-teal-100 hover:bg-teal-900/40"
          >
            Cambiar rol
          </button>
        </div>
      </header>

      {error && (
        <div className="bg-red-50 px-4 py-2 text-sm text-red-800">{error}</div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_360px]">
        <div className="relative min-h-[50vh] lg:min-h-0">
          {geojson ? (
            <MapView
              role={role}
              geojson={geojson}
              inmuebles={inmuebles}
              planByZona={planByZona}
              campoFiltro={role === "campo" ? campoFiltro : "todos"}
              onSelect={setSelection}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-stone-500">
              Preparando capas…
            </div>
          )}
        </div>
        <div className="min-h-[40vh] lg:min-h-0">
          <RiskPanel
            role={role}
            selection={selection}
            inmuebles={inmuebles}
            planByZona={planByZona}
            campoFiltro={campoFiltro}
            onCampoFiltroChange={setCampoFiltro}
            onSelect={setSelection}
          />
        </div>
      </div>
    </div>
  );
}
