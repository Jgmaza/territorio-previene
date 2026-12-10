#!/usr/bin/env python3
"""Puntaje de riesgo explicable (suma ponderada) y plan de prevención por zona.

    Riesgo = 100 · Amenaza × (W_FISICA · Vul_física + W_SOCIAL · Vul_social) × Exposición

Cada componente va de 0 a 1, así que el puntaje va de 0 a 100. Pesos, cortes de nivel,
reglas del plan y su justificación: docs/MODELO_RIESGO.md.

Lee data/clean/ (salida de clean_sample.py) y escribe:

    data/derived/riesgo_inmuebles.csv   puntaje, nivel, rank, factores_top y medida por inmueble
    data/derived/plan_zonas.csv         medida, orden, meta de reducción y costos por zona
    data/derived/score_meta.json        model_version, pesos, cortes e indicadores globales
    apps/web/public/data/               copia de los tres archivos para la PWA

Uso (desde la raíz del repo):
    python packages/risk-engine/score.py
    python packages/risk-engine/score.py --clean <dir_clean> --out <dir> [--out <dir> ...]
    python packages/risk-engine/score.py --bd      # + publica el run en Supabase (persistir_score.py)

Solo depende de pandas + stdlib. Mismo data/clean => misma salida. Reutilizable desde el
job de ingesta / rescore: `from score import score; score(clean_dir, out_dirs)`.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

MODEL_VERSION = "ponderado-v1"

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CLEAN = REPO_ROOT / "data" / "clean"
DEFAULT_OUTS = [REPO_ROOT / "data" / "derived", REPO_ROOT / "apps" / "web" / "public" / "data"]

# --------------------------------------------------------------------------- pesos
W_FISICA, W_SOCIAL = 0.5, 0.5

# Amenaza = nivel del sitio × modificador por tipo (0.8–1.2), normalizado a 0–1.
NIVEL_AMENAZA = {"alta": 1.0, "media": 0.65, "baja": 0.35}
MOD_MIN, MOD_MAX = 0.8, 1.2
DIST_CAUCE_TOPE_M = 200      # ≥ 200 m del cauce: modificador mínimo (p90 del sample = 201 m)
DIST_VEGETACION_TOPE_M = 200  # ≥ 200 m de la vegetación: modificador mínimo (p90 = 192 m)
PENDIENTE_TOPE_PCT = 40       # ≥ 40 % de pendiente: modificador máximo (p90 = 36 %)
FACTOR_MURO = 0.85            # muro de contención reduce la amenaza de deslizamiento 15 %

# Vulnerabilidad física (pesos suman 1).
MATERIAL = {"Materiales recuperados": 1.0, "Madera": 0.85, "Bahareque": 0.75,
            "Mixto": 0.55, "Bloque/concreto": 0.35, "Sin dato": 0.6}
ESTADO = {"Malo": 1.0, "Regular": 0.6, "Bueno": 0.25, "Sin dato": 0.55}
W_VF = {"material": 0.30, "estado": 0.30, "informal": 0.15, "eventos": 0.15, "nueva_sin_visita": 0.10}
EVENTOS_TOPE = 3  # 3 o más eventos previos = máximo

# Vulnerabilidad social (pesos suman 1).
SISBEN = {"A": 1.0, "B": 0.75, "C": 0.5, "D": 0.3, "Sin encuesta": 0.55}
W_VS = {"sisben": 0.35, "sin_titulo": 0.15, "vulnerables": 0.50}
VULNERABLES_TOPE = 0.5  # la mitad o más del inmueble son menores de 5, mayores o con discapacidad

# Exposición = 0.5 + 0.5 · log(1+personas)/log(1+10): crece rápido al inicio y satura en 10.
EXPOSICION_TOPE_PERSONAS = 10

# Niveles: crítico = amenaza alta cerca de la fuente, vulnerabilidad alta y un hogar típico.
CORTES = [(55.0, "critico"), (40.0, "alto"), (25.0, "medio"), (0.0, "bajo")]

# Costos de referencia (data/clean/costos_referencia.csv) usados por vivienda.
COSTO_REUBICAR = "Reubicación de vivienda (VIP/VIS)"
COSTO_MEJORAMIENTO = "Mejoramiento estructural de vivienda"
COSTO_VISITA = "Visita técnica de evaluación"

MEDIDAS = ["reubicar", "mitigar", "vigilar", "comunicar"]  # de más a menos intensa


# --------------------------------------------------------------------------- componentes
def _bool(s: pd.Series) -> pd.Series:
    return s.astype("string").str.strip().str.lower().eq("true").fillna(False).astype(bool)


def modificador_amenaza(df: pd.DataFrame) -> pd.Series:
    """Ajuste por tipo de amenaza: cercanía al cauce/vegetación, pendiente y muro."""
    span = MOD_MAX - MOD_MIN
    mod = pd.Series(1.0, index=df.index)
    inund = df["tipo_amenaza"].eq("inundacion")
    cerca = 1 - (df["distancia_cauce_m"] / DIST_CAUCE_TOPE_M).clip(0, 1)
    mod[inund] = MOD_MIN + span * cerca[inund].fillna(0.5)
    desl = df["tipo_amenaza"].eq("deslizamiento")
    pend = (df["pendiente_terreno_pct"] / PENDIENTE_TOPE_PCT).clip(0, 1)
    mod[desl] = (MOD_MIN + span * pend[desl].fillna(0.5)) * np.where(df.loc[desl, "muro"], FACTOR_MURO, 1.0)
    inc = df["tipo_amenaza"].eq("incendio_forestal")
    cerca_veg = 1 - (df["distancia_vegetacion_m"] / DIST_VEGETACION_TOPE_M).clip(0, 1)
    mod[inc] = MOD_MIN + span * cerca_veg[inc].fillna(0.5)
    return mod


def amenaza(df: pd.DataFrame) -> pd.Series:
    return df["nivel_amenaza"].map(NIVEL_AMENAZA) * modificador_amenaza(df) / MOD_MAX


def vul_fisica(df: pd.DataFrame) -> pd.Series:
    return (W_VF["material"] * df["material_predominante"].map(MATERIAL)
            + W_VF["estado"] * df["estado_estructural"].map(ESTADO)
            + W_VF["informal"] * df["informal"]
            + W_VF["eventos"] * (df["eventos_previos"] / EVENTOS_TOPE).clip(0, 1)
            + W_VF["nueva_sin_visita"] * df["nueva_sin_visita"])


def vul_social(df: pd.DataFrame) -> pd.Series:
    vulnerables = (df["menores_5"] + df["adultos_mayores"] + df["personas_discapacidad"])
    pct = (vulnerables / df["num_personas"].where(df["num_personas"] > 0)).fillna(0)
    return (W_VS["sisben"] * df["sisben"]
            + W_VS["sin_titulo"] * df["sin_titulo"]
            + W_VS["vulnerables"] * (pct / VULNERABLES_TOPE).clip(0, 1))


def exposicion(df: pd.DataFrame) -> pd.Series:
    sat = np.log1p(df["num_personas"].clip(lower=0)) / np.log1p(EXPOSICION_TOPE_PERSONAS)
    return 0.5 + 0.5 * sat.clip(0, 1)


def puntaje(df: pd.DataFrame) -> pd.Series:
    riesgo = amenaza(df) * (W_FISICA * vul_fisica(df) + W_SOCIAL * vul_social(df)) * exposicion(df)
    return (100 * riesgo).round(1)


def nivel(p: pd.Series) -> pd.Series:
    return p.apply(lambda s: next(n for c, n in CORTES if s >= c))


# --------------------------------------------------------------------------- explicación
FAVORABLE = {
    "amenaza": {"nivel_amenaza": "baja"},
    "fuente": {"distancia_cauce_m": DIST_CAUCE_TOPE_M, "distancia_vegetacion_m": DIST_VEGETACION_TOPE_M,
               "pendiente_terreno_pct": 0.0, "muro": True},
    "material": {"material_predominante": "Bloque/concreto"},
    "estado": {"estado_estructural": "Bueno"},
    "informal": {"informal": 0},
    "eventos": {"eventos_previos": 0},
    "nueva_sin_visita": {"nueva_sin_visita": 0},
    "sisben": {"sisben": SISBEN["D"]},
    "sin_titulo": {"sin_titulo": 0.0},
    "vulnerables": {"menores_5": 0, "adultos_mayores": 0, "personas_discapacidad": 0},
    "personas": {"num_personas": 1},
}


def _factores(df: pd.DataFrame, base: pd.Series) -> pd.Series:
    """Top 4 variables por puntos. Impacto de cada variable = cuánto bajaría el puntaje si solo
    ella pasara a su valor favorable (FAVORABLE). Como la fórmula multiplica, esos impactos se
    reparten en proporción para que sumen lo que el inmueble tiene por encima de su mínimo
    (todas las variables favorables): así los puntos mostrados se pueden sumar."""
    impacto = pd.DataFrame({v: base - puntaje(df.assign(**c)) for v, c in FAVORABLE.items()}).clip(lower=0)
    todas = {k: val for c in FAVORABLE.values() for k, val in c.items()}
    sobre_minimo = base - puntaje(df.assign(**todas))
    pts = impacto.mul(sobre_minimo / impacto.sum(axis=1).replace(0, np.nan), axis=0).fillna(0)

    def etiqueta(r: pd.Series, var: str) -> str:
        if var == "amenaza":
            return f"amenaza {r.nivel_amenaza}"
        if var == "fuente":
            if r.tipo_amenaza == "inundacion":
                return f"a {r.distancia_cauce_m:.0f} m del cauce"
            if r.tipo_amenaza == "incendio_forestal":
                return f"a {r.distancia_vegetacion_m:.0f} m de vegetación"
            return f"pendiente {r.pendiente_terreno_pct:.0f} %" + ("" if r.muro else " sin muro")
        if var == "material":
            return f"material {r.material_predominante}"
        if var == "estado":
            return f"estado {r.estado_estructural}"
        if var == "informal":
            return "ocupación informal"
        if var == "eventos":
            return f"{int(r.eventos_previos)} eventos previos"
        if var == "nueva_sin_visita":
            return "construcción 2026 sin visita"
        if var == "sisben":
            return "SISBÉN bajo"
        if var == "sin_titulo":
            return "posesión sin título"
        if var == "vulnerables":
            return (f"{int(r.menores_5 + r.adultos_mayores + r.personas_discapacidad)} "
                    "menores/mayores/discapacidad")
        return f"{int(r.num_personas)} personas"

    out = []
    for idx, r in df.iterrows():
        top = pts.loc[idx][pts.loc[idx] >= 0.5].sort_values(ascending=False).head(4)
        out.append("|".join(f"{etiqueta(r, v)} +{p:.0f}" for v, p in top.items()))
    return pd.Series(out, index=df.index)


# --------------------------------------------------------------------------- plan
def _medida_inmueble(df: pd.DataFrame, niv: pd.Series, despues_mitigar: pd.Series) -> pd.Series:
    """Crítico que sigue crítico tras el mejoramiento -> reubicar; crítico/alto -> mitigar;
    medio o construcción 2026 sin visita -> vigilar; resto -> comunicar."""
    medida = pd.Series("comunicar", index=df.index)
    medida[niv.eq("medio") | df["nueva_sin_visita"].astype(bool)] = "vigilar"
    medida[niv.isin(["critico", "alto"])] = "mitigar"
    medida[niv.eq("critico") & nivel(despues_mitigar).eq("critico")] = "reubicar"
    return medida


def _medida_zona(g: pd.DataFrame) -> str:
    """La medida más intensa que necesita un crítico; sin críticos, mitigar si ≥ 10 % es alto,
    vigilar si hay medios o construcciones nuevas sin visita, si no comunicar."""
    criticos = g[g["nivel"].eq("critico")]
    if len(criticos):
        return "reubicar" if criticos["medida"].eq("reubicar").any() else "mitigar"
    if g["nivel"].eq("alto").mean() >= 0.10:
        return "mitigar"
    if g["medida"].eq("vigilar").any():
        return "vigilar"
    return "comunicar"


def _vulnerables(g: pd.DataFrame) -> int:
    return int((g["menores_5"] + g["adultos_mayores"] + g["personas_discapacidad"]).sum())


def plan_zonas(df: pd.DataFrame, costos: dict[str, float]) -> pd.DataFrame:
    filas = []
    for zid, g in df.groupby("id_zona", sort=True):
        crit = g[g["nivel"].eq("critico")]
        crit_alto = g[g["nivel"].isin(["critico", "alto"])]
        n = g["medida"].value_counts()
        medida = _medida_zona(g)
        costo_reubicar = float(n.get("reubicar", 0) * costos[COSTO_REUBICAR])
        costo_mitigar = float(n.get("mitigar", 0) * costos[COSTO_MEJORAMIENTO])
        costo_visitas = float(n.get("vigilar", 0) * costos[COSTO_VISITA])
        costo_no_actuar = float(len(crit_alto) * costos[COSTO_REUBICAR])
        bajan = crit[~crit["nivel_despues"].eq("critico")]
        bajan_nivel = g[g["nivel_despues"].ne(g["nivel"])]  # cualquier nivel (crítico→alto, alto→medio, …)
        personas = g.groupby("medida")["num_personas"].sum()
        antes, despues = g["puntaje"].sum(), g["puntaje_despues"].sum()
        mix = ", ".join(f"{m} {int(n[m])} ({int(personas[m])} personas)" for m in MEDIDAS if n.get(m, 0))
        meta = f"Meta: {len(bajan_nivel)} inmuebles ({int(bajan_nivel['num_personas'].sum())} personas) bajan de nivel"
        if len(bajan):
            meta += (f"; {len(bajan)} salen de crítico ({int(bajan['num_personas'].sum())} personas, "
                     f"{_vulnerables(bajan)} menores/mayores/discapacidad)")
        filas.append({
            "id_zona": zid,
            "tipo_amenaza": g["tipo_amenaza"].mode().iat[0],
            "medida": medida,
            "orden": 0,
            "n_inmuebles": len(g),
            "n_hogares": int(g["num_hogares"].sum()),
            "n_personas": int(g["num_personas"].sum()),
            "n_criticos": len(crit),
            "n_altos": int(g["nivel"].eq("alto").sum()),
            "vulnerables_criticos": _vulnerables(crit),
            "menores_5_criticos": int(crit["menores_5"].sum()),
            "adultos_mayores_criticos": int(crit["adultos_mayores"].sum()),
            "discapacidad_criticos": int(crit["personas_discapacidad"].sum()),
            "puntaje_promedio": round(float(g["puntaje"].mean()), 1),
            "n_reubicar": int(n.get("reubicar", 0)),
            "n_mitigar": int(n.get("mitigar", 0)),
            "n_vigilar": int(n.get("vigilar", 0)),
            "n_comunicar": int(n.get("comunicar", 0)),
            **{f"personas_{m}": int(personas.get(m, 0)) for m in MEDIDAS},
            "meta_reduccion_criticos": len(bajan),
            "meta_reduccion_personas": int(bajan["num_personas"].sum()),
            "meta_reduccion_vulnerables": _vulnerables(bajan),
            "inmuebles_bajan_nivel": len(bajan_nivel),
            "personas_bajan_nivel": int(bajan_nivel["num_personas"].sum()),
            "puntaje_promedio_despues": round(float(g["puntaje_despues"].mean()), 1),
            "reduccion_riesgo_pct": round(100 * (antes - despues) / antes, 1) if antes else 0.0,
            "costo_mitigar_cop": costo_mitigar,
            "costo_reubicar_cop": costo_reubicar,
            "costo_visitas_cop": costo_visitas,
            "costo_plan_cop": costo_reubicar + costo_mitigar + costo_visitas,
            "costo_no_actuar_cop": costo_no_actuar,
            "costo_oportunidad_estimado_cop": costo_no_actuar - costo_reubicar - costo_mitigar,
            "justificacion": (
                f"{len(crit)} críticos y {int(g['nivel'].eq('alto').sum())} altos de {len(g)} inmuebles "
                f"({_vulnerables(crit)} menores/mayores/discapacidad en crítico). Medidas por inmueble: {mix}. "
                f"{meta}. Regla: {_regla(medida, crit)}"),
        })
    plan = pd.DataFrame(filas)
    plan = plan.sort_values(["n_criticos", "vulnerables_criticos", "n_altos", "puntaje_promedio"],
                            ascending=False, kind="mergesort").reset_index(drop=True)
    plan["orden"] = range(1, len(plan) + 1)
    return plan


def _regla(medida: str, crit: pd.DataFrame) -> str:
    if medida == "reubicar":
        return ("hay críticos que siguen críticos aun con mejoramiento estructural: se reubican "
                "y el resto de críticos/altos se mitiga.")
    if medida == "mitigar" and len(crit):
        return "todos los críticos salen de crítico con mejoramiento estructural."
    if medida == "mitigar":
        return "sin críticos, pero ≥ 10 % de los inmuebles en alto: mejoramiento estructural."
    if medida == "vigilar":
        return "sin críticos ni concentración de altos: visita técnica y control de ocupación."
    return "riesgo bajo: comunicación preventiva y alertas a la zona."


# --------------------------------------------------------------------------- pipeline
def cargar(clean_dir: Path) -> tuple[pd.DataFrame, dict[str, float]]:
    inm = pd.read_csv(clean_dir / "inmuebles.csv", dtype={"codigo_predial": str})
    hog = pd.read_csv(clean_dir / "hogares.csv")
    costos = pd.read_csv(clean_dir / "costos_referencia.csv")
    social = (hog.assign(sisben=hog["grupo_sisben"].map(SISBEN),
                         sin_titulo=hog["tenencia"].eq("Posesión sin título").astype(float))
              .groupby("id_inmueble")[["sisben", "sin_titulo"]].mean())
    df = inm.merge(social, on="id_inmueble", how="left")
    df["sisben"] = df["sisben"].fillna(SISBEN["Sin encuesta"])
    df["sin_titulo"] = df["sin_titulo"].fillna(0.0)
    df["informal"] = df["tipo_ocupacion"].eq("Informal").astype(int)
    df["muro"] = _bool(df["tiene_muro_contencion"])
    df["nueva_sin_visita"] = _bool(df["nueva_sin_visita"]).astype(int)
    for col in ["num_personas", "num_hogares", "menores_5", "adultos_mayores",
                "personas_discapacidad", "eventos_previos"]:
        df[col] = df[col].fillna(0).astype(int)
    return df, dict(zip(costos["intervencion"], costos["costo_referencia_cop"].astype(float)))


def calcular(df: pd.DataFrame, costos: dict[str, float]) -> tuple[pd.DataFrame, pd.DataFrame]:
    df = df.copy()
    df["puntaje"] = puntaje(df)
    df["nivel"] = nivel(df["puntaje"])
    df["factores_top"] = _factores(df, df["puntaje"])
    mejorado = puntaje(df.assign(material_predominante="Bloque/concreto", estado_estructural="Bueno"))
    df["medida"] = _medida_inmueble(df, df["nivel"], mejorado)
    df["puntaje_despues"] = np.select(
        [df["medida"].eq("reubicar"), df["medida"].eq("mitigar")], [0.0, mejorado], df["puntaje"])
    df["nivel_despues"] = nivel(pd.Series(df["puntaje_despues"], index=df.index))
    df = df.sort_values(["puntaje", "id_inmueble"], ascending=[False, True], kind="mergesort")
    df["rank"] = range(1, len(df) + 1)
    return df, plan_zonas(df, costos)


COLUMNAS_RIESGO = [
    "id_inmueble", "id_zona", "barrio", "localidad", "tipo_amenaza", "latitud", "longitud",
    "puntaje", "nivel", "num_personas", "num_hogares", "menores_5", "adultos_mayores",
    "personas_discapacidad", "factores_top", "rank",
    # extras (la PWA ignora columnas que no conoce)
    "amenaza", "vul_fisica", "vul_social", "exposicion", "medida", "puntaje_despues",
    "nivel_despues", "model_version",
]


def validar(riesgo: pd.DataFrame, plan: pd.DataFrame, n_clean: int) -> None:
    assert len(riesgo) == n_clean and riesgo["id_inmueble"].is_unique, "inmuebles perdidos o duplicados"
    assert riesgo["puntaje"].between(0, 100).all(), "puntaje fuera de 0–100"
    assert riesgo["nivel"].isin([n for _, n in CORTES]).all(), "nivel inválido"
    assert sorted(riesgo["rank"]) == list(range(1, len(riesgo) + 1)), "rank no es 1..n"
    assert riesgo[["amenaza", "vul_fisica", "vul_social", "exposicion"]].stack().between(0, 1).all(), \
        "componente fuera de 0–1"
    assert (riesgo["puntaje_despues"] <= riesgo["puntaje"]).all(), "una medida subió el puntaje"
    assert set(plan["id_zona"]) == set(riesgo["id_zona"]), "zona sin plan"
    assert plan["medida"].isin(MEDIDAS).all() and plan["orden"].is_unique
    assert (plan["meta_reduccion_criticos"] <= plan["n_criticos"]).all()
    assert (plan[[f"personas_{m}" for m in MEDIDAS]].sum(axis=1) == plan["n_personas"]).all(), \
        "personas por medida no suman las de la zona"
    assert (plan["inmuebles_bajan_nivel"] >= plan["meta_reduccion_criticos"]).all()


def score(clean_dir: Path = DEFAULT_CLEAN, out_dirs: list[Path] | None = None) -> dict:
    out_dirs = DEFAULT_OUTS if out_dirs is None else out_dirs
    df, costos = cargar(clean_dir)
    df, plan = calcular(df, costos)
    df["amenaza"] = amenaza(df).round(3)
    df["vul_fisica"] = vul_fisica(df).round(3)
    df["vul_social"] = vul_social(df).round(3)
    df["exposicion"] = exposicion(df).round(3)
    df["model_version"] = MODEL_VERSION
    df["puntaje_despues"] = df["puntaje_despues"].round(1)
    riesgo = df[COLUMNAS_RIESGO]
    validar(riesgo, plan, len(df))

    niveles = [n for _, n in CORTES]
    crit = df[df["nivel"].eq("critico")]
    salen = crit[crit["nivel_despues"].ne("critico")]
    bajan = df[df["nivel_despues"].ne(df["nivel"])]
    reubicado = df["medida"].eq("reubicar")
    quedan = df[~reubicado]  # los reubicados dejan el territorio: se cuentan aparte, no como "bajo"
    resumen = {
        "model_version": MODEL_VERSION,
        "formula": "100 · Amenaza × (W_FISICA · Vul_física + W_SOCIAL · Vul_social) × Exposición",
        "pesos": {"W_FISICA": W_FISICA, "W_SOCIAL": W_SOCIAL, "vul_fisica": W_VF, "vul_social": W_VS},
        "cortes": {n: c for c, n in CORTES},
        "indicadores": {
            "inmuebles_por_nivel": df["nivel"].value_counts().reindex([n for _, n in CORTES], fill_value=0).to_dict(),
            "personas_por_nivel": df.groupby("nivel")["num_personas"].sum()
                                    .reindex([n for _, n in CORTES], fill_value=0).astype(int).to_dict(),
            "criticos": {"menores_5": int(crit["menores_5"].sum()),
                         "adultos_mayores": int(crit["adultos_mayores"].sum()),
                         "personas_discapacidad": int(crit["personas_discapacidad"].sum())},
            "medidas_por_inmueble": df["medida"].value_counts().reindex(MEDIDAS, fill_value=0).to_dict(),
            "meta_reduccion_criticos": int(plan["meta_reduccion_criticos"].sum()),
            "meta_reduccion_personas": int(plan["meta_reduccion_personas"].sum()),
            "meta_reduccion_vulnerables": {"menores_5": int(salen["menores_5"].sum()),
                                           "adultos_mayores": int(salen["adultos_mayores"].sum()),
                                           "personas_discapacidad": int(salen["personas_discapacidad"].sum()),
                                           "total": _vulnerables(salen)},
            "inmuebles_bajan_nivel": len(bajan),
            "personas_bajan_nivel": int(bajan["num_personas"].sum()),
            "criticos_despues": int(df["nivel_despues"].eq("critico").sum()),
            "inmuebles_por_nivel_despues": {**quedan["nivel_despues"].value_counts()
                                              .reindex(niveles, fill_value=0).astype(int).to_dict(),
                                            "reubicado": int(reubicado.sum())},
            "personas_por_nivel_despues": {**quedan.groupby("nivel_despues")["num_personas"].sum()
                                             .reindex(niveles, fill_value=0).astype(int).to_dict(),
                                           "reubicado": int(df.loc[reubicado, "num_personas"].sum())},
            "reduccion_riesgo_pct": round(100 * (1 - df["puntaje_despues"].sum() / df["puntaje"].sum()), 1),
            "construcciones_nuevas": {"detectadas": int(_bool(df["construccion_nueva"]).sum()),
                                      "sin_visita": int(df["nueva_sin_visita"].sum())},
            "costo_plan_cop": float(plan["costo_plan_cop"].sum()),
            "costo_no_actuar_cop": float(plan["costo_no_actuar_cop"].sum()),
        },
    }
    meta = json.dumps(resumen, ensure_ascii=False, indent=2) + "\n"
    for dest in out_dirs:
        dest.mkdir(parents=True, exist_ok=True)
        riesgo.to_csv(dest / "riesgo_inmuebles.csv", index=False)
        plan.to_csv(dest / "plan_zonas.csv", index=False)
        (dest / "score_meta.json").write_text(meta, encoding="utf-8")
    return resumen


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--clean", type=Path, default=DEFAULT_CLEAN, help="carpeta data/clean")
    ap.add_argument("--out", type=Path, action="append",
                    help="carpeta de salida (repetible). Default: data/derived y apps/web/public/data")
    ap.add_argument("--bd", action="store_true",
                    help="además publica el run en Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)")
    ap.add_argument("--forzar", action="store_true",
                    help="con --bd: publica aunque el run actual tenga los mismos archivos")
    args = ap.parse_args(argv)
    try:
        r = score(args.clean, args.out)
    except AssertionError as e:
        print(f"VALIDACIÓN FALLÓ: {e}", file=sys.stderr)
        return 1
    ind = r["indicadores"]
    print(f"OK {r['model_version']} -> {', '.join(str(d) for d in (args.out or DEFAULT_OUTS))}")
    print(f"  niveles: {ind['inmuebles_por_nivel']}")
    print(f"  críticos: {ind['criticos']}")
    print(f"  medidas: {ind['medidas_por_inmueble']}")
    print(f"  meta: {ind['meta_reduccion_criticos']} críticos y {ind['meta_reduccion_personas']} personas "
          f"salen de crítico (quedan {ind['criticos_despues']}); vulnerables: {ind['meta_reduccion_vulnerables']}")
    print(f"  bajan de nivel: {ind['inmuebles_bajan_nivel']} inmuebles, {ind['personas_bajan_nivel']} personas")
    if args.bd:
        # Los CSV ya quedaron escritos: si la BD falla se conservan y se puede reintentar con --bd.
        from persistir_score import BDError, persistir_score
        try:
            res = persistir_score((args.out or DEFAULT_OUTS)[0], forzar=args.forzar)
        except BDError as e:
            print(f"BD FALLÓ (CSV conservados): {e}", file=sys.stderr)
            return 1
        if res["omitido"]:
            print(f"BD: omitido (sin cambios), run actual {res['model_run_id']}")
        else:
            print(f"BD: publicado model_run {res['model_run_id']} "
                  f"({res['riesgo']} riesgo_inmueble, {res['plan']} plan_zona)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
