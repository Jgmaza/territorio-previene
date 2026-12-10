"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Marker,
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
import { badgeZona, type SenalesTerritorio } from "@/lib/senales";

/** Centro de cada zona (unión de sus polígonos), para anclar los badges de alerta. */
function centrosZona(geojson: FeatureCollection): Record<string, [number, number]> {
  const bounds: Record<string, L.LatLngBounds> = {};
  for (const f of geojson.features) {
    const id = String(f.properties?.id_zona ?? "");
    if (!id || f.properties?.elemento === "cauce") continue;
    const b = L.geoJSON(f as never).getBounds();
    if (!b.isValid()) continue;
    bounds[id] = bounds[id] ? bounds[id].extend(b) : b;
  }
  const out: Record<string, [number, number]> = {};
  for (const [id, b] of Object.entries(bounds)) {
    const c = b.getCenter();
    out[id] = [c.lat, c.lng];
  }
  return out;
}

const escapar = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Zona activa: etiqueta completa. Resto: punto compacto con el número (o "!") para no tapar el mapa. */
function iconoBadge(
  idZona: string,
  texto: string,
  corto: string,
  tono: "alerta" | "vigilancia",
  activo: boolean,
) {
  const color = tono === "alerta" ? "#B42318" : "#B54708";
  const etiqueta = `${escapar(idZona)} · ${escapar(texto)}`;
  return L.divIcon({
    className: "",
    iconSize: undefined,
    html: activo
      ? `<span class="mapa-badge mapa-badge-activo" style="--c:${color}">${etiqueta}</span>`
      : `<span class="mapa-badge-punto" style="--c:${color}" title="${etiqueta}" aria-label="${etiqueta}">${escapar(corto)}</span>`,
  });
}

function FitBounds({ geojson }: { geojson: FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const layer = L.geoJSON(geojson as never);
    const b = layer.getBounds();
    if (b.isValid()) map.fitBounds(b.pad(0.08));
  }, [geojson, map]);
  return null;
}

function zonaStyle(feature?: Feature, seleccionada?: string | null): PathOptions {
  if (seleccionada && feature?.properties?.id_zona === seleccionada && feature?.properties?.elemento !== "cauce") {
    return { color: "#1f221c", weight: 3, fillColor: "#1f221c", fillOpacity: 0.16 };
  }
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
  selectedZonaId = null,
  senales = null,
}: {
  role: AppRole;
  geojson: FeatureCollection;
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  campoFiltro?: FiltroCampo;
  onSelect: (ctx: SelectionContext) => void;
  /** Zona resaltada (fila seleccionada en la tabla de monitoreo). */
  selectedZonaId?: string | null;
  /** Señales por zona: con ellas, monitoreo ve badges de alerta sobre los polígonos (#89). */
  senales?: SenalesTerritorio | null;
}) {
  const def = ROLES[role];
  const centros = useMemo(() => centrosZona(geojson), [geojson]);
  const badges = useMemo(() => {
    if (role !== "monitoreo") return [];
    return Object.entries(centros).flatMap(([id, pos]) => {
      const b = badgeZona(planByZona[id]?.n_criticos ?? 0, senales?.zonas[id]);
      return b ? [{ id, pos, ...b }] : [];
    });
  }, [role, centros, planByZona, senales]);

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
        key={`zonas-${role}-${selectedZonaId ?? ""}`}
        data={geojson}
        style={(f) => zonaStyle(f, selectedZonaId)}
        onEachFeature={onEachZona}
      />
      {badges.map((b) => (
        <Marker
          key={`badge-${b.id}-${b.id === selectedZonaId}`}
          position={b.pos}
          icon={iconoBadge(
            b.id,
            b.texto,
            /^\d+/.exec(b.texto)?.[0] ?? "!",
            b.tono,
            b.id === selectedZonaId,
          )}
          zIndexOffset={b.id === selectedZonaId ? 1000 : 500}
          keyboard={false}
          eventHandlers={{ click: () => onSelect({ kind: "zona", id_zona: b.id, plan: planByZona[b.id] }) }}
        />
      ))}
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
