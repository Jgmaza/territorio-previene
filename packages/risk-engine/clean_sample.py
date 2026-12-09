#!/usr/bin/env python3
"""Limpieza reproducible del sample del reto -> data/clean/.

Lee los datos crudos (inmutables) de data/raw/sample_datos_reto_prevencion/,
trata los errores intencionales que lista su README
(data/raw/sample_datos_reto_prevencion/README.md) y escribe:

    data/clean/inmuebles.csv
    data/clean/hogares.csv
    data/clean/zonas_amenaza.geojson
    data/clean/REPORTE_LIMPIEZA.md

Uso (desde la raíz del repo):
    python packages/risk-engine/clean_sample.py
    python packages/risk-engine/clean_sample.py --raw <dir_raw> --out <dir_clean>

Solo depende de pandas + stdlib. La función `clean_sample()` es reutilizable
por el job de ingesta / rescore.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_RAW = REPO_ROOT / "data" / "raw" / "sample_datos_reto_prevencion"
DEFAULT_OUT = REPO_ROOT / "data" / "clean"

# Bounding box amplio del área metropolitana de Barranquilla (WGS84).
LAT_RANGE = (10.8, 11.2)
LON_RANGE = (-75.0, -74.6)

SIN_DATO = "Sin dato"
INM_DATES = ["fecha_ultimo_evento", "fecha_ultima_visita"]
INM_INTS = [
    "distancia_cauce_m", "distancia_vegetacion_m", "estrato", "num_pisos",
    "anio_construccion_aprox", "area_construida_m2", "eventos_previos",
    "num_hogares", "num_personas", "menores_5", "adultos_mayores",
    "personas_discapacidad", "avaluo_catastral_cop",
]
INM_BOOLS = ["tiene_alcantarillado", "tiene_muro_contencion"]
HOG_INTS = ["num_personas", "menores_5", "adultos_mayores", "personas_discapacidad"]
SUM_COLS = ["num_personas", "menores_5", "adultos_mayores", "personas_discapacidad"]


# ----------------------------------------------------------------- helpers
def _strip_text(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for col in df.columns:
        if pd.api.types.infer_dtype(df[col], skipna=True) == "string":
            df[col] = df[col].str.strip()
    return df


def _to_bool(s: pd.Series) -> pd.Series:
    mapping = {"true": True, "false": False}
    return s.astype("string").str.strip().str.lower().map(mapping).astype("boolean")


def _in_bbox(lat: pd.Series, lon: pd.Series) -> pd.Series:
    return lat.between(*LAT_RANGE) & lon.between(*LON_RANGE)


def _point_in_ring(x: float, y: float, ring: list) -> bool:
    """Ray casting. ring = [[lon, lat], ...]."""
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def _point_in_polygon(x: float, y: float, rings: list) -> bool:
    if not _point_in_ring(x, y, rings[0]):
        return False
    return not any(_point_in_ring(x, y, hole) for hole in rings[1:])


# ----------------------------------------------------------------- inmuebles
def clean_inmuebles(raw: pd.DataFrame, rep: dict) -> pd.DataFrame:
    df = _strip_text(raw)
    rep["inmuebles_filas_raw"] = len(df)

    # 1. Duplicados exactos
    rep["duplicados_exactos"] = int(df.duplicated().sum())
    df = df.drop_duplicates().reset_index(drop=True)
    dup_ids = int(df["id_inmueble"].duplicated().sum())
    if dup_ids:
        raise ValueError(f"{dup_ids} id_inmueble repetidos con contenido distinto: revisar a mano")

    # 2. Lat/lon invertidas
    swapped = ~_in_bbox(df["latitud"], df["longitud"]) & _in_bbox(df["longitud"], df["latitud"])
    rep["coords_invertidas_ids"] = df.loc[swapped, "id_inmueble"].tolist()
    df.loc[swapped, ["latitud", "longitud"]] = df.loc[swapped, ["longitud", "latitud"]].to_numpy()
    df["coord_corregida"] = swapped

    # 3. Barrios en MAYÚSCULAS -> grafía canónica (la más frecuente no-mayúscula)
    is_upper = df["barrio"].str.isupper()
    canon = (
        df.loc[~is_upper, "barrio"].value_counts()
        .rename_axis("barrio").reset_index()
        .assign(key=lambda t: t["barrio"].str.upper())
        .drop_duplicates("key")
        .set_index("key")["barrio"]
    )
    fixes = df.loc[is_upper, "barrio"].map(lambda b: canon.get(b.upper(), b.title()))
    rep["barrios_corregidos"] = sorted(
        {f"{a} -> {b}" for a, b in zip(df.loc[is_upper, "barrio"], fixes)}
    )
    rep["barrios_corregidos_filas"] = int(is_upper.sum())
    df.loc[is_upper, "barrio"] = fixes

    # 4. Vacíos en estado_estructural / material_predominante -> "Sin dato" + flag
    for col, flag in [("estado_estructural", "estado_estructural_faltante"),
                      ("material_predominante", "material_faltante")]:
        miss = df[col].isna()
        rep[f"vacios_{col}"] = int(miss.sum())
        df[flag] = miss
        df[col] = df[col].fillna(SIN_DATO)

    # 5. Tipos: códigos como texto, enteros/booleanos nullable, fechas
    df["codigo_predial"] = df["codigo_predial"].astype("string")
    for col in INM_INTS:
        df[col] = pd.to_numeric(df[col], errors="raise").round().astype("Int64")
    for col in INM_BOOLS:
        df[col] = _to_bool(df[col])
    for col in INM_DATES:
        df[col] = pd.to_datetime(df[col], format="%Y-%m-%d", errors="raise")

    # 6. Flags operativos (construcciones nuevas 2026, sin visita técnica)
    df["nunca_visitado"] = df["fecha_ultima_visita"].isna()
    df["construccion_nueva"] = df["anio_construccion_aprox"].eq(2026)
    df["nueva_sin_visita"] = df["construccion_nueva"] & df["nunca_visitado"]
    rep["construcciones_2026"] = int(df["construccion_nueva"].sum())
    rep["construcciones_2026_sin_visita"] = int(df["nueva_sin_visita"].sum())

    # 7. Inconsistencias temporales (no declaradas en el sample): se marcan, no se corrigen
    anio = df["anio_construccion_aprox"]
    df["evento_antes_construccion"] = (df["fecha_ultimo_evento"].dt.year < anio).fillna(False)
    df["visita_antes_construccion"] = (df["fecha_ultima_visita"].dt.year < anio).fillna(False)
    rep["evento_antes_construccion"] = int(df["evento_antes_construccion"].sum())
    rep["evento_antes_construccion_2026"] = int(
        (df["evento_antes_construccion"] & df["construccion_nueva"]).sum())
    rep["visita_antes_construccion"] = int(df["visita_antes_construccion"].sum())

    for col in ["coord_corregida", "estado_estructural_faltante", "material_faltante",
                "nunca_visitado", "construccion_nueva", "nueva_sin_visita",
                "evento_antes_construccion", "visita_antes_construccion"]:
        df[col] = df[col].astype(bool)
    return df


# ----------------------------------------------------------------- hogares
def clean_hogares(raw: pd.DataFrame, inm: pd.DataFrame, rep: dict) -> pd.DataFrame:
    df = _strip_text(raw)
    df["telefono_enmascarado"] = df["telefono_enmascarado"].astype("string")
    rep["hogares_filas_raw"] = len(df)
    rep["hogares_duplicados"] = int(df["id_hogar"].duplicated().sum())
    df = df.drop_duplicates("id_hogar").reset_index(drop=True)
    for col in HOG_INTS:
        df[col] = pd.to_numeric(df[col], errors="raise").astype("Int64")
    df["acepta_notificaciones"] = _to_bool(df["acepta_notificaciones"])
    rep["hogares_huerfanos"] = int((~df["id_inmueble"].isin(inm["id_inmueble"])).sum())
    return df


# ----------------------------------------------------------------- zonas
def clean_zonas(gj: dict, inm: pd.DataFrame, rep: dict) -> dict:
    problems = []
    feats = gj.get("features", [])
    for k, f in enumerate(feats):
        p, g = f.get("properties", {}), f.get("geometry") or {}
        tag = f"feature[{k}] {p.get('id_zona')}"
        if not p.get("id_zona") or p.get("elemento") not in ("zona", "cauce"):
            problems.append(f"{tag}: id_zona/elemento faltante")
        gtype = g.get("type")
        if p.get("elemento") == "zona" and gtype != "Polygon":
            problems.append(f"{tag}: zona con geometría {gtype}")
        if p.get("elemento") == "cauce" and gtype != "LineString":
            problems.append(f"{tag}: cauce con geometría {gtype}")
        coords = g.get("coordinates", [])
        pts = [pt for ring in coords for pt in ring] if gtype == "Polygon" else coords
        if gtype == "Polygon":
            for ring in coords:
                if len(ring) < 4 or ring[0] != ring[-1]:
                    problems.append(f"{tag}: anillo no cerrado o con <4 puntos")
        for lon, lat, *_ in pts:
            if not (LAT_RANGE[0] <= lat <= LAT_RANGE[1] and LON_RANGE[0] <= lon <= LON_RANGE[1]):
                problems.append(f"{tag}: punto fuera de bbox ({lon}, {lat})")
                break
    zone_ids = {f["properties"]["id_zona"] for f in feats}
    missing = sorted(set(inm["id_zona"]) - zone_ids)
    if missing:
        problems.append(f"id_zona de inmuebles sin polígono: {missing}")
    rep["zonas_features"] = len(feats)
    rep["zonas_ids"] = len(zone_ids)
    rep["zonas_problemas"] = problems

    # Chequeo informativo: ¿cada inmueble cae dentro de algún polígono de su zona?
    polys: dict[str, list] = {}
    for f in feats:
        if f["geometry"]["type"] == "Polygon":
            polys.setdefault(f["properties"]["id_zona"], []).append(f["geometry"]["coordinates"])
    inside = [
        any(_point_in_polygon(r.longitud, r.latitud, poly) for poly in polys.get(r.id_zona, []))
        for r in inm.itertuples()
    ]
    inm_in = pd.Series(inside, index=inm.index)
    rep["inmuebles_dentro_de_su_zona"] = int(inm_in.sum())
    rep["corregidos_dentro_de_su_zona"] = int(inm_in[inm["coord_corregida"]].sum())
    rep["fuera_por_nivel"] = (
        inm.loc[~inm_in, "nivel_amenaza"].value_counts().to_dict()
    )
    return gj


# ----------------------------------------------------------------- tablas complementarias
def _zone_polys(gj: dict) -> dict[str, list]:
    polys: dict[str, list] = {}
    for f in gj["features"]:
        if f["geometry"]["type"] == "Polygon":
            polys.setdefault(f["properties"]["id_zona"], []).append(f["geometry"]["coordinates"])
    return polys


def _split_list(s: pd.Series) -> pd.Series:
    return s.str.split(",").map(lambda xs: [x.strip() for x in xs if x.strip()])


def clean_eventos(raw: pd.DataFrame, gj: dict, fecha_corte: pd.Timestamp, rep: dict) -> pd.DataFrame:
    df = _strip_text(raw)
    rep["eventos_filas_raw"] = len(df)
    rep["eventos_duplicados"] = int(df.duplicated().sum())
    df = df.drop_duplicates().reset_index(drop=True)
    df["fecha"] = pd.to_datetime(df["fecha"], format="%Y-%m-%d", errors="raise")
    for col in ["viviendas_afectadas", "viviendas_destruidas", "personas_afectadas", "personas_heridas"]:
        df[col] = pd.to_numeric(df[col], errors="raise").astype("Int64")
    df["lluvia_mm_24h"] = pd.to_numeric(df["lluvia_mm_24h"], errors="raise")

    swapped = ~_in_bbox(df["latitud"], df["longitud"]) & _in_bbox(df["longitud"], df["latitud"])
    df.loc[swapped, ["latitud", "longitud"]] = df.loc[swapped, ["longitud", "latitud"]].to_numpy()
    rep["eventos_coords_invertidas"] = int(swapped.sum())

    polys = _zone_polys(gj)
    rep["eventos_zona_inexistente"] = sorted(set(df["id_zona"]) - set(polys))
    futura = df["fecha"] > fecha_corte
    rep["eventos_fecha_futura"] = df.loc[futura, "id_evento"].tolist()
    df = df[~futura].reset_index(drop=True)
    df["fuera_de_zona"] = [
        not any(_point_in_polygon(r.longitud, r.latitud, p) for p in polys.get(r.id_zona, []))
        for r in df.itertuples()
    ]
    rep["eventos_fuera_de_zona"] = int(df["fuera_de_zona"].sum())
    rep["eventos_impacto_incoherente"] = int(
        ((df["viviendas_destruidas"] > df["viviendas_afectadas"])
         | (df["personas_heridas"] > df["personas_afectadas"])).sum())
    df["fuera_de_zona"] = df["fuera_de_zona"].astype(bool)
    assert (df["fecha"] <= fecha_corte).all(), "quedan eventos con fecha futura"
    return df.sort_values(["fecha", "id_evento"]).reset_index(drop=True)


def clean_estaciones(raw: pd.DataFrame, gj: dict, rep: dict) -> tuple[pd.DataFrame, pd.DataFrame]:
    df = _strip_text(raw)
    rep["estaciones_filas"] = len(df)
    rep["estaciones_fuera_bbox"] = int((~_in_bbox(df["latitud"], df["longitud"])).sum())
    zonas = (df.assign(id_zona=_split_list(df["zonas_cubiertas"]))[["id_estacion", "id_zona"]]
             .explode("id_zona").reset_index(drop=True))
    all_zones = {f["properties"]["id_zona"] for f in gj["features"]}
    rep["estaciones_zona_inexistente"] = sorted(set(zonas["id_zona"]) - all_zones)
    rep["zonas_sin_estacion"] = sorted(all_zones - set(zonas["id_zona"]))
    umbral = {f["properties"]["id_zona"]: f["properties"].get("umbral_lluvia_mm_h") for f in gj["features"]}
    zonas["umbral_lluvia_mm_h"] = zonas["id_zona"].map(umbral).astype("Float64").astype("Int64")
    return df, zonas


def clean_lluvia(raw: pd.DataFrame, est: pd.DataFrame, rep: dict) -> pd.DataFrame:
    df = _strip_text(raw)
    rep["lluvia_filas_raw"] = len(df)
    df["fecha_hora"] = pd.to_datetime(df["fecha_hora"], format="%Y-%m-%d %H:%M", errors="raise")
    df["lluvia_mm"] = pd.to_numeric(df["lluvia_mm"], errors="raise")
    rep["lluvia_duplicados"] = int(df.duplicated(["id_estacion", "fecha_hora"]).sum())
    df = df.drop_duplicates(["id_estacion", "fecha_hora"]).sort_values(["id_estacion", "fecha_hora"])
    rep["lluvia_estacion_inexistente"] = sorted(set(df["id_estacion"]) - set(est["id_estacion"]))
    rep["lluvia_negativa"] = int((df["lluvia_mm"] < 0).sum())
    rep["lluvia_vacios"] = int(df["lluvia_mm"].isna().sum())
    span = pd.date_range(df["fecha_hora"].min(), df["fecha_hora"].max(), freq="h")
    rep["lluvia_horas_faltantes"] = int(len(span) * df["id_estacion"].nunique() - len(df))
    rep["lluvia_rango"] = f"{df['fecha_hora'].min():%Y-%m-%d %H:%M} a {df['fecha_hora'].max():%Y-%m-%d %H:%M}"
    rep["lluvia_max_mm_h"] = float(df["lluvia_mm"].max())
    return df.reset_index(drop=True)


def clean_costos(raw: pd.DataFrame, rep: dict) -> pd.DataFrame:
    df = _strip_text(raw)
    df["costo_referencia_cop"] = pd.to_numeric(df["costo_referencia_cop"], errors="raise").astype("Int64")
    rep["costos_filas"] = len(df)
    rep["costos_no_positivos"] = int((df["costo_referencia_cop"] <= 0).sum())
    return df


# ----------------------------------------------------------------- validación
def validate(inm: pd.DataFrame, hog: pd.DataFrame, rep: dict) -> None:
    assert inm["id_inmueble"].is_unique, "id_inmueble no es único"
    assert hog["id_hogar"].is_unique, "id_hogar no es único"
    assert _in_bbox(inm["latitud"], inm["longitud"]).all(), "coordenadas fuera del bbox"
    assert not inm["barrio"].str.isupper().any(), "quedan barrios en MAYÚSCULAS"
    assert inm["estado_estructural"].notna().all(), "estado_estructural con vacíos"
    assert inm["material_predominante"].notna().all(), "material_predominante con vacíos"
    assert rep["hogares_huerfanos"] == 0, "hogares sin inmueble"
    assert not rep["zonas_problemas"], f"zonas inválidas: {rep['zonas_problemas']}"

    agg = hog.groupby("id_inmueble").agg(
        num_hogares=("id_hogar", "size"), **{c: (c, "sum") for c in SUM_COLS}
    )
    j = inm.set_index("id_inmueble")[["num_hogares", *SUM_COLS]].join(agg, rsuffix="_hog")
    j = j.fillna({f"{c}_hog": 0 for c in ["num_hogares", *SUM_COLS]})
    mism = {c: int((j[c] != j[f"{c}_hog"]).sum()) for c in ["num_hogares", *SUM_COLS]}
    rep["inconsistencias_inmueble_vs_hogares"] = mism
    rep["inmuebles_sin_hogares"] = int((inm["num_hogares"] == 0).sum())
    assert not any(mism.values()), f"totales inmueble vs hogares no cuadran: {mism}"


def validate_complementarias(ev: pd.DataFrame, est: pd.DataFrame, llu: pd.DataFrame,
                             cos: pd.DataFrame, rep: dict) -> None:
    assert ev["id_evento"].is_unique, "id_evento no es único"
    assert _in_bbox(ev["latitud"], ev["longitud"]).all(), "eventos fuera del bbox"
    assert not rep["eventos_zona_inexistente"], f"eventos con id_zona inexistente: {rep['eventos_zona_inexistente']}"
    assert est["id_estacion"].is_unique, "id_estacion no es único"
    assert rep["estaciones_fuera_bbox"] == 0, "estaciones fuera del bbox"
    assert not rep["estaciones_zona_inexistente"], f"estaciones con zona inexistente: {rep['estaciones_zona_inexistente']}"
    assert not rep["lluvia_estacion_inexistente"], f"lluvia de estación inexistente: {rep['lluvia_estacion_inexistente']}"
    assert rep["lluvia_negativa"] == 0 and rep["lluvia_vacios"] == 0, "lluvia negativa o vacía"
    assert rep["costos_no_positivos"] == 0 and cos["costo_referencia_cop"].notna().all(), "costos inválidos"


# ----------------------------------------------------------------- reporte
def write_report(rep: dict, inm: pd.DataFrame, hog: pd.DataFrame, path: Path) -> None:
    nulls = inm.isna().sum()
    nulls = nulls[nulls > 0]
    lines = [
        "# Reporte de limpieza — sample del reto",
        "",
        "> Generado por `packages/risk-engine/clean_sample.py`. No editar a mano.",
        "",
        "## Errores intencionales tratados (según `data/raw/sample_datos_reto_prevencion/README.md`)",
        "",
        "| Error | Esperado | Encontrado | Tratamiento |",
        "|---|---|---|---|",
        f"| Filas duplicadas en inmuebles | 5 | {rep['duplicados_exactos']} | Eliminadas (duplicados exactos) |",
        f"| Latitud/longitud invertidas | 3 | {len(rep['coords_invertidas_ids'])} | Intercambiadas; flag `coord_corregida` ({', '.join(rep['coords_invertidas_ids'])}) |",
        f"| Barrios en MAYÚSCULAS | 6 | {rep['barrios_corregidos_filas']} | Grafía canónica: {'; '.join(rep['barrios_corregidos'])} |",
        f"| Vacíos `estado_estructural` | 22 | {rep['vacios_estado_estructural']} | `\"{SIN_DATO}\"` + flag `estado_estructural_faltante` |",
        f"| Vacíos `material_predominante` | 15 | {rep['vacios_material_predominante']} | `\"{SIN_DATO}\"` + flag `material_faltante` |",
        f"| Construcciones `anio_construccion_aprox = 2026` | 41 | {rep['construcciones_2026']} ({rep['construcciones_2026_sin_visita']} sin visita) | Se conservan; flags `construccion_nueva`, `nueva_sin_visita` |",
        "",
        "## Resultado",
        "",
        "| Archivo | Filas raw | Filas clean |",
        "|---|---|---|",
        f"| inmuebles.csv | {rep['inmuebles_filas_raw']} | {len(inm)} |",
        f"| hogares.csv | {rep['hogares_filas_raw']} | {len(hog)} |",
        f"| zonas_amenaza.geojson | {rep['zonas_features']} features | {rep['zonas_features']} features ({rep['zonas_ids']} zonas) |",
        f"| eventos_historicos.csv | {rep['eventos_filas_raw']} | {rep['eventos_filas_raw'] - rep['eventos_duplicados'] - len(rep['eventos_fecha_futura'])} "
        f"(eliminados por fecha posterior al {rep['fecha_corte']}: {', '.join(rep['eventos_fecha_futura']) or 'ninguno'}) |",
        f"| estaciones_lluvia.csv | {rep['estaciones_filas']} | {rep['estaciones_filas']} (+ `estaciones_zonas.csv`, {rep['estaciones_zonas_filas']} pares estación–zona) |",
        f"| lluvia_horaria_sep2026.csv | {rep['lluvia_filas_raw']} | {rep['lluvia_filas_raw'] - rep['lluvia_duplicados']} |",
        f"| costos_referencia.csv | {rep['costos_filas']} | {rep['costos_filas']} |",
        "",
        "## Inconsistencias no declaradas en el sample (se marcan, no se corrigen)",
        "",
        "El README del sample (`data/raw/sample_datos_reto_prevencion/README.md`) no las lista como errores intencionales. Se conservan los valores originales "
        "y se agregan flags para que el modelo y el mapa decidan cómo usarlas.",
        "",
        "| Hallazgo | Cantidad | Flag |",
        "|---|---|---|",
        f"| Último evento del inmueble anterior a su año de construcción | {rep['evento_antes_construccion']} "
        f"({rep['evento_antes_construccion_2026']} construidos en 2026) | `inmuebles.evento_antes_construccion` |",
        f"| Última visita técnica anterior al año de construcción | {rep['visita_antes_construccion']} | `inmuebles.visita_antes_construccion` |",
        f"| Evento fuera del polígono de su `id_zona` | {rep['eventos_fuera_de_zona']} | `eventos_historicos.fuera_de_zona` |",
        "",
        "Además, `inmuebles.eventos_previos` / `fecha_ultimo_evento` y `eventos_historicos.csv` no salen de la "
        "misma fuente: en varias zonas el último evento de un inmueble es más reciente que el último evento "
        "registrado para la zona. No combinarlos como si fueran el mismo conteo.",
        "",
        "## Validaciones (todas pasan o el script falla)",
        "",
        "- `id_inmueble` e `id_hogar` únicos",
        "- Todas las coordenadas dentro del bbox de Barranquilla "
        f"(lat {LAT_RANGE[0]}–{LAT_RANGE[1]}, lon {LON_RANGE[0]}–{LON_RANGE[1]})",
        "- Sin barrios en MAYÚSCULAS; sin vacíos en `estado_estructural` / `material_predominante`",
        f"- Hogares huérfanos: {rep['hogares_huerfanos']}",
        f"- Totales de inmuebles vs suma de hogares (hogares, personas, menores, mayores, discapacidad): "
        f"{sum(rep['inconsistencias_inmueble_vs_hogares'].values())} inconsistencias "
        f"({rep['inmuebles_sin_hogares']} inmuebles con `num_hogares = 0` son coherentes)",
        "- GeoJSON: cada feature tiene `id_zona` + `elemento`; zonas = Polygon cerrado, cauces = LineString; "
        "todos los `id_zona` de inmuebles tienen polígono",
        f"- Eventos: ninguna fecha posterior al {rep['fecha_corte']}; `id_evento` único, coordenadas en bbox ({rep['eventos_coords_invertidas']} invertidas), "
        f"`id_zona` existentes; impacto incoherente (destruidas > afectadas o heridas > afectadas): {rep['eventos_impacto_incoherente']}",
        f"- Estaciones: en bbox, zonas cubiertas existentes; zonas sin estación: {rep['zonas_sin_estacion'] or 'ninguna'}",
        f"- Lluvia: {rep['lluvia_rango']}, sin negativos ni vacíos, {rep['lluvia_duplicados']} duplicados, "
        f"{rep['lluvia_horas_faltantes']} horas faltantes; máximo {rep['lluvia_max_mm_h']} mm/h",
        "- Costos: todos positivos",
        "",
        "## Chequeo espacial (informativo)",
        "",
        f"- Inmuebles dentro de un polígono de su `id_zona`: {rep['inmuebles_dentro_de_su_zona']} / {len(inm)}",
        f"- De las coordenadas corregidas, dentro de su zona: {rep['corregidos_dentro_de_su_zona']} / {len(rep['coords_invertidas_ids'])}",
        f"- Fuera del polígono, por `nivel_amenaza`: {rep['fuera_por_nivel']} "
        "(los polígonos solo cubren alta/media, así que `baja` queda fuera por diseño; "
        "los alta/media fuera del polígono quedan para revisión, no se modifican)",
        "",
        "## Vacíos que NO son errores (se dejan como NA)",
        "",
        "| Columna | Vacíos | Por qué |",
        "|---|---|---|",
    ]
    why = {
        "codigo_predial": "Ocupación informal (sin predio legalizado)",
        "avaluo_catastral_cop": "Ocupación informal",
        "distancia_cauce_m": "Solo aplica a zonas de inundación",
        "distancia_vegetacion_m": "Solo aplica a zonas de incendio forestal",
        "tiene_muro_contencion": "Solo aplica a zonas de deslizamiento",
        "fecha_ultimo_evento": "Inmueble sin eventos previos",
        "fecha_ultima_visita": "Nunca visitado (flag `nunca_visitado`)",
    }
    for col, n in nulls.items():
        lines.append(f"| `{col}` | {n} | {why.get(col, '—')} |")
    lines += [
        "",
        "## Columnas nuevas",
        "",
        "- `inmuebles.csv`: `coord_corregida`, `estado_estructural_faltante`, `material_faltante`, "
        "`nunca_visitado`, `construccion_nueva`, `nueva_sin_visita`, `evento_antes_construccion`, "
        "`visita_antes_construccion` (booleanas).",
        "- `eventos_historicos.csv`: `fuera_de_zona` (booleana).",
        "- `estaciones_zonas.csv` (nuevo): una fila por estación–zona con el `umbral_lluvia_mm_h` de la zona "
        "(vacío en zonas de incendio). Sirve para la alerta de lluvia.",
        "",
        "## Notas",
        "",
        "- `codigo_predial` se trata como texto (como número pierde dígitos).",
        "- Enteros y booleanos con vacíos usan tipos nullable; en el CSV el vacío queda como celda vacía.",
        "- `data/raw/` es inmutable: rerun con la misma fecha de corte = misma salida.",
        "- Ubicaciones, barrios y localidades son sintéticos por diseño (README del sample): no se corrigen "
        "contra la cartografía real de Barranquilla.",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")


# ----------------------------------------------------------------- pipeline
def clean_sample(raw_dir: Path = DEFAULT_RAW, out_dir: Path = DEFAULT_OUT,
                 fecha_corte: str | None = None) -> dict:
    raw_dir, out_dir = Path(raw_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    corte = pd.Timestamp(fecha_corte) if fecha_corte else pd.Timestamp.today().normalize()
    rep: dict = {"fecha_corte": f"{corte:%Y-%m-%d}"}

    inm_raw = pd.read_csv(raw_dir / "inmuebles.csv", encoding="utf-8",
                          dtype={"codigo_predial": str})
    hog_raw = pd.read_csv(raw_dir / "hogares.csv", encoding="utf-8",
                          dtype={"telefono_enmascarado": str})
    gj = json.loads((raw_dir / "zonas_amenaza.geojson").read_text(encoding="utf-8"))

    inm = clean_inmuebles(inm_raw, rep)
    hog = clean_hogares(hog_raw, inm, rep)
    gj = clean_zonas(gj, inm, rep)
    validate(inm, hog, rep)

    ev = clean_eventos(pd.read_csv(raw_dir / "eventos_historicos.csv", encoding="utf-8"), gj, corte, rep)
    est, est_z = clean_estaciones(pd.read_csv(raw_dir / "estaciones_lluvia.csv", encoding="utf-8"), gj, rep)
    rep["estaciones_zonas_filas"] = len(est_z)
    llu = clean_lluvia(pd.read_csv(raw_dir / "lluvia_horaria_sep2026.csv", encoding="utf-8"), est, rep)
    cos = clean_costos(pd.read_csv(raw_dir / "costos_referencia.csv", encoding="utf-8"), rep)
    validate_complementarias(ev, est, llu, cos, rep)

    csv_kw = dict(index=False, encoding="utf-8", lineterminator="\n", date_format="%Y-%m-%d")
    inm.to_csv(out_dir / "inmuebles.csv", **csv_kw)
    hog.to_csv(out_dir / "hogares.csv", **csv_kw)
    ev.to_csv(out_dir / "eventos_historicos.csv", **csv_kw)
    est.to_csv(out_dir / "estaciones_lluvia.csv", **csv_kw)
    est_z.to_csv(out_dir / "estaciones_zonas.csv", **csv_kw)
    llu.to_csv(out_dir / "lluvia_horaria_sep2026.csv", **{**csv_kw, "date_format": "%Y-%m-%d %H:%M"})
    cos.to_csv(out_dir / "costos_referencia.csv", **csv_kw)
    (out_dir / "zonas_amenaza.geojson").write_text(
        json.dumps(gj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
    )
    write_report(rep, inm, hog, out_dir / "REPORTE_LIMPIEZA.md")
    return rep


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raw", type=Path, default=DEFAULT_RAW, help="carpeta con los datos crudos")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT, help="carpeta de salida (data/clean)")
    ap.add_argument("--fecha-corte", default=None,
                    help="AAAA-MM-DD; se eliminan los eventos posteriores a esta fecha (default: hoy)")
    args = ap.parse_args(argv)
    try:
        rep = clean_sample(args.raw, args.out, args.fecha_corte)
    except (AssertionError, ValueError) as exc:
        print(f"ERROR de validación: {exc}", file=sys.stderr)
        return 1
    print(f"OK -> {args.out}")
    print(f"  inmuebles: {rep['inmuebles_filas_raw']} -> {rep['inmuebles_filas_raw'] - rep['duplicados_exactos']}"
          f" | duplicados {rep['duplicados_exactos']} | coords invertidas {len(rep['coords_invertidas_ids'])}"
          f" | barrios {rep['barrios_corregidos_filas']}")
    print(f"  sin dato: estado {rep['vacios_estado_estructural']}, material {rep['vacios_material_predominante']}"
          f" | nuevas 2026: {rep['construcciones_2026']} ({rep['construcciones_2026_sin_visita']} sin visita)")
    print(f"  dentro de su zona: {rep['inmuebles_dentro_de_su_zona']} | corregidos dentro: "
          f"{rep['corregidos_dentro_de_su_zona']}/{len(rep['coords_invertidas_ids'])}")
    print(f"  flags fechas: evento antes de construir {rep['evento_antes_construccion']}, visita antes "
          f"{rep['visita_antes_construccion']} | eventos futuros (corte {rep['fecha_corte']}): "
          f"{rep['eventos_fecha_futura']} eliminados | eventos fuera de zona {rep['eventos_fuera_de_zona']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
