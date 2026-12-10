import type { FeatureCollection } from "geojson";
import { loadLluviaZonas, loadPlanZonas, loadRiesgoInmuebles, loadZonasGeoJSON } from "./loadData";
import type { LluviaSnapshot } from "./lluviaView";
import type { PlanZona, RiesgoInmueble } from "./types";

export interface TerritorioSnapshot {
  source: "static-files" | "database";
  geojson: FeatureCollection;
  inmuebles: RiesgoInmueble[];
  planes: PlanZona[];
  lluvia: LluviaSnapshot | null;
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
      const [geojson, inmuebles, planes, lluvia] = await Promise.all([
        loadZonasGeoJSON(),
        loadRiesgoInmuebles(),
        loadPlanZonas(),
        loadLluviaZonas(),
      ]);
      return {
        source: "static-files",
        geojson: geojson as FeatureCollection,
        inmuebles,
        planes,
        lluvia,
      };
    },
  };
}

export function getTerritorioDataSource(): TerritorioDataSource {
  return createStaticDataSource();
}
