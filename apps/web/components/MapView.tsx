"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import type { Layer, PathOptions } from "leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import "leaflet/dist/leaflet.css";
import { ROLES, type AppRole } from "@/lib/roles";
import { filtrarInmueblesCampo, type FiltroCampo } from "@/lib/campoFiltros";
import { estadoGuardado, type EstadoVisita } from "@/lib/visitas";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { formatCop, levelColor, levelLabel } from "@/lib/format";

function FitBounds({ geojson }: { geojson: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const layer = L.geoJSON(geojson as never);
    const b = layer.getBounds();
    if (b.isValid()) map.fitBounds(b.pad(0.08));
  }, [geojson, map]);
  return null;
}

function zonaStyle(feature?: Feature): PathOptions {
  const nivel = String(feature?.properties?.nivel_amenaza || "").toLowerCase();
  const elemento = String(feature?.properties?.elemento || "");
  if (elemento === "cauce") {
    return { color: "#1d4ed8", weight: 2, opacity: 0.85 };
  }
  if (nivel === "alta") {
    return { color: "#9a3412", weight: 1, fillColor: "#ea580c", fillOpacity: 0.35 };
  }
  return { color: "#a16207", weight: 1, fillColor: "#fbbf24", fillOpacity: 0.25 };
}

export function MapView({
  role,
  geojson,
  inmuebles,
  planByZona,
  campoFiltro = "todos",
  onSelect,
}: {
  role: AppRole;
  geojson: FeatureCollection;
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  campoFiltro?: FiltroCampo;
  onSelect: (ctx: SelectionContext) => void;
}) {
  const def = ROLES[role];

  const points = useMemo(() => {
    if (!def.canSeeInmuebles) return [];
    const validos = inmuebles.filter(
      (i) =>
        Number.isFinite(i.latitud) &&
        Number.isFinite(i.longitud) &&
        i.latitud > 0 &&
        i.longitud < 0,
    );
    if (role !== "campo" || campoFiltro === "todos") return validos;
    const estados: Record<string, EstadoVisita> = {};
    for (const i of validos) estados[i.id_inmueble] = estadoGuardado(i.id_inmueble);
    return filtrarInmueblesCampo(validos, campoFiltro, estados);
  }, [inmuebles, def.canSeeInmuebles, role, campoFiltro]);

  function onEachZona(feature: Feature<Geometry, Record<string, unknown>>, layer: Layer) {
    const id = String(feature.properties?.id_zona || "");
    const plan = planByZona[id];
    const nombre = String(feature.properties?.nombre_zona || id);
    layer.on("click", () => {
      onSelect({ kind: "zona", id_zona: id, plan });
    });

    let html = `<strong>${nombre}</strong>`;
    if (plan) {
      if (role === "ciudadania") {
        html += `<br/>Riesgo promedio ${plan.puntaje_promedio}<br/>Medida en curso: <em>${plan.medida}</em><br/>${plan.n_hogares} hogares en la zona`;
      } else if (def.canSeeCosts) {
        html += `<br/>Riesgo avg ${plan.puntaje_promedio} · ${plan.n_criticos} críticos · ${plan.n_hogares} hogares<br/>Medida #${plan.orden}: <em>${plan.medida}</em><br/>Costo opp. ${formatCop(plan.costo_oportunidad_estimado_cop)}`;
      } else {
        html += `<br/>Riesgo avg ${plan.puntaje_promedio} · ${plan.n_criticos} críticos · ${plan.n_hogares} hogares<br/>Medida #${plan.orden}: <em>${plan.medida}</em>`;
      }
    }
    layer.bindPopup(html);
  }

  return (
    <MapContainer
      center={[10.98, -74.8]}
      zoom={12}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds geojson={geojson} />
      <GeoJSON
        key={`zonas-${role}`}
        data={geojson}
        style={zonaStyle}
        onEachFeature={onEachZona}
      />
      {points.map((inm) => {
        const plan = planByZona[inm.id_zona];
        return (
          <CircleMarker
            key={inm.id_inmueble}
            center={[inm.latitud, inm.longitud]}
            radius={inm.nivel === "critico" ? 7 : 5}
            pathOptions={{
              color: "#0f172a",
              weight: 1,
              fillColor: levelColor(inm.nivel),
              fillOpacity: 0.85,
            }}
            eventHandlers={{
              click: () =>
                onSelect({
                  kind: "inmueble",
                  id_zona: inm.id_zona,
                  id_inmueble: inm.id_inmueble,
                  plan,
                  inmueble: inm,
                }),
            }}
          >
            <Popup>
              <strong>{inm.id_inmueble}</strong>
              <br />
              {levelLabel(inm.nivel)} · {inm.puntaje} pts
              <br />
              {inm.num_hogares} hogares · {inm.num_personas} personas
              {plan && (
                <>
                  <br />
                  Plan: {plan.medida} (#{plan.orden})
                  {def.canSeeCosts && (
                    <>
                      <br />
                      Costo opp. {formatCop(plan.costo_oportunidad_estimado_cop)}
                    </>
                  )}
                </>
              )}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
