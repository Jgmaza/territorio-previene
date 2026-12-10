"use client";

import { useEffect, useState } from "react";
import { TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import {
  cargarMapsJs,
  claveGoogleMaps,
  crearSesionTiles,
  urlTeselaGoogle,
} from "@/lib/googleMaps";

const OSM = {
  url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
} as const;

type Modo = "cargando" | "tiles" | "mutant" | "osm";

/**
 * Base del mapa operativo:
 * 1) Google Map Tiles API (sesión) si la key lo permite
 * 2) si no, Maps JavaScript API + GoogleMutant
 * 3) OSM de respaldo
 */
export function BaseTileLayer() {
  const map = useMap();
  const key = claveGoogleMaps();
  const [modo, setModo] = useState<Modo>(key ? "cargando" : "osm");
  const [session, setSession] = useState<string | null>(null);

  useEffect(() => {
    if (!key) {
      setModo("osm");
      return;
    }
    let vivo = true;
    let mutant: L.GridLayer | null = null;

    (async () => {
      const s = await crearSesionTiles(key);
      if (!vivo) return;
      if (s?.session) {
        setSession(s.session);
        setModo("tiles");
        return;
      }
      try {
        await cargarMapsJs(key);
        await import("leaflet.gridlayer.googlemutant");
        if (!vivo) return;
        // Plugin amplía L.gridLayer al importarse.
        mutant = (
          L.gridLayer as unknown as {
            googleMutant: (o: { type: string; maxZoom?: number }) => L.GridLayer;
          }
        ).googleMutant({ type: "roadmap", maxZoom: 22 });
        mutant.addTo(map);
        setModo("mutant");
      } catch {
        if (vivo) setModo("osm");
      }
    })();

    return () => {
      vivo = false;
      if (mutant) map.removeLayer(mutant);
    };
  }, [key, map]);

  if (modo === "tiles" && session) {
    return (
      <TileLayer
        attribution='&copy; <a href="https://maps.google.com/">Google</a>'
        url={urlTeselaGoogle(key, session)}
        maxZoom={22}
        className="mapa-teselas"
      />
    );
  }

  if (modo === "mutant") return null;

  // OSM mientras carga Google, o si falló / no hay key.
  return <TileLayer attribution={OSM.attribution} url={OSM.url} className="mapa-teselas" />;
}
