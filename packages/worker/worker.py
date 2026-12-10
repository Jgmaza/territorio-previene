#!/usr/bin/env python3
"""Worker de Territorio Previene: fetch de fuentes + plan de mejoramiento por inmueble con cola.

Cada ciclo:
  1. FETCH     lluvia IDEAM (cada ciclo) y UNGRD (1 vez al día) -> data/raw/ingest/*.json  (ingest.py)
  2. ENCOLAR   una tarea `plan_inmueble` por inmueble; idempotente: solo se rehace lo que cambió.
               Prioridad: críticos y altos primero, y antes aún los de zonas con lluvia en vigilancia/sobre umbral.
  3. PROCESAR  la cola: plan base determinista (siempre) + narrativa con QVAC Fabric para críticos y altos
               (con reintentos y espera creciente; si Fabric no responde el plan base igual queda disponible).
  4. EXPORTAR  data/raw/ingest/planes_inmueble.json (+ Supabase con --bd)

    python packages/worker/worker.py ciclo               # un ciclo completo
    python packages/worker/worker.py ciclo --cada 60     # bucle: cada 60 min
    python packages/worker/worker.py ciclo --sin-fetch   # sin tocar las APIs (solo cola y planes)
    python packages/worker/worker.py ciclo --sin-llm     # solo plan base, sin llamar a Fabric
    python packages/worker/worker.py estado              # estado de la cola
    python packages/worker/worker.py reintentar          # devuelve a la cola las tareas muertas
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fabric  # noqa: E402
import ingest  # noqa: E402
import plan as planes  # noqa: E402
from cola import Cola  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "data" / "raw" / "ingest"
DERIVED = REPO / "data" / "derived"
CLEAN = REPO / "data" / "clean"
COLA_DB = REPO / "data" / "worker" / "cola.sqlite"
PROMPT = REPO / "prompts" / "plan_mejoramiento.md"
TIPO = "plan_inmueble"
PRIORIDAD_NIVEL = {"critico": 10, "alto": 20, "medio": 30, "bajo": 40}
BONO_LLUVIA = {"sobre_umbral": 10, "vigilancia": 5}  # se resta: sube en la cola


def _csv(p: Path) -> list[dict]:
    with p.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def cargar_insumos(derived: Path = DERIVED, clean: Path = CLEAN) -> dict:
    inm = {r["id_inmueble"]: r for r in _csv(clean / "inmuebles.csv")}
    costos = {r["intervencion"]: int(r["costo_referencia_cop"]) for r in _csv(clean / "costos_referencia.csv")}
    return {"riesgo": _csv(derived / "riesgo_inmuebles.csv"), "inmuebles": inm, "costos": costos}


def estados_lluvia(out: Path = OUT) -> dict[str, str]:
    p = out / "lluvia_zonas.json"
    if not p.exists():
        return {}
    return {z["id_zona"]: z["estado"] for z in json.loads(p.read_text(encoding="utf-8")).get("zonas", [])}


def encolar_planes(cola: Cola, ins: dict, lluvia: dict[str, str], ahora: float | None = None) -> dict[str, int]:
    """Una tarea por inmueble. El payload solo lleva los campos que usa el plan (nada de dirección, predial, avalúo ni coordenadas)."""
    campos_inm = ("distancia_cauce_m", "distancia_vegetacion_m", "pendiente_terreno_pct", "material_predominante",
                  "estado_estructural", "tiene_alcantarillado", "tiene_muro_contencion", "menores_5", "adultos_mayores",
                  "personas_discapacidad", "material_faltante", "estado_estructural_faltante", "nunca_visitado", "nueva_sin_visita")
    campos_r = ("id_inmueble", "id_zona", "barrio", "tipo_amenaza", "puntaje", "nivel", "rank", "medida", "puntaje_despues",
                "nivel_despues", "factores_top", "menores_5", "adultos_mayores", "personas_discapacidad", "num_personas", "num_hogares",
                "model_version")
    cuenta = {"nueva": 0, "cambiada": 0, "igual": 0, "en_proceso": 0, "sin_datos": 0}
    for r in ins["riesgo"]:
        inm = ins["inmuebles"].get(r["id_inmueble"])
        if inm is None:
            cuenta["sin_datos"] += 1
            continue
        prio = PRIORIDAD_NIVEL.get(r["nivel"], 50) - BONO_LLUVIA.get(lluvia.get(r["id_zona"], ""), 0)
        payload = {"inm": {k: inm.get(k) for k in campos_inm}, "r": {k: r.get(k) for k in campos_r}, "costos": ins["costos"]}
        cuenta[cola.encolar(TIPO, f"plan:{r['id_inmueble']}", payload, prio, ahora=ahora)] += 1
    return cuenta


def hacer_plan(cola: Cola, tarea: dict, usar_llm: bool, cfg: dict | None = None, ahora: datetime | None = None) -> None:
    """Plan base primero (se guarda ya), narrativa después. Si la narrativa falla, la excepción reintenta la tarea."""
    p = tarea["payload"]
    plan = tarea["resultado"] if tarea.get("resultado") else planes.construir_plan(p["inm"], p["r"], p["costos"], ahora)
    cola.guardar_resultado(tarea["id"], plan)
    if not usar_llm or plan["nivel"] not in planes.CON_NARRATIVA or plan["narrativa_origen"] == "qvac-fabric":
        return
    system = PROMPT.read_text(encoding="utf-8") if PROMPT.exists() else "Explica el plan en español, sin inventar cifras."
    texto = fabric.preguntar(system, json.dumps(planes.contexto_llm(plan), ensure_ascii=False), cfg)
    ok, motivo = planes.narrativa_valida(texto, plan)
    if not ok:
        # No se guarda: queda la plantilla. Se anota el motivo y se reintenta (el modelo no es determinista).
        plan["narrativa_descartada"] = motivo
        cola.guardar_resultado(tarea["id"], plan)
        raise ValueError(f"narrativa descartada ({motivo})")
    plan.update(narrativa=texto, narrativa_origen="qvac-fabric")
    plan.pop("narrativa_descartada", None)
    cola.guardar_resultado(tarea["id"], plan)


def procesar(cola: Cola, usar_llm: bool = True, max_tareas: int | None = None, presupuesto_s: float | None = None,
             cfg: dict | None = None, log=print) -> dict[str, int]:
    t0, n, hechas, falladas = time.time(), 0, 0, 0
    while max_tareas is None or n < max_tareas:
        if presupuesto_s is not None and time.time() - t0 > presupuesto_s:
            break
        tarea = cola.reclamar()
        if tarea is None:
            break
        n += 1
        try:
            hacer_plan(cola, tarea, usar_llm, cfg)
            cola.completar(tarea["id"])
            hechas += 1
        except Exception as e:  # noqa: BLE001 — una tarea mala no debe parar la cola
            falladas += 1
            estado = cola.fallar(tarea["id"], f"{type(e).__name__}: {e}")
            log(f"  {tarea['clave']}: {e} -> {estado}")
    return {"procesadas": n, "hechas": hechas, "falladas": falladas}


def exportar(cola: Cola, out: Path, lluvia: dict[str, str], ahora: datetime | None = None) -> Path:
    """planes_inmueble.json: plan base de cada inmueble + alerta de lluvia vigente de su zona (se agrega aquí, no en la tarea)."""
    lista = cola.resultados(TIPO)
    for p in lista:
        est = lluvia.get(p["id_zona"])
        p["alerta_lluvia"] = est if est in BONO_LLUVIA else None
    doc = {
        "generado_en": (ahora or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
        "nota": "Plan base determinista (modelo ponderado-v1 + reglas); `narrativa` la redacta QVAC solo si pasó la validación de cifras. "
                "`costo_estimado_cop` es el costo unitario de referencia de la medida (costos_referencia.csv, ficticios); las obras colectivas no se costean.",
        "total": len(lista),
        "con_narrativa_qvac": sum(1 for p in lista if p["narrativa_origen"] == "qvac-fabric"),
        "planes": {p["id_inmueble"]: p for p in lista},
    }
    ingest._escribir(out / "planes_inmueble.json", doc)
    return out / "planes_inmueble.json"


def ciclo(a, cola: Cola, log=print) -> int:
    fallos: list[str] = []
    if not a.sin_fetch:
        fuente = "lluvia" if (a.ultimo_ungrd and time.time() - a.ultimo_ungrd < 86400) else "all"
        fallos += ingest.correr(fuente, a.out, a.horas, a.zonas, a.bd)
        if fuente == "all" and not any(f.startswith("ungrd") for f in fallos):
            a.ultimo_ungrd = time.time()
    lluvia = estados_lluvia(a.out)
    cuenta = encolar_planes(cola, cargar_insumos(), lluvia)
    log(f"cola: {cuenta}")
    res = procesar(cola, usar_llm=not a.sin_llm, max_tareas=a.max_tareas, presupuesto_s=a.presupuesto)
    log(f"procesadas: {res}; cola: {cola.resumen()}")
    ruta = exportar(cola, a.out, lluvia)
    log(f"planes -> {ruta}")
    if a.bd:
        try:
            from persistir import persistir_planes
            from bd import Supabase
            n = persistir_planes(Supabase.desde_env(), ruta)
            log(f"bd planes: {n}")
        except Exception as e:  # noqa: BLE001 — el JSON ya está escrito
            fallos.append(f"bd planes: {e}")
    for f in fallos:
        print(f"ERROR {f}", file=sys.stderr)
    return 1 if fallos else 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("comando", choices=["ciclo", "estado", "reintentar"])
    ap.add_argument("--cola", type=Path, default=COLA_DB)
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--horas", type=int, default=24)
    ap.add_argument("--zonas", type=Path, default=ingest.DEFAULT_ZONAS)
    ap.add_argument("--cada", type=int, metavar="MIN", help="repetir cada MIN minutos")
    ap.add_argument("--bd", action="store_true", help="persistir también en Supabase")
    ap.add_argument("--sin-fetch", action="store_true", help="no consultar las APIs")
    ap.add_argument("--sin-llm", action="store_true", help="solo plan base, sin QVAC Fabric")
    ap.add_argument("--max-tareas", type=int, default=None, help="tope de tareas por ciclo")
    ap.add_argument("--presupuesto", type=float, default=None, metavar="SEG", help="tiempo máximo de la cola por ciclo")
    a = ap.parse_args(argv)
    a.ultimo_ungrd = 0.0
    cola = Cola(a.cola)
    try:
        if a.comando == "estado":
            print(json.dumps(cola.resumen()))
            return 0
        if a.comando == "reintentar":
            print(f"devueltas a la cola: {cola.reintentar_muertas(TIPO)}")
            return 0
        if not a.cada:
            return ciclo(a, cola)
        while True:
            ciclo(a, cola)
            time.sleep(a.cada * 60)
    finally:
        cola.cerrar()


if __name__ == "__main__":
    sys.exit(main())
