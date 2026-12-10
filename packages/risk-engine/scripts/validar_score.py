#!/usr/bin/env python3
"""Validación del puntaje ponderado (números de docs/MODELO_RIESGO.md).

1. Dirección: cada variable de amenaza, sola, se asocia con eventos previos en el sentido esperado.
2. Sensibilidad: cuánto cambia el ranking y los niveles si cada peso se mueve ±20 %.
3. Población vulnerable en crítico.

Uso (desde la raíz del repo, después de clean_sample.py):
    python packages/risk-engine/scripts/validar_score.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import score as S  # noqa: E402

TOP_N = 100


def direccion(df: pd.DataFrame) -> None:
    print("1. Dirección (Spearman con eventos_previos, dentro de su tipo de amenaza)")
    checks = [
        ("inundacion", "distancia_cauce_m", "-", "más lejos del cauce, menos eventos"),
        ("deslizamiento", "pendiente_terreno_pct", "+", "más pendiente, más eventos"),
        ("deslizamiento", "muro", "-", "con muro, menos eventos"),
        ("incendio_forestal", "distancia_vegetacion_m", "-", "más lejos de la vegetación, menos eventos"),
    ]
    for tipo, col, signo, txt in checks:
        d = df[df["tipo_amenaza"].eq(tipo)]
        rho = d[col].astype(float).corr(d["eventos_previos"], method="spearman")
        ok = (rho < 0) if signo == "-" else (rho > 0)
        print(f"   {'OK ' if ok else 'NO '} {tipo:18s} {col:24s} rho={rho:+.2f}  ({txt})")
    tasa = df.groupby("nivel_amenaza")["eventos_previos"].apply(lambda s: (s > 0).mean())
    print("   tasa con eventos por nivel_amenaza:", tasa.round(2).to_dict())


def _ranking(df: pd.DataFrame, costos: dict) -> pd.DataFrame:
    r, _ = S.calcular(df, costos)
    return r.set_index("id_inmueble")[["puntaje", "nivel"]]


def sensibilidad(df: pd.DataFrame, costos: dict, base: pd.DataFrame) -> None:
    print(f"2. Sensibilidad: cada peso ±20 % (renormalizando su grupo). Top-{TOP_N} que se mantiene y "
          "% de inmuebles que cambian de nivel")
    top_base = set(base["puntaje"].nlargest(TOP_N).index)
    peor_top, peor_nivel = 100.0, 0.0

    def correr(etiqueta: str) -> None:
        nonlocal peor_top, peor_nivel
        r = _ranking(df, costos)
        top = len(top_base & set(r["puntaje"].nlargest(TOP_N).index)) / TOP_N * 100
        cambia = (r["nivel"].reindex(base.index) != base["nivel"]).mean() * 100
        peor_top, peor_nivel = min(peor_top, top), max(peor_nivel, cambia)
        print(f"   {etiqueta:32s} top-{TOP_N} {top:5.0f} %   cambian de nivel {cambia:4.1f} %")

    for f in (0.8, 1.2):
        S.W_FISICA, S.W_SOCIAL = 0.5 * f, 1 - 0.5 * f
        correr(f"W_FISICA={S.W_FISICA:.2f}")
    S.W_FISICA, S.W_SOCIAL = 0.5, 0.5
    for grupo in ("W_VF", "W_VS"):
        orig = dict(getattr(S, grupo))
        for k in orig:
            for f in (0.8, 1.2):
                w = dict(orig)
                w[k] *= f
                tot = sum(w.values())
                setattr(S, grupo, {kk: v / tot for kk, v in w.items()})
                correr(f"{grupo}[{k}] ×{f}")
        setattr(S, grupo, orig)
    print(f"   peor caso: top-{TOP_N} {peor_top:.0f} % · cambian de nivel {peor_nivel:.1f} %")


def vulnerables(base_full: pd.DataFrame) -> None:
    print("3. Población vulnerable por nivel")
    g = base_full.groupby("nivel")[["num_personas", "menores_5", "adultos_mayores", "personas_discapacidad"]].sum()
    print(g.reindex([n for _, n in S.CORTES]).to_string())
    crit = base_full[base_full["nivel"].eq("critico")]
    print(f"   mediana de personas: críticos {crit['num_personas'].median():.0f} vs total "
          f"{base_full['num_personas'].median():.0f}")


def main() -> int:
    df, costos = S.cargar(S.DEFAULT_CLEAN)
    full, _ = S.calcular(df, costos)
    direccion(df)
    sensibilidad(df, costos, full.set_index("id_inmueble")[["puntaje", "nivel"]])
    vulnerables(full)
    return 0


if __name__ == "__main__":
    sys.exit(main())
