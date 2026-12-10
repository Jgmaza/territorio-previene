import type { FeatureCollection } from "geojson";
import { loadPlanZonas, loadRiesgoInmuebles, loadZonasGeoJSON } from "./loadData";
import type { PlanZona, RiesgoInmueble } from "./types";

export interface TerritorioSnapshot {
  source: "static-files" | "database";
  geojson: FeatureCollection;
  inmuebles: RiesgoInmueble[];
  planes: PlanZona[];
}

export interface TerritorioDataSource {
  readonly kind: "static-files" | "database";
  loadSnapshot(): Promise<TerritorioSnapshot>;
}

/** Fuente actual basada en CSV/GeoJSON en /public/data; intercambiable por vistas BD (#62). */
export function createStaticDataSource(): TerritorioDataSource {
  return {
    kind: "static-files",
    async loadSnapshot() {
      const [geojson, inmuebles, planes] = await Promise.all([
        loadZonasGeoJSON(),
        loadRiesgoInmuebles(),
        loadPlanZonas(),
      ]);
      return {
        source: "static-files",
        geojson: geojson as FeatureCollection,
        inmuebles,
        planes,
      };
    },
  };
}

export function getTerritorioDataSource(): TerritorioDataSource {
  return createStaticDataSource();
}
