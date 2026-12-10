"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Marker,
  Popup,
  useMap,
  useMapEvent,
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
import { COLOR_NIVEL, suavizarLineas, suavizarPoligonos } from "@/lib/mapa3d/datos";
import { nivelZonaFamilias } from "@/lib/familiasView";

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

const esCauce = (f?: Feature) => String(f?.properties?.elemento || "") === "cauce";

/** Área aproximada (grados²) del anillo exterior: basta para comparar polígonos de una misma zona. */
function area(f: Feature): number {
  const g = f.geometry;
  const anillos = g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map((p) => p[0]) : [];
  let total = 0;
  for (const r of anillos) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) total += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  }
  return Math.abs(total / 2);
}

/**
 * Una sola mancha por zona: de sus polígonos (amenaza alta y su área de influencia media) se dibuja el contorno
 * mayor, que contiene al otro. Sin dos recipientes uno dentro del otro el mapa se lee limpio.
 */
function unaPorZona(geojson: FeatureCollection): FeatureCollection {
  const mayor = new Map<string, Feature>();
  for (const f of geojson.features) {
    if (esCauce(f)) continue;
    const id = String(f.properties?.id_zona ?? "");
    const actual = mayor.get(id);
    if (!actual || area(f) > area(actual)) mayor.set(id, f);
  }
  return { type: "FeatureCollection", features: [...mayor.values()] };
}

/** Relleno plano sin borde, del color de riesgo de la zona (el mismo del panel y de la landing). */
function zonaStyle(plan: PlanZona | undefined, elegida: boolean, encima = false): PathOptions {
  return {
    stroke: false,
    fillColor: COLOR_NIVEL[plan ? nivelZonaFamilias(plan) : "alto"],
    fillOpacity: elegida ? 0.6 : encima ? 0.48 : 0.34,
  };
}

/**
 * Cauces: curva suave en azul agua (un azul cian que sobre el rojo no se vuelve morado), fina de lejos y más
 * presente de cerca. No recibe clics: el clic es de la zona.
 */
function Cauces({ data }: { data: FeatureCollection }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvent("zoomend", () => setZoom(map.getZoom()));
  const grosor = Math.min(3.5, Math.max(1.5, (zoom - 10) * 0.75));
  return (
    <GeoJSON
      key={`cauces-${grosor}`}
      data={data}
      style={() => ({ color: "#0284c7", weight: grosor, opacity: 1, lineCap: "round", lineJoin: "round" })}
      interactive={false}
    />
  );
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
  // Para dibujar: una mancha por zona con las esquinas redondeadas, y los cauces aparte para que queden encima.
  const zonasDibujo = useMemo(() => suavizarPoligonos(unaPorZona(geojson)), [geojson]);
  const cauces = useMemo(
    () => suavizarLineas({ ...geojson, features: geojson.features.filter((f) => esCauce(f)) }),
    [geojson],
  );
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
    const mancha = layer as L.Path;
    const elegida = id === selectedZonaId;
    layer.on("mouseover", () => mancha.setStyle(zonaStyle(plan, elegida, true)));
    layer.on("mouseout", () => mancha.setStyle(zonaStyle(plan, elegida)));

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
        className="mapa-teselas"
      />
      <FitBounds geojson={geojson} />
      <GeoJSON
        key={`zonas-${role}-${selectedZonaId ?? ""}-${Object.keys(planByZona).length}`}
        data={zonasDibujo}
        style={(f) => {
          const id = String(f?.properties?.id_zona ?? "");
          return zonaStyle(planByZona[id], !!selectedZonaId && id === selectedZonaId);
        }}
        onEachFeature={onEachZona}
      />
      <Cauces data={cauces} />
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
            radius={inm.nivel === "critico" ? 6 : 4.5}
            pathOptions={{
              color: "#ffffff",
              weight: 1.5,
              fillColor: levelColor(inm.nivel),
              fillOpacity: 1,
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
