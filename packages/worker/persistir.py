"""Persiste en Postgres (Supabase) lo que ya dejó `ingest.py` en data/raw/ingest/ (issue #64).

Los JSON son la fuente: si la BD falla no se borra nada y se puede reintentar con `ingest.py --bd`.
Cada corrida entra como `ingest_run` con ok=false y solo pasa a ok=true cuando todas sus filas hijas
quedaron cargadas, así las vistas (`v_lluvia_zona_actual`, …) nunca leen una corrida a medias.

Mapeo a `incidente_potencial` (docs/SCHEMA_BD.md §C):
  lluvia_zona.estado vigilancia | sobre_umbral  ->  tipo alerta_lluvia  (vigente hasta la siguiente corrida)
  evento UNGRD de los últimos UNGRD_VIGENCIA_DIAS días -> tipo evento_ungrd (los históricos solo quedan en ungrd_evento)
"""
from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from bd import Supabase

UNGRD_VIGENCIA_DIAS = 30
TZ_COL = "-05:00"  # IDEAM publica hora local de Colombia sin zona; el worker calcula el retraso con -05:00
SEVERIDAD = {"vigilancia": "vigilancia", "sobre_umbral": "sobre_umbral"}


def _ts(s: str | None) -> str | None:
    if not s:
        return None
    return s if ("+" in s[10:] or s.endswith("Z") or s[10:].count("-")) else s + TZ_COL


def _cargar(out: Path, nombre: str) -> dict:
    return json.loads((out / nombre).read_text(encoding="utf-8"))


def _nueva_corrida(db: Supabase, fuente: str, generado_en: str, retraso: float | None, tiempo_real: bool | None,
                   nota: str | None, meta: dict) -> str:
    rid = str(uuid.uuid4())
    db.insertar("ingest_run", [{
        "id": rid, "fuente": fuente, "generado_en": generado_en, "retraso_horas": retraso,
        "tiempo_real": tiempo_real, "ok": False, "nota": nota, "payload_meta": meta,
    }])
    return rid


def _cerrar_corrida(db: Supabase, rid: str) -> None:
    db.actualizar("ingest_run", {"id": f"eq.{rid}"}, {"ok": True})


def _relevar_incidentes(db: Supabase, fuente: str, tipo: str, nuevos: list[dict]) -> int:
    """Los incidentes vigentes de esta fuente se dan por superados y entran los de la corrida nueva."""
    db.actualizar("incidente_potencial", {"fuente": f"eq.{fuente}", "tipo": f"eq.{tipo}", "vigente": "eq.true"},
                  {"vigente": False})
    return db.insertar("incidente_potencial", nuevos) if nuevos else 0


def persistir_lluvia(db: Supabase, out: Path) -> dict:
    est, zon = _cargar(out, "lluvia_ideam.json"), _cargar(out, "lluvia_zonas.json")
    rid = _nueva_corrida(
        db, "ideam_lluvia", est["generado_en"], est.get("retraso_horas"), est.get("tiempo_real"), est.get("nota"),
        {"fuente": est.get("fuente"), "consulta": est.get("consulta"), "ultima_observacion": est.get("ultima_observacion_dataset")},
    )
    db.insertar("lluvia_estacion", [{
        "ingest_run_id": rid, "codigo_estacion": e["codigo"], "nombre_estacion": e.get("nombre"),
        "latitud": e.get("latitud"), "longitud": e.get("longitud"), "mm_1h": e.get("mm_1h"),
        "mm_3h": e.get("mm_3h"), "mm_24h": e.get("mm_24h"), "mm_1h_max_24h": e.get("mm_1h_max_24h"),
        "ultima_observacion": _ts(e.get("ultima_observacion")), "serie_10min": e.get("serie_10min"),
    } for e in est["estaciones"]])
    db.insertar("lluvia_zona", [{
        "ingest_run_id": rid, "id_zona": z["id_zona"], "tipo_amenaza": z.get("tipo_amenaza"),
        "estacion_ideam": z.get("estacion_ideam"), "estacion_nombre": z.get("estacion_nombre"),
        "distancia_km": z.get("distancia_km"), "umbral_mm_h": z.get("umbral_mm_h"), "mm_1h": z.get("mm_1h"),
        "mm_1h_max_24h": z.get("mm_1h_max_24h"), "ratio_umbral": z.get("ratio_umbral"), "estado": z["estado"],
        "ultima_observacion": _ts(z.get("ultima_observacion")),
    } for z in zon["zonas"]])
    _cerrar_corrida(db, rid)

    retraso = zon.get("retraso_horas")
    aviso = f" (dato con {retraso:g} h de retraso)" if retraso and not zon.get("tiempo_real") else ""
    incidentes = [{
        "ingest_run_id": rid, "tipo": "alerta_lluvia", "severidad": SEVERIDAD[z["estado"]], "id_zona": z["id_zona"],
        "amenaza_reto": z.get("tipo_amenaza"),
        "titulo": (f"Lluvia {'sobre el umbral' if z['estado'] == 'sobre_umbral' else 'cerca del umbral'} "
                   f"en {z['id_zona']}{aviso}"),
        "detalle": {k: z.get(k) for k in ("estado", "mm_1h_max_24h", "umbral_mm_h", "ratio_umbral",
                                           "estacion_nombre", "distancia_km")}
                   | {"retraso_horas": retraso, "tiempo_real": zon.get("tiempo_real")},
        "fuente": "ideam_lluvia", "iniciado_en": _ts(z.get("ultima_observacion")) or zon["generado_en"],
    } for z in zon["zonas"] if z["estado"] in SEVERIDAD]
    n_inc = _relevar_incidentes(db, "ideam_lluvia", "alerta_lluvia", incidentes)
    return {"ingest_run_id": rid, "estaciones": len(est["estaciones"]), "zonas": len(zon["zonas"]), "incidentes": n_inc}


