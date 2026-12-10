#!/usr/bin/env python3
"""Worker de ingest: lluvia IDEAM + eventos UNGRD (datos.gov.co) -> data/raw/ingest/.

Solo consulta las fuentes de docs/APIS_CIENCIA_DATOS.md que se refrescan. Sin dependencias
(stdlib). Salidas, todas JSON y sin datos personales:

    lluvia_ideam.json    estaciones de Barranquilla: mm por ventana de 1 h / 3 h / 24 h + serie de 10 min
    lluvia_zonas.json    cruce con zonas: estación IDEAM más cercana, umbral de la zona y estado (stub)
    ungrd_atlantico.json emergencias UNGRD de Atlántico normalizadas + agregados por evento y año

Uso (desde la raíz del repo):
    python packages/worker/ingest.py all
    python packages/worker/ingest.py lluvia --horas 48
    python packages/worker/ingest.py ungrd --out /tmp/ingest
    python packages/worker/ingest.py all --cada 60        # bucle: lluvia cada 60 min, UNGRD 1x día

Opcional: SODA_APP_TOKEN en el entorno (cabecera X-App-Token) para subir el límite de peticiones.
Exit code 1 si alguna fuente falla; los archivos anteriores se conservan (escritura atómica).
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = REPO_ROOT / "data" / "raw" / "ingest"
DEFAULT_ZONAS = REPO_ROOT / "data" / "raw" / "sample_datos_reto_prevencion" / "zonas_amenaza.geojson"

PORTAL = "https://www.datos.gov.co"
IDEAM_LLUVIA = "s54a-sgyg"
# UNGRD publica un dataset por periodo. Ninguno se refresca a diario: el 4fd8-ptcr (el del doc)
# es solo 2019 y el V2 (2343-nuqp) es 2025. Se leen los dos y cada fuente reporta su fecha de carga.
UNGRD_DATASETS = [
    {"id": "2343-nuqp", "campos": {"fallecidos": "muertos", "desaparecidos": "desapa",
                                   "viviendas_destruidas": "viv_destru", "viviendas_averiadas": "viv_aver"}},
    {"id": "4fd8-ptcr", "campos": {"fallecidos": "fallecidos", "desaparecidos": "desaparecidos",
                                   "viviendas_destruidas": "viviendas_destruidas",
                                   "viviendas_averiadas": "viviendas_averiadas"}},
]
UNGRD_COMUNES = ["fecha", "municipio", "evento", "heridos", "personas", "familias", "hectareas"]

# Tipo de evento UNGRD -> amenaza del reto (el resto va a "otros").
EVENTO_A_AMENAZA = {
    "INUNDACION": "inundacion", "CRECIENTE SUBITA": "inundacion", "AVENIDA TORRENCIAL": "inundacion",
    "MOVIMIENTO EN MASA": "deslizamiento", "DESLIZAMIENTO": "deslizamiento",
    "INCENDIO FORESTAL": "incendio_forestal", "INCENDIO DE COBERTURA VEGETAL": "incendio_forestal",
}

PASO_MIN = 10            # IDEAM reporta cada 10 min
OBS_POR_HORA = 60 // PASO_MIN
VIGENTE_HORAS = 3        # más viejo que esto, el dato no es "de ahora"
VIGILANCIA = 0.7         # >= 70 % del umbral: vigilancia
UA = "territorio-previene-worker/1.0"


# --------------------------------------------------------------------------- red
def _get(url: str, params: dict | None = None, intentos: int = 3, timeout: int = 60):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if os.environ.get("SODA_APP_TOKEN"):
        headers["X-App-Token"] = os.environ["SODA_APP_TOKEN"]
    for i in range(intentos):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=timeout) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            if i == intentos - 1:
                raise RuntimeError(f"{url}: {e}") from e
            time.sleep(2 ** (i + 1))


def soda(dataset: str, **params):
    return _get(f"{PORTAL}/resource/{dataset}.json", params)


def meta_dataset(dataset: str) -> dict:
    """Nombre, frecuencia declarada y fecha de la última carga de filas del portal."""
    v = _get(f"{PORTAL}/api/views/{dataset}.json")
    cargado = v.get("rowsUpdatedAt")
    frec = (v.get("metadata", {}).get("custom_fields", {}).get("Información de Datos", {})
            .get("Frecuencia de Actualización"))
    return {"dataset": dataset, "nombre": v.get("name"), "frecuencia_declarada": frec,
            "filas_cargadas_en": datetime.fromtimestamp(cargado, timezone.utc).isoformat() if cargado else None,
            "portal": f"{PORTAL}/d/{dataset}"}


def _escribir(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.replace(path)


def _ahora() -> datetime:
    return datetime.now(timezone.utc)


def _num(x, default: float = 0.0) -> float:
    try:
        v = float(x)
        return v if math.isfinite(v) else default
    except (TypeError, ValueError):
        return default


# --------------------------------------------------------------------------- lluvia
def ventanas(obs: list[tuple[datetime, float]]) -> dict:
    """mm acumulados en 1 h / 3 h / 24 h terminando en la última observación y el máximo de 1 h móvil."""
    obs = sorted(obs)
    fin = obs[-1][0]

    def suma(horas: int) -> tuple[float, int]:
        d = [mm for t, mm in obs if fin - timedelta(hours=horas) < t <= fin]
        return round(sum(d), 2), len(d)

    mm_1h, n_1h = suma(1)
    mm_1h_max = 0.0
    for t, _ in obs:
        mm_1h_max = max(mm_1h_max, sum(mm for u, mm in obs if t - timedelta(hours=1) < u <= t))
    return {"ultima_observacion": fin.isoformat(timespec="minutes"),
            "mm_ultima_obs": obs[-1][1], "mm_1h": mm_1h, "obs_en_1h": n_1h,
            "mm_3h": suma(3)[0], "mm_24h": suma(24)[0], "mm_1h_max_24h": round(mm_1h_max, 2),
            "cobertura_1h_ok": n_1h >= OBS_POR_HORA - 1}


def ingest_lluvia(horas: int = 24) -> dict:
    """Trae las observaciones de Barranquilla de las últimas `horas` publicadas (ancladas a la última
    observación del dataset, no al reloj: IDEAM publica en lote y con retraso)."""
    where = "upper(municipio) like '%BARRANQUILLA%'"
    ultima = soda(IDEAM_LLUVIA, **{"$select": "max(fechaobservacion)", "$where": where})
    if not ultima or not ultima[0].get("max_fechaobservacion"):
        raise RuntimeError("IDEAM: sin observaciones para Barranquilla")
    fin = datetime.fromisoformat(ultima[0]["max_fechaobservacion"])
    desde = (fin - timedelta(hours=horas)).strftime("%Y-%m-%dT%H:%M:%S")
    filas = soda(IDEAM_LLUVIA, **{"$where": f"{where} AND fechaobservacion > '{desde}'",
                                  "$order": "fechaobservacion ASC", "$limit": 50000})
    por_estacion: dict[str, dict] = {}
    series: dict[str, list[tuple[datetime, float]]] = defaultdict(list)
    descartadas = 0
    for r in filas:
        mm = _num(r.get("valorobservado"), default=float("nan"))
        if not math.isfinite(mm) or mm < 0:  # vacío, texto o centinela negativo: no es lluvia
            descartadas += 1
            continue
        cod = r["codigoestacion"]
        series[cod].append((datetime.fromisoformat(r["fechaobservacion"]), mm))
        por_estacion.setdefault(cod, {"codigo": cod, "nombre": r["nombreestacion"].split(" [")[0].strip(),
                                      "latitud": _num(r["latitud"]), "longitud": _num(r["longitud"])})
    estaciones = []
    for cod, est in sorted(por_estacion.items()):
        v = ventanas(series[cod])
        estaciones.append({**est, **v, "serie_10min": [[t.isoformat(timespec="minutes"), mm]
                                                       for t, mm in sorted(series[cod])]})
    ahora_col = (_ahora() - timedelta(hours=5)).replace(tzinfo=None)  # hora de Colombia (UTC-5, sin DST)
    retraso = round((ahora_col - fin).total_seconds() / 3600, 1)
    return {
        "fuente": meta_dataset(IDEAM_LLUVIA),
        "consulta": {"municipio": "Barranquilla", "horas": horas, "desde": desde,
                     "observaciones": len(filas), "descartadas": descartadas},
        "generado_en": _ahora().isoformat(timespec="seconds"),
        "ultima_observacion_dataset": fin.isoformat(timespec="minutes"),
        "retraso_horas": retraso,
        "tiempo_real": retraso <= VIGENTE_HORAS,
        "nota": ("IDEAM mide cada 10 min pero el portal publica en lote diario con retraso; si tiempo_real es "
                 "false, los mm son de la última ventana publicada, no de ahora."),
        "estaciones": estaciones,
    }


# --------------------------------------------------------------------------- zonas
def _haversine_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(a))


def zonas_desde_geojson(path: Path) -> list[dict]:
    """Una fila por zona: centroide (promedio de vértices de su polígono exterior) y umbral de lluvia."""
    zonas: dict[str, dict] = {}
    for f in json.loads(path.read_text(encoding="utf-8"))["features"]:
        p = f["properties"]
        if p.get("elemento") != "zona":
            continue
        pts = f["geometry"]["coordinates"][0]
        z = zonas.setdefault(p["id_zona"], {"id_zona": p["id_zona"], "tipo_amenaza": p["tipo_amenaza"],
                                            "umbral_mm_h": p.get("umbral_lluvia_mm_h"), "_pts": []})
        z["_pts"] += pts
    out = []
    for z in zonas.values():
        pts = z.pop("_pts")
        z["longitud"] = sum(p[0] for p in pts) / len(pts)
        z["latitud"] = sum(p[1] for p in pts) / len(pts)
        out.append(z)
    return sorted(out, key=lambda z: z["id_zona"])


def estado_zona(mm_1h_max: float | None, umbral: float | None) -> str:
    if umbral is None:
        return "sin_umbral"          # incendio forestal: la señal no es lluvia
    if mm_1h_max is None:
        return "sin_dato"
    if mm_1h_max >= umbral:
        return "sobre_umbral"
    return "vigilancia" if mm_1h_max >= VIGILANCIA * umbral else "normal"


def cruzar_zonas(lluvia: dict, zonas: list[dict]) -> dict:
    """Cada zona toma la estación IDEAM más cercana a su centroide y compara con su umbral (mm/h).
    Stub documentado: las zonas del sample son sintéticas, así que la cercanía es solo una asignación de demo."""
    filas = []
    for z in zonas:
        est = min(lluvia["estaciones"], default=None,
                  key=lambda e: _haversine_km(z["latitud"], z["longitud"], e["latitud"], e["longitud"]))
        if est is None:
            filas.append({**z, "estacion": None, "estado": estado_zona(None, z["umbral_mm_h"])})
            continue
        filas.append({
            "id_zona": z["id_zona"], "tipo_amenaza": z["tipo_amenaza"],
            "estacion_ideam": est["codigo"], "estacion_nombre": est["nombre"],
            "distancia_km": round(_haversine_km(z["latitud"], z["longitud"], est["latitud"], est["longitud"]), 1),
            "umbral_mm_h": z["umbral_mm_h"], "mm_1h": est["mm_1h"], "mm_1h_max_24h": est["mm_1h_max_24h"],
            "ratio_umbral": round(est["mm_1h_max_24h"] / z["umbral_mm_h"], 2) if z["umbral_mm_h"] else None,
            "estado": estado_zona(est["mm_1h_max_24h"], z["umbral_mm_h"]),
            "ultima_observacion": est["ultima_observacion"],
        })
    return {
        "generado_en": lluvia["generado_en"],
        "ventana": "máximo de 1 h móvil dentro de las últimas horas publicadas (ver lluvia_ideam.json)",
        "retraso_horas": lluvia["retraso_horas"], "tiempo_real": lluvia["tiempo_real"],
        "estados": {"sobre_umbral": "mm_1h >= umbral", "vigilancia": f">= {int(VIGILANCIA * 100)} % del umbral",
                    "normal": "bajo vigilancia", "sin_umbral": "zona sin umbral de lluvia (incendio)",
                    "sin_dato": "sin estación"},
        "nota": ("STUB: las zonas del sample son sintéticas; la estación es la más cercana al centroide de la "
                 "zona. El rescore del factor lluvia dentro de score.py queda pendiente."),
        "zonas": filas,
    }


# --------------------------------------------------------------------------- UNGRD
def _fila_ungrd(r: dict, campos: dict, dataset: str) -> dict:
    ev = (r.get("evento") or "").strip().upper()
    out = {"fecha": (r.get("fecha") or "")[:10], "municipio": (r.get("municipio") or "").strip().upper(),
           "evento": ev, "amenaza_reto": EVENTO_A_AMENAZA.get(ev, "otros")}
    for k in UNGRD_COMUNES[3:]:
        out[k] = int(_num(r.get(k)))
    for k, origen in campos.items():
        out[k] = int(_num(r.get(origen)))
    out["dataset"] = dataset
    return out  # sin `comentarios` ni otros campos de texto libre: minimización de datos


def agregar_ungrd(filas: list[dict]) -> dict:
    claves = ["n", "personas", "familias", "viviendas_destruidas", "viviendas_averiadas", "fallecidos"]

    def acumular(grupo):
        t = {k: 0 for k in claves}
        for r in grupo:
            t["n"] += 1
            for k in claves[1:]:
                t[k] += r[k]
        return t

    def por(clave, solo=None):
        g = defaultdict(list)
        for r in filas:
            if solo is None or solo(r):
                g[clave(r)].append(r)
        return {k: acumular(v) for k, v in sorted(g.items(), key=lambda kv: -len(kv[1]))}

    return {"total": acumular(filas), "por_evento": por(lambda r: r["evento"]),
            "por_amenaza_reto": por(lambda r: r["amenaza_reto"]),
            "por_anio": por(lambda r: r["fecha"][:4]),
            "barranquilla_por_evento": por(lambda r: r["evento"], solo=lambda r: r["municipio"] == "BARRANQUILLA")}


def ingest_ungrd() -> dict:
    filas, fuentes, vistos = [], [], set()  # vistos: filas de datasets anteriores (solo se deduplica entre datasets)
    for ds in UNGRD_DATASETS:
        crudo = soda(ds["id"], **{"$where": "upper(departamento) like '%ATLANT%'", "$order": "fecha ASC",
                                  "$limit": 5000})
        nuevas, claves = 0, set()
        for r in crudo:
            f = _fila_ungrd(r, ds["campos"], ds["id"])
            clave = tuple(f[k] for k in f if k != "dataset")
            claves.add(clave)
            # dos eventos idénticos dentro de un mismo dataset son eventos distintos: se conservan
            if clave not in vistos:
                filas.append(f)
                nuevas += 1
        vistos |= claves
        fechas = [f["fecha"] for f in filas if f["dataset"] == ds["id"] and f["fecha"]]
        fuentes.append({**meta_dataset(ds["id"]), "filas_atlantico": nuevas,
                        "rango_fechas": [min(fechas), max(fechas)] if fechas else None})
    if not filas:
        raise RuntimeError("UNGRD: sin filas de Atlántico")
    filas.sort(key=lambda f: (f["fecha"], f["municipio"], f["evento"]))
    return {"fuentes": fuentes, "generado_en": _ahora().isoformat(timespec="seconds"),
            "nota": ("Ningún dataset UNGRD de datos.gov.co se refresca a diario: cada uno cubre un año. Sirve "
                     "como histórico de impacto (costo de oportunidad), no como señal en vivo."),
            "agregados": agregar_ungrd(filas), "eventos": filas}


# --------------------------------------------------------------------------- CLI
def _avisar(fallos: list[str]) -> None:
    """Alertas de lluvia ya en la BD -> la web envía los avisos push por zona (#68). Apagado sin PUSH_DESPACHO_*."""
    from avisos import despachar  # import tardío: sin --bd no hace falta
    try:
        r = despachar()
        if r is not None:
            print(f"push: {r}")
    except Exception as e:  # noqa: BLE001 — la lluvia ya quedó guardada; el despacho se reintenta en la próxima corrida
        fallos.append(f"push: {e}")


def correr(fuente: str, out: Path, horas: int, zonas: Path, bd: bool = False) -> list[str]:
    fallos = []
    if fuente in ("lluvia", "all"):
        try:
            lluvia = ingest_lluvia(horas)
            _escribir(out / "lluvia_ideam.json", lluvia)
            _escribir(out / "lluvia_zonas.json", cruzar_zonas(lluvia, zonas_desde_geojson(zonas)))
            est = lluvia["estaciones"]
            print(f"lluvia: {len(est)} estaciones, última obs {lluvia['ultima_observacion_dataset']} "
                  f"(retraso {lluvia['retraso_horas']} h, tiempo_real={lluvia['tiempo_real']})")
        except Exception as e:  # noqa: BLE001 — una fuente caída no debe tumbar a la otra
            fallos.append(f"lluvia: {e}")
    if fuente in ("ungrd", "all"):
        try:
            u = ingest_ungrd()
            _escribir(out / "ungrd_atlantico.json", u)
            print(f"ungrd: {len(u['eventos'])} eventos de Atlántico de {len(u['fuentes'])} datasets")
        except Exception as e:  # noqa: BLE001
            fallos.append(f"ungrd: {e}")
    if bd:
        # Los JSON ya están escritos: si la BD falla no se pierde nada y se reintenta con --bd.
        ok = [n for n in ("lluvia", "ungrd") if fuente in (n, "all") and not any(f.startswith(n) for f in fallos)]
        try:
            from persistir import persistir  # import tardío: sin --bd no hace falta
            for n in ok:
                resumen, fb = persistir(out, n)
                fallos += fb
                if n in resumen:
                    print(f"bd {n}: {resumen[n]}")
                if n == "lluvia" and "lluvia" in resumen:
                    _avisar(fallos)
        except Exception as e:  # noqa: BLE001
            fallos.append(f"bd: {e}")
    for f in fallos:
        print(f"ERROR {f}", file=sys.stderr)
    return fallos


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("fuente", choices=["lluvia", "ungrd", "all"])
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--horas", type=int, default=24, help="ventana de lluvia en horas (default 24)")
    ap.add_argument("--zonas", type=Path, default=DEFAULT_ZONAS, help="zonas_amenaza.geojson")
    ap.add_argument("--cada", type=int, metavar="MIN", help="repetir cada MIN minutos (UNGRD solo 1 vez al día)")
    ap.add_argument("--bd", action="store_true",
                    help="además de los JSON, persistir en Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)")
    a = ap.parse_args(argv)
    if not a.cada:
        return 1 if correr(a.fuente, a.out, a.horas, a.zonas, a.bd) else 0
    ultimo_ungrd = 0.0
    while True:
        fuente = a.fuente
        if fuente == "all" and time.time() - ultimo_ungrd < 86400:
            fuente = "lluvia"
        fallos = correr(fuente, a.out, a.horas, a.zonas, a.bd)
        if fuente in ("ungrd", "all") and not any(f.startswith("ungrd") for f in fallos):
            ultimo_ungrd = time.time()
        time.sleep(a.cada * 60)


if __name__ == "__main__":
    sys.exit(main())
