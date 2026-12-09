#!/usr/bin/env python3
"""Limpieza reproducible del sample del reto -> data/clean/.

Lee los datos crudos (inmutables) de data/raw/sample_datos_reto_prevencion/,
trata los errores intencionales documentados en docs/SAMPLE.md y escribe:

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

    for col in ["coord_corregida", "estado_estructural_faltante", "material_faltante",
                "nunca_visitado", "construccion_nueva", "nueva_sin_visita"]:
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


# ----------------------------------------------------------------- reporte
def write_report(rep: dict, inm: pd.DataFrame, hog: pd.DataFrame, path: Path) -> None:
    nulls = inm.isna().sum()
    nulls = nulls[nulls > 0]
    lines = [
        "# Reporte de limpieza — sample del reto",
        "",
        "> Generado por `packages/risk-engine/clean_sample.py`. No editar a mano.",
        "",
        "## Errores intencionales tratados (docs/SAMPLE.md)",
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
        "## Columnas nuevas en inmuebles.csv",
        "",
        "`coord_corregida`, `estado_estructural_faltante`, `material_faltante`, "
        "`nunca_visitado`, `construccion_nueva`, `nueva_sin_visita` (booleanas).",
        "",
        "## Notas",
        "",
        "- `codigo_predial` se trata como texto (como número pierde dígitos).",
        "- Enteros y booleanos con vacíos usan tipos nullable; en el CSV el vacío queda como celda vacía.",
        "- `data/raw/` es inmutable: rerun = misma salida.",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8", newline="\n")


# ----------------------------------------------------------------- pipeline
def clean_sample(raw_dir: Path = DEFAULT_RAW, out_dir: Path = DEFAULT_OUT) -> dict:
    raw_dir, out_dir = Path(raw_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    rep: dict = {}

    inm_raw = pd.read_csv(raw_dir / "inmuebles.csv", encoding="utf-8",
                          dtype={"codigo_predial": str})
    hog_raw = pd.read_csv(raw_dir / "hogares.csv", encoding="utf-8",
                          dtype={"telefono_enmascarado": str})
    gj = json.loads((raw_dir / "zonas_amenaza.geojson").read_text(encoding="utf-8"))

    inm = clean_inmuebles(inm_raw, rep)
    hog = clean_hogares(hog_raw, inm, rep)
    gj = clean_zonas(gj, inm, rep)
    validate(inm, hog, rep)

    csv_kw = dict(index=False, encoding="utf-8", lineterminator="\n", date_format="%Y-%m-%d")
    inm.to_csv(out_dir / "inmuebles.csv", **csv_kw)
    hog.to_csv(out_dir / "hogares.csv", **csv_kw)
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
    args = ap.parse_args(argv)
    try:
        rep = clean_sample(args.raw, args.out)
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
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
