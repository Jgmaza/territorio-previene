#!/usr/bin/env python3
"""Genera supabase/seed.sql (mapa + score) desde data/clean y data/derived. Issue #62.

    python db/seed/build_seed.py            # escribe supabase/seed.sql
    python db/seed/build_seed.py --out x.sql

Solo stdlib, salida determinista (mismo input -> mismo SQL). El seed es idempotente:
zona / inmueble_base hacen upsert y el model_run del seed (UUID fijo) se borra y se recrea
(cascade a riesgo_inmueble / plan_zona). Si existe otro run marcado is_current, se desmarca.

Lo de ingest (ingest_run, lluvia_*, ungrd_*, incidente_potencial) NO va aquí: lo escribe el worker
(packages/worker, issue #64) desde data/raw/ingest/*.json.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ZONAS = REPO / "data" / "clean" / "zonas_amenaza.geojson"
INMUEBLES = REPO / "data" / "clean" / "inmuebles.csv"
RIESGO = REPO / "data" / "derived" / "riesgo_inmuebles.csv"
PLAN = REPO / "data" / "derived" / "plan_zonas.csv"
META = REPO / "data" / "derived" / "score_meta.json"
OUT = REPO / "supabase" / "seed.sql"

# UUID fijo del run sembrado: re-ejecutar el seed reemplaza el mismo run.
SEED_RUN_ID = "00000000-0000-4000-8000-000000000001"
NIVEL_ORDEN = {"baja": 0, "media": 1, "alta": 2}

RIESGO_COLS = ["id_inmueble", "id_zona", "barrio", "localidad", "tipo_amenaza", "latitud", "longitud",
               "puntaje", "nivel", "num_personas", "num_hogares", "menores_5", "adultos_mayores",
               "personas_discapacidad", "factores_top", "rank", "amenaza", "vul_fisica", "vul_social",
               "exposicion", "medida", "puntaje_despues", "nivel_despues"]
INT_COLS = {"num_personas", "num_hogares", "menores_5", "adultos_mayores", "personas_discapacidad", "rank",
            "orden", "n_inmuebles", "n_hogares", "n_personas", "n_criticos", "n_altos", "vulnerables_criticos",
            "menores_5_criticos", "adultos_mayores_criticos", "discapacidad_criticos", "n_reubicar", "n_mitigar",
            "n_vigilar", "n_comunicar", "personas_reubicar", "personas_mitigar", "personas_vigilar",
            "personas_comunicar", "meta_reduccion_criticos", "meta_reduccion_personas",
            "meta_reduccion_vulnerables", "inmuebles_bajan_nivel", "personas_bajan_nivel"}
NUM_COLS = {"latitud", "longitud", "puntaje", "amenaza", "vul_fisica", "vul_social", "exposicion",
            "puntaje_despues", "puntaje_promedio", "puntaje_promedio_despues", "reduccion_riesgo_pct",
            "costo_mitigar_cop", "costo_reubicar_cop", "costo_visitas_cop", "costo_plan_cop",
            "costo_no_actuar_cop", "costo_oportunidad_estimado_cop"}


def lit(v) -> str:
    """Literal SQL seguro (los datos vienen del repo, pero igual se escapa todo)."""
    if v is None or v == "":
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def jlit(obj) -> str:
    return lit(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))) + "::jsonb"


def typed(col: str, v: str):
    if v == "":
        return None
    if col in INT_COLS:
        return int(float(v))
    if col in NUM_COLS:
        return float(v)
    return v


def values(rows: list[list[str]]) -> str:
    return ",\n".join("  (" + ", ".join(r) + ")" for r in rows)


def leer_csv(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def zonas() -> list[list[str]]:
    """Una fila por id_zona. El geojson guarda una FeatureCollection con todos sus features
    (bandas de amenaza media/alta + cauce si hay); nivel_amenaza = la banda más alta.
    Centroide = promedio de vértices de los polígonos 'zona' (misma regla que packages/worker/ingest.py)."""
    feats = json.loads(ZONAS.read_text(encoding="utf-8"))["features"]
    por_zona: dict[str, list[dict]] = {}
    for f in feats:
        por_zona.setdefault(f["properties"]["id_zona"], []).append(f)
    filas = []
    for zid in sorted(por_zona):
        fs = por_zona[zid]
        polys = [f for f in fs if f["properties"].get("elemento") == "zona"]
        p = polys[0]["properties"]
        pts = [pt for f in polys for pt in f["geometry"]["coordinates"][0]]
        niveles = [f["properties"].get("nivel_amenaza") for f in polys if f["properties"].get("nivel_amenaza")]
        nivel = max(niveles, key=lambda n: NIVEL_ORDEN.get(n, -1)) if niveles else None
        filas.append([lit(zid), lit(p["tipo_amenaza"]), lit(p.get("nombre_zona")), lit(nivel),
                      lit(p.get("umbral_lluvia_mm_h")), jlit({"type": "FeatureCollection", "features": fs}),
                      lit(round(sum(q[1] for q in pts) / len(pts), 6)),
                      lit(round(sum(q[0] for q in pts) / len(pts), 6)), lit("sample")])
    return filas


def inmuebles() -> list[list[str]]:
    rows = sorted(leer_csv(INMUEBLES), key=lambda r: r["id_inmueble"])
    return [[lit(r["id_inmueble"]), lit(r["id_zona"]), lit(r["barrio"]), lit(r["localidad"]),
             lit(typed("latitud", r["latitud"])), lit(typed("longitud", r["longitud"])), lit("sample")]
            for r in rows]


def build() -> str:
    meta = json.loads(META.read_text(encoding="utf-8"))
    riesgo = sorted(leer_csv(RIESGO), key=lambda r: r["id_inmueble"])
    versiones = {r["model_version"] for r in riesgo}
    if versiones != {meta["model_version"]}:
        raise SystemExit(f"model_version no coincide: csv={versiones} meta={meta['model_version']}")
    plan = sorted(leer_csv(PLAN), key=lambda r: int(r["orden"]))
    plan_cols = list(plan[0].keys())
    z, inm = zonas(), inmuebles()

    out = [
        "-- GENERADO por db/seed/build_seed.py — no editar a mano. Issue #62.",
        f"-- {len(z)} zonas · {len(inm)} inmuebles · model_run {meta['model_version']} "
        f"({len(riesgo)} riesgo_inmueble, {len(plan)} plan_zona)",
        "BEGIN;",
        "",
        "INSERT INTO zona (id_zona, tipo_amenaza, nombre_zona, nivel_amenaza, umbral_lluvia_mm_h, geojson,"
        " centroide_lat, centroide_lon, fuente) VALUES",
        values(z),
        "ON CONFLICT (id_zona) DO UPDATE SET tipo_amenaza = EXCLUDED.tipo_amenaza,"
        " nombre_zona = EXCLUDED.nombre_zona, nivel_amenaza = EXCLUDED.nivel_amenaza,"
        " umbral_lluvia_mm_h = EXCLUDED.umbral_lluvia_mm_h, geojson = EXCLUDED.geojson,"
        " centroide_lat = EXCLUDED.centroide_lat, centroide_lon = EXCLUDED.centroide_lon,"
        " fuente = EXCLUDED.fuente, updated_at = now();",
        "",
        "INSERT INTO inmueble_base (id_inmueble, id_zona, barrio, localidad, latitud, longitud, fuente) VALUES",
        values(inm),
        "ON CONFLICT (id_inmueble) DO UPDATE SET id_zona = EXCLUDED.id_zona, barrio = EXCLUDED.barrio,"
        " localidad = EXCLUDED.localidad, latitud = EXCLUDED.latitud, longitud = EXCLUDED.longitud,"
        " fuente = EXCLUDED.fuente, updated_at = now();",
        "",
        "-- Score: el run del seed se recrea y queda como único is_current.",
        f"DELETE FROM model_run WHERE id = {lit(SEED_RUN_ID)};",
        "UPDATE model_run SET is_current = false WHERE is_current;",
        "INSERT INTO model_run (id, model_version, formula, pesos, cortes, indicadores, is_current, source_note)"
        " VALUES",
        values([[lit(SEED_RUN_ID), lit(meta["model_version"]), lit(meta.get("formula")), jlit(meta.get("pesos")),
                 jlit(meta.get("cortes")), jlit(meta.get("indicadores")), "true",
                 lit("score.py over data/clean (seed db/seed/build_seed.py)")]]) + ";",
        "",
        "INSERT INTO riesgo_inmueble (model_run_id, " + ", ".join(RIESGO_COLS) + ") VALUES",
        values([[lit(SEED_RUN_ID)] + [lit(typed(c, r[c])) for c in RIESGO_COLS] for r in riesgo]) + ";",
        "",
        "INSERT INTO plan_zona (model_run_id, " + ", ".join(plan_cols) + ") VALUES",
        values([[lit(SEED_RUN_ID)] + [lit(typed(c, r[c])) for c in plan_cols] for r in plan]) + ";",
        "",
        "COMMIT;",
        "",
    ]
    return "\n".join(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=OUT)
    a = ap.parse_args()
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(build(), encoding="utf-8", newline="\n")
    print(f"escrito {a.out}")


if __name__ == "__main__":
    main()