def _uids(eventos: list[dict]) -> list[str]:
    """Id estable por evento. Hay eventos legítimamente idénticos: el contador los distingue."""
    vistos: dict[str, int] = {}
    uids = []
    for e in eventos:
        base = "|".join(str(e.get(k)) for k in ("dataset", "fecha", "municipio", "evento", "personas", "familias",
                                                "viviendas_destruidas", "viviendas_averiadas", "fallecidos"))
        n = vistos[base] = vistos.get(base, 0) + 1
        uids.append(hashlib.sha1(f"{base}#{n}".encode()).hexdigest()[:20])
    return uids


def persistir_ungrd(db: Supabase, out: Path, ahora: datetime | None = None) -> dict:
    u = _cargar(out, "ungrd_atlantico.json")
    rid = _nueva_corrida(db, "ungrd", u["generado_en"], None, False, u.get("nota"), {"fuentes": u.get("fuentes")})
    eventos, uids = u["eventos"], _uids(u["eventos"])
    db.insertar("ungrd_evento", [{
        "ingest_run_id": rid, "evento_uid": uid, "fecha": e.get("fecha"), "departamento": "ATLANTICO",
        "municipio": e.get("municipio"), "evento": e.get("evento"), "amenaza_reto": e.get("amenaza_reto"),
        "personas": e.get("personas"), "familias": e.get("familias"),
        "viviendas_destruidas": e.get("viviendas_destruidas"), "raw": e,
    } for e, uid in zip(eventos, uids)])
    ag = u["agregados"]
    filas = [{"ingest_run_id": rid, "clave": "total", "n_eventos": ag["total"].get("n"),
              "personas": ag["total"].get("personas"), "familias": ag["total"].get("familias"), "payload": ag["total"]}]
    for grupo in ("por_amenaza_reto", "por_evento", "por_anio", "barranquilla_por_evento"):
        for k, v in (ag.get(grupo) or {}).items():
            filas.append({"ingest_run_id": rid, "clave": f"{grupo}.{k}", "n_eventos": v.get("n"),
                          "personas": v.get("personas"), "familias": v.get("familias"), "payload": v})
    db.insertar("ungrd_agregado", filas)
    _cerrar_corrida(db, rid)

    corte = ((ahora or datetime.now(timezone.utc)) - timedelta(days=UNGRD_VIGENCIA_DIAS)).date().isoformat()
    incidentes = [{
        "ingest_run_id": rid, "tipo": "evento_ungrd", "severidad": "evento", "amenaza_reto": e.get("amenaza_reto")
        if e.get("amenaza_reto") in ("inundacion", "deslizamiento", "incendio_forestal", "otro") else "otro",
        "titulo": f"{(e.get('evento') or 'Emergencia').capitalize()} en {(e.get('municipio') or 'Atlántico').title()} (UNGRD)",
        "detalle": {k: e.get(k) for k in ("fecha", "municipio", "evento", "personas", "familias",
                                           "viviendas_destruidas", "fallecidos", "dataset")},
        "fuente": "ungrd", "iniciado_en": e["fecha"] + "T00:00:00" + TZ_COL,
    } for e in eventos if e.get("fecha") and e["fecha"] >= corte]
    n_inc = _relevar_incidentes(db, "ungrd", "evento_ungrd", incidentes)
    return {"ingest_run_id": rid, "eventos": len(eventos), "agregados": len(filas), "incidentes": n_inc}


def persistir(out: Path, fuente: str, db: Supabase | None = None) -> tuple[dict, list[str]]:
    """Devuelve (resumen por fuente, fallos). Una fuente que falla no tumba a la otra."""
    db = db or Supabase.desde_env()
    resumen, fallos = {}, []
    for nombre, fn, archivos in (("lluvia", persistir_lluvia, ("lluvia_ideam.json", "lluvia_zonas.json")),
                                 ("ungrd", persistir_ungrd, ("ungrd_atlantico.json",))):
        if fuente not in (nombre, "all"):
            continue
        try:
            falta = [a for a in archivos if not (out / a).exists()]
            if falta:
                raise FileNotFoundError(f"faltan {', '.join(falta)}: correr ingest.py primero")
            resumen[nombre] = fn(db, out)
        except Exception as e:  # noqa: BLE001
            fallos.append(f"bd {nombre}: {e}")
    return resumen, fallos


def persistir_planes(db: Supabase, ruta: Path) -> int:
    """planes_inmueble.json -> tabla `plan_inmueble` (propuesta en docs/WORKER_COLA.md). Upsert por (id_inmueble, model_version)."""
    doc = json.loads(ruta.read_text(encoding="utf-8"))
    filas = [{
        "id_inmueble": p["id_inmueble"], "id_zona": p["id_zona"], "model_version": p["model_version"], "prioridad": p["prioridad"],
        "medida": p["medida"], "nivel": p["nivel"], "puntaje": p["puntaje"], "puntaje_despues": p.get("puntaje_despues"),
        "acciones": p["acciones"], "costo_estimado_cop": p["costo_estimado_cop"], "por_que": p["por_que"],
        "narrativa": p["narrativa"], "narrativa_origen": p["narrativa_origen"], "generado_en": p["generado_en"],
    } for p in doc["planes"].values()]
    return db.insertar("plan_inmueble", filas, on_conflict="id_inmueble,model_version") if filas else 0
