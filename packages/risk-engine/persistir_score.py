"""Publica el score en Postgres (Supabase): model_run + riesgo_inmueble + plan_zona (issue #50).

Dual-write L1: score.py escribe los CSV (fuente y fallback de la PWA) y, con --bd, este módulo carga
en la BD exactamente lo que quedó en data/derived. No toca incidente_potencial (eso es el worker, #64).

Flujo:
  1. sha256 de riesgo_inmuebles.csv + plan_zonas.csv + score_meta.json. Si el run actual ya tiene ese
     hash, no se escribe nada (un cron no acumula runs idénticos). `forzar=True` lo salta.
  2. model_run con is_current=false (pesos, cortes, indicadores en jsonb).
  3. riesgo_inmueble (lotes de 500) y plan_zona.
  4. RPC publicar_model_run: desmarca el run anterior y marca este en una sola transacción.
  Si algo falla antes de publicar, se borra el run a medias (cascade) y se relanza el error.

Credenciales: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (cliente compartido packages/worker/bd.py).
"""
from __future__ import annotations

import csv
import hashlib
import json
import math
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "worker"))
from bd import BDError, Supabase  # noqa: E402

ARCHIVOS = ("riesgo_inmuebles.csv", "plan_zonas.csv", "score_meta.json")
PREFIJO_NOTA = "score.py sha256:"
SOLO_CSV = {"model_version"}  # columnas del CSV que no existen en riesgo_inmueble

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


def huella(derived: Path) -> str:
    h = hashlib.sha256()
    for nombre in ARCHIVOS:
        h.update(nombre.encode() + b"\0" + (derived / nombre).read_bytes() + b"\0")
    return h.hexdigest()


def _valor(col: str, v: str):
    if v is None or v == "":
        return None
    if col in INT_COLS:
        return int(float(v))
    if col in NUM_COLS:
        f = float(v)
        return f if math.isfinite(f) else None
    return v


def _filas(path: Path) -> list[dict]:
    with path.open(encoding="utf-8", newline="") as f:
        return [{k: _valor(k, v) for k, v in r.items() if k not in SOLO_CSV} for r in csv.DictReader(f)]


def _run_actual(db: Supabase) -> dict | None:
    filas = db.seleccionar("model_run", select="id,source_note", is_current="eq.true", limit="1")
    return filas[0] if filas else None


def persistir_score(derived: Path, db: Supabase | None = None, forzar: bool = False) -> dict:
    db = db or Supabase.desde_env()
    firma = huella(derived)
    nota = PREFIJO_NOTA + firma

    actual = _run_actual(db)
    if actual and actual.get("source_note") == nota and not forzar:
        return {"model_run_id": actual["id"], "riesgo": 0, "plan": 0, "omitido": True}

    meta = json.loads((derived / "score_meta.json").read_text(encoding="utf-8"))
    riesgo = _filas(derived / "riesgo_inmuebles.csv")
    plan = _filas(derived / "plan_zonas.csv")
    if not riesgo or not plan:
        raise BDError("data/derived vacío: corre score.py antes de persistir")

    rid = str(uuid.uuid4())
    db.insertar("model_run", [{
        "id": rid, "model_version": meta["model_version"], "formula": meta.get("formula"),
        "pesos": meta.get("pesos"), "cortes": meta.get("cortes"), "indicadores": meta.get("indicadores"),
        "is_current": False, "source_note": nota,
    }])
    try:
        db.insertar("riesgo_inmueble", [{"model_run_id": rid, **r} for r in riesgo])
        db.insertar("plan_zona", [{"model_run_id": rid, **p} for p in plan])
        db.rpc("publicar_model_run", {"p_id": rid})
    except BDError:
        try:
            db.borrar("model_run", {"id": f"eq.{rid}", "is_current": "eq.false"})
        except BDError as e:  # la limpieza no debe tapar el error original
            print(f"aviso: no se pudo borrar el run a medias {rid}: {e}", file=sys.stderr)
        raise
    return {"model_run_id": rid, "riesgo": len(riesgo), "plan": len(plan), "omitido": False}
