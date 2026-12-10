"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { CentroBarrio } from "@/lib/landingStats";
import type { PuntoMapa } from "./MapaBarrio";
import { Icon } from "../Icon";
import { Button } from "@/components/ui/button";

const MapaBarrio = dynamic(() => import("./MapaBarrio").then((m) => m.MapaBarrio), {
  ssr: false,
  loading: () => <div className="mapa-cuadricula h-full w-full" aria-hidden />,
});

/** Más lejos que esto, el punto no se asocia a ningún barrio del estudio. */
const LIMITE_KM = 3;

function distanciaKm(a: PuntoMapa, b: PuntoMapa): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function textoDistancia(km: number): string {
  return km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toFixed(1).replace(".", ",")} km`;
}

/**
 * Para quien no encuentra su barrio en la lista: toca en el mapa dónde vive y se elige el barrio más cercano.
 * El punto (o la ubicación del navegador) se usa solo aquí: no se envía al servidor ni se guarda.
 */
export function SelectorMapaBarrio({
  centros,
  validando,
  onBarrio,
  onConsultar,
}: {
  centros: CentroBarrio[];
  validando: boolean;
  /** Se llama al tocar el mapa, para reflejar el barrio en la lista. */
  onBarrio: (barrio: string) => void;
  onConsultar: (barrio: string) => void;
}) {
  const [punto, setPunto] = useState<PuntoMapa | null>(null);
  const [destino, setDestino] = useState<(PuntoMapa & { n: number }) | null>(null);
  const [cercano, setCercano] = useState<{ barrio: string; km: number } | null>(null);
  const [aviso, setAviso] = useState("");
  const [ubicando, setUbicando] = useState(false);

  function elegirPunto(p: PuntoMapa) {
    setPunto(p);
    setAviso("");
    let mejor: { barrio: string; km: number } | null = null;
    for (const c of centros) {
      const km = distanciaKm(p, c);
      if (!mejor || km < mejor.km) mejor = { barrio: c.barrio, km };
    }
    setCercano(mejor);
    if (mejor && mejor.km <= LIMITE_KM) onBarrio(mejor.barrio);
  }

  function usarUbicacion() {
    if (!("geolocation" in navigator)) {
      setAviso("Tu navegador no permite ubicarte. Toca el mapa donde vives.");
      return;
    }
    setUbicando(true);
    setAviso("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicando(false);
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setDestino((d) => ({ ...p, n: (d?.n ?? 0) + 1 }));
        elegirPunto(p);
      },
      () => {
        setUbicando(false);
        setAviso("No pudimos obtener tu ubicación. Toca el mapa donde vives.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  const dentro = cercano && cercano.km <= LIMITE_KM ? cercano : null;

  return (
    <div className="lp-resultado flex flex-col border border-hairline bg-canvas">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <p className="font-display text-xl leading-tight text-ink">¿No encuentras tu barrio?</p>
          <p className="mt-1 text-sm text-body">Toca en el mapa dónde vives.</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={usarUbicacion} disabled={ubicando}>
          <Icon name="my_location" size={16} />
          {ubicando ? "Ubicando…" : "Usar mi ubicación"}
        </Button>
      </div>

      <div className="relative isolate h-[300px] border-y border-hairline sm:h-[320px]">
        <MapaBarrio centros={centros} punto={punto} destino={destino} onPunto={elegirPunto} />
      </div>

      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6" aria-live="polite">
        {aviso ? (
          <p className="flex items-center gap-1.5 text-sm text-negative-deep">
            <Icon name="error" size={18} />
            {aviso}
          </p>
        ) : dentro ? (
          <>
            <p className="min-w-0 text-sm text-body">
              <span className="block text-xs text-mute">Barrio más cercano · a {textoDistancia(dentro.km)}</span>
              <span className="font-display text-lg leading-tight text-ink">{dentro.barrio}</span>
            </p>
            <Button type="button" onClick={() => onConsultar(dentro.barrio)} disabled={validando}>
              Ver su riesgo
              <Icon name="arrow_forward" size={18} />
            </Button>
          </>
        ) : cercano ? (
          <p className="text-sm leading-relaxed text-body">
            Ese punto queda a {textoDistancia(cercano.km)} del barrio más cercano del estudio. Toca más cerca o elige tu
            barrio en la lista.
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-mute">
            <Icon name="lock" size={14} />
            Tu ubicación no sale de este navegador.
          </p>
        )}
      </div>
    </div>
  );
}
