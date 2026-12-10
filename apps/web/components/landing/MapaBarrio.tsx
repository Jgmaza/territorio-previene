"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CentroBarrio } from "@/lib/landingStats";
import { BaseTileLayer } from "../BaseTileLayer";

export interface PuntoMapa {
  lat: number;
  lon: number;
}

const PIN = L.divIcon({
  className: "pin-barrio",
  html: "<span></span>",
  iconSize: [24, 24],
  // Punta de la gota: el cuadrado de 24 px rotado 45° deja la esquina a 12·√2 px bajo el centro.
  iconAnchor: [12, 29],
});

function AlTocar({ onPunto }: { onPunto: (p: PuntoMapa) => void }) {
  useMapEvents({
    click(e) {
      onPunto({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

/** Vuela al punto cuando llega de "Usar mi ubicación"; al tocar el mapa no se mueve la vista. */
function Volar({ destino }: { destino: (PuntoMapa & { n: number }) | null }) {
  const map = useMap();
  useEffect(() => {
    if (!destino) return;
    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.flyTo([destino.lat, destino.lon], Math.max(map.getZoom(), 15), { animate: !reducir, duration: 0.8 });
  }, [destino, map]);
  return null;
}

/** Mapa de calles normal (la misma base de la app: Google Maps u OSM) para elegir dónde vives. No dibuja zonas ni predios. */
export function MapaBarrio({
  centros,
  punto,
  destino,
  onPunto,
}: {
  centros: CentroBarrio[];
  punto: PuntoMapa | null;
  destino: (PuntoMapa & { n: number }) | null;
  onPunto: (p: PuntoMapa) => void;
}) {
  const limites = useMemo(() => {
    if (centros.length === 0) return L.latLngBounds([10.92, -74.86], [11.04, -74.76]);
    return L.latLngBounds(centros.map((c) => [c.lat, c.lon] as [number, number])).pad(0.12);
  }, [centros]);

  return (
    <MapContainer
      bounds={limites}
      className="mapa-barrio h-full w-full"
      scrollWheelZoom={false}
      attributionControl
    >
      <BaseTileLayer />
      <AlTocar onPunto={onPunto} />
      <Volar destino={destino} />
      {punto && (
        <Marker
          key={`${punto.lat},${punto.lon}`}
          position={[punto.lat, punto.lon]}
          icon={PIN}
          keyboard={false}
          interactive={false}
        />
      )}
    </MapContainer>
  );
}
