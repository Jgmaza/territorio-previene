#!/usr/bin/env python3
"""Bootstrap riesgo_inmuebles + plan_zonas from sample (MVP stub until official engine)."""
from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / "data/raw/sample_datos_reto_prevencion"
OUTS = [ROOT / "data/derived", ROOT / "apps/web/public/data"]

AMENAZA = {"alta": 1.0, "media": 0.65, "baja": 0.35}
MAT = {
    "Materiales recuperados": 1.0,
    "Madera": 0.85,
    "Bahareque": 0.75,
    "Mixto": 0.55,
    "Bloque/concreto": 0.35,
    "": 0.6,
}
EST = {"Malo": 1.0, "Regular": 0.6, "Bueno": 0.25, "": 0.55}
SIS = {"A": 1.0, "B": 0.75, "C": 0.5, "D": 0.3, "Sin encuesta": 0.55}


def main() -> None:
    hog_sis: dict[str, list[str]] = defaultdict(list)
    with open(RAW / "hogares.csv", newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            hog_sis[r["id_inmueble"]].append(r.get("grupo_sisben") or "Sin encuesta")

    seen: set[str] = set()
    rows: list[dict] = []
    with open(RAW / "inmuebles.csv", newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            iid = r["id_inmueble"]
            if iid in seen:
                continue
            seen.add(iid)
            try:
                lat, lon = float(r["latitud"]), float(r["longitud"])
            except ValueError:
                continue
            if lat < 0 and lon > 0:
                lat, lon = lon, lat
            if not (10.2 <= lat <= 11.2 and -75.2 <= lon <= -74.5):
                if 10.2 <= lon <= 11.2 and -75.2 <= lat <= -74.5:
                    lat, lon = lon, lat
            a = AMENAZA.get((r.get("nivel_amenaza") or "").lower(), 0.5)
            vf = 0.5 * MAT.get(r.get("material_predominante") or "", 0.6) + 0.5 * EST.get(
                r.get("estado_estructural") or "", 0.55
            )
            if (r.get("tipo_ocupacion") or "").lower() == "informal":
                vf = min(1.0, vf + 0.15)
            sis_vals = [SIS.get(x, 0.55) for x in hog_sis.get(iid, ["Sin encuesta"])]
            vs = sum(sis_vals) / len(sis_vals)
            try:
                nper = max(1, int(float(r.get("num_personas") or 1)))
            except ValueError:
                nper = 1
            exp = min(1.0, 0.4 + 0.05 * nper)
            score = round(100 * a * (0.55 * vf + 0.45 * vs) * exp, 1)
            score = max(0.0, min(100.0, score))
            if score >= 75:
                nivel = "critico"
            elif score >= 55:
                nivel = "alto"
            elif score >= 35:
                nivel = "medio"
            else:
                nivel = "bajo"
            factores = []
            if a >= 0.9:
                factores.append("amenaza_alta")
            if vf >= 0.7:
                factores.append("vul_fisica")
            if vs >= 0.7:
                factores.append("vul_social")
            if (r.get("tipo_ocupacion") or "").lower() == "informal":
                factores.append("ocupacion_informal")
            try:
                menores = int(float(r.get("menores_5") or 0))
                mayores = int(float(r.get("adultos_mayores") or 0))
                disc = int(float(r.get("personas_discapacidad") or 0))
                hogares = int(float(r.get("num_hogares") or 1))
            except ValueError:
                menores = mayores = disc = 0
                hogares = 1
            rows.append(
                {
                    "id_inmueble": iid,
                    "id_zona": r.get("id_zona") or "",
                    "barrio": r.get("barrio") or "",
                    "localidad": r.get("localidad") or "",
                    "tipo_amenaza": r.get("tipo_amenaza") or "",
                    "latitud": f"{lat:.6f}",
                    "longitud": f"{lon:.6f}",
                    "puntaje": score,
                    "nivel": nivel,
                    "num_personas": nper,
                    "num_hogares": hogares,
                    "menores_5": menores,
                    "adultos_mayores": mayores,
                    "personas_discapacidad": disc,
                    "factores_top": "|".join(factores[:4]) or "baseline",
                }
            )

    rows.sort(key=lambda x: -float(x["puntaje"]))
    for i, r in enumerate(rows, 1):
        r["rank"] = i

    by_z: dict[str, list] = defaultdict(list)
    for r in rows:
        by_z[r["id_zona"]].append(r)

    cost_mitigar = 28_000_000
    cost_reubicar = 135_000_000
    plan = []
    for zid, items in by_z.items():
        if not zid:
            continue
        crit = [x for x in items if x["nivel"] == "critico"]
        alto = [x for x in items if x["nivel"] in ("critico", "alto")]
        tipo = items[0]["tipo_amenaza"]
        avg = sum(float(x["puntaje"]) for x in items) / len(items)
        n_fam = sum(int(x["num_hogares"]) for x in items)
        n_per = sum(int(x["num_personas"]) for x in items)
        if len(crit) >= 3 or avg >= 70:
            medida = "reubicar" if tipo != "incendio_forestal" and len(crit) >= 5 else "mitigar"
        elif avg >= 50:
            medida = "vigilar"
        else:
            medida = "comunicar"
        costo_mit = len(alto) * cost_mitigar
        costo_reu = len(crit) * cost_reubicar
        if medida == "reubicar":
            meta = len(crit)
            costo_oportunidad = costo_reu
        elif medida == "mitigar":
            meta = int(len(crit) * 0.8)
            costo_oportunidad = costo_mit
        elif medida == "vigilar":
            meta = 0
            costo_oportunidad = len(items) * 350_000
        else:
            meta = 0
            costo_oportunidad = len(items) * 350_000
        plan.append(
            {
                "id_zona": zid,
                "tipo_amenaza": tipo,
                "medida": medida,
                "orden": 0,
                "n_inmuebles": len(items),
                "n_hogares": n_fam,
                "n_personas": n_per,
                "n_criticos": len(crit),
                "puntaje_promedio": round(avg, 1),
                "meta_reduccion_criticos": meta,
                "costo_mitigar_cop": costo_mit,
                "costo_reubicar_cop": costo_reu,
                "costo_oportunidad_estimado_cop": costo_oportunidad,
                "justificacion": f"Zona {zid}: {len(crit)} críticos, avg={avg:.0f}; medida={medida}",
            }
        )

    plan.sort(key=lambda x: (0 if x["medida"] == "reubicar" else 1 if x["medida"] == "mitigar" else 2 if x["medida"] == "vigilar" else 3, -x["n_criticos"]))
    for i, p in enumerate(plan, 1):
        p["orden"] = i

    fields = list(rows[0].keys())
    pf = list(plan[0].keys())
    for dest in OUTS:
        dest.mkdir(parents=True, exist_ok=True)
        with open(dest / "riesgo_inmuebles.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=fields)
            w.writeheader()
            w.writerows(rows)
        with open(dest / "plan_zonas.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=pf)
            w.writeheader()
            w.writerows(plan)
        print("wrote", dest)

    print(f"inmuebles={len(rows)} zonas={len(plan)}")


if __name__ == "__main__":
    main()
