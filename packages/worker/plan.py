"""Plan de mejoramiento por inmueble. Funciones puras (sin red ni disco).

Dos capas, a propósito:
  1. BASE determinista: medida, puntaje esperado y acciones salen del modelo `ponderado-v1` y de reglas fijas
     sobre los datos del inmueble. Es lo que se guarda, se muestra y se imprime en PDF; no la toca ningún LLM.
  2. NARRATIVA (opcional, QVAC Fabric): explica el plan en lenguaje llano para el funcionario. Solo se acepta si
     no contiene ninguna cifra que no esté en la base (`narrativa_valida`); si no, queda la plantilla.

Privacidad: nunca entran dirección, código predial, avalúo ni coordenadas.
Los umbrales de las reglas (cauce, vegetación, pendiente) son de referencia y deben validarse con los gestores.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

UMBRAL_CAUCE_M = 50
UMBRAL_VEGETACION_M = 30
UMBRAL_PENDIENTE_PCT = 30

COSTO_REUBICAR = "Reubicación de vivienda (VIP/VIS)"
COSTO_MEJORAR = "Mejoramiento estructural de vivienda"
COSTO_VISITA = "Visita técnica de evaluación"

PRIORIDAD = {"critico": "urgente", "alto": "alta", "medio": "media", "bajo": "baja"}
CON_NARRATIVA = ("critico", "alto")  # el resto solo lleva la plantilla: no hace falta gastar una llamada


def _num(v, d=None):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def _si(v) -> bool:
    return str(v).strip().lower() == "true"


def _entero(x):
    return int(x) if x is not None and float(x) == int(x) else x


def _accion(id_, titulo, detalle, origen, costo=None, costo_nota=None):
    a = {"id": id_, "titulo": titulo, "detalle": detalle, "origen": origen}
    if costo is not None:
        a["costo_ref_cop"] = int(costo)
    if costo_nota:
        a["costo_nota"] = costo_nota
    return a


def acciones(inm: dict, r: dict, costos: dict) -> list[dict]:
    medida, amenaza = r["medida"], r["tipo_amenaza"]
    out: list[dict] = []
    if medida == "reubicar":
        out += [
            _accion("verificar_reubicar", "Confirmar en visita que no hay mitigación viable",
                    "El modelo indica que ni el mejoramiento estructural saca al inmueble de riesgo crítico.", "modelo"),
            _accion("reubicar", "Incluir en el programa de reubicación", "Reubicación de vivienda de interés social.",
                    "modelo", costos.get(COSTO_REUBICAR)),
            _accion("preparacion", "Preparación familiar mientras tanto",
                    "Plan familiar de emergencia y canales oficiales hasta que se complete la reubicación.", "regla"),
        ]
    elif medida == "mitigar":
        out.append(_accion(
            "mejoramiento", "Mejoramiento estructural",
            f"Llevar el material a bloque/concreto y el estado a bueno (hoy: {inm.get('material_predominante') or 'sin dato'}, "
            f"estado {str(inm.get('estado_estructural') or 'sin dato').lower()}).", "modelo", costos.get(COSTO_MEJORAR)))
        cauce, veg, pend = _num(inm.get("distancia_cauce_m")), _num(inm.get("distancia_vegetacion_m")), _num(inm.get("pendiente_terreno_pct"))
        if amenaza == "inundacion":
            if cauce is not None and cauce <= UMBRAL_CAUCE_M:
                out.append(_accion("cauce", "Control o limpieza del cauce cercano",
                                   f"El predio está a {_entero(cauce)} m del cauce. Es una obra colectiva.", "regla",
                                   costo_nota="Costo por metro lineal: requiere longitud del tramo (no costeado)."))
            if not _si(inm.get("tiene_alcantarillado")):
                out.append(_accion("drenaje_predio", "Mejorar el drenaje y el manejo de aguas del predio",
                                   "El predio no tiene alcantarillado.", "regla"))
        elif amenaza == "deslizamiento":
            if not _si(inm.get("tiene_muro_contencion")):
                out.append(_accion("muro", "Evaluar muro de contención en ladera",
                                   "No consta muro de contención en el predio.", "regla",
                                   costo_nota="Costo por metro lineal: requiere longitud (no costeado)."))
            if pend is not None and pend >= UMBRAL_PENDIENTE_PCT:
                out.append(_accion("drenaje_ladera", "Drenaje y manejo de aguas en la ladera",
                                   f"Pendiente del terreno de {_entero(pend)} %.", "regla",
                                   costo_nota="Costo por metro lineal: requiere longitud (no costeado)."))
        elif amenaza == "incendio_forestal":
            if veg is not None and veg <= UMBRAL_VEGETACION_M:
                out.append(_accion("cortafuego", "Franja cortafuego y limpieza de vegetación",
                                   f"Vegetación a {_entero(veg)} m de la vivienda.", "regla",
                                   costo_nota="Costo por hectárea: requiere el área (no costeado)."))
    elif medida == "vigilar":
        out.append(_accion("visita", "Visita técnica de evaluación", "Valorar el estado real y reevaluar el nivel.",
                           "modelo", costos.get(COSTO_VISITA)))
        if _si(inm.get("nueva_sin_visita")):
            out.append(_accion("ocupacion", "Verificar la ocupación", "Construcción nueva que aún no ha tenido visita.", "regla"))
        elif _si(inm.get("nunca_visitado")):
            out.append(_accion("primera_visita", "Primera visita", "El inmueble nunca ha sido visitado.", "regla"))
    else:  # comunicar
        out.append(_accion("comunicar", "Incluir en alertas y preparación familiar",
                           "Riesgo bajo: basta con alertas, plan familiar y canales oficiales.", "modelo"))
    vul = sum(int(_num(inm.get(k), 0)) for k in ("menores_5", "adultos_mayores", "personas_discapacidad"))
    if vul > 0 and medida != "comunicar":
        out.append(_accion("vulnerables", "Confirmar menores, mayores y personas con discapacidad",
                           f"Hay {vul} registrados; confirmarlos en la visita y priorizarlos en el plan de evacuación.", "regla"))
    if _si(inm.get("material_faltante")) or _si(inm.get("estado_estructural_faltante")):
        out.append(_accion("completar_datos", "Completar material y estado estructural",
                           "Faltan datos que el puntaje necesita; se registran en la visita.", "regla"))
    return out


def _opt(v, f=_num):
    x = f(v) if v not in (None, "") else None
    return None if x is None else (_entero(x) if isinstance(x, float) else x)


def perfil(inm: dict, r: dict) -> dict:
    """Rasgos propios del inmueble que el plan usa (y que el LLM puede citar para que el texto sea de ESTE caso).
    Solo datos de la construcción y del terreno: nada de dirección, predial, avalúo ni coordenadas."""
    return {
        "material": inm.get("material_predominante") or "sin dato",
        "estado_estructural": str(inm.get("estado_estructural") or "sin dato").lower(),
        "distancia_cauce_m": _opt(inm.get("distancia_cauce_m")),
        "distancia_vegetacion_m": _opt(inm.get("distancia_vegetacion_m")),
        "pendiente_pct": _opt(inm.get("pendiente_terreno_pct")),
        "alcantarillado": _si(inm.get("tiene_alcantarillado")),
        "muro_contencion": None if inm.get("tiene_muro_contencion") in (None, "") else _si(inm.get("tiene_muro_contencion")),
        "personas": _opt(r.get("num_personas")), "hogares": _opt(r.get("num_hogares")),
    }


def construir_plan(inm: dict, r: dict, costos: dict, ahora: datetime | None = None) -> dict:
    """`inm`: fila de data/clean/inmuebles.csv. `r`: fila de data/derived/riesgo_inmuebles.csv."""
    acc = acciones(inm, r, costos)
    costo = next((a["costo_ref_cop"] for a in acc if a["id"] in ("reubicar", "mejoramiento", "visita")), 0)
    return {
        "id_inmueble": r["id_inmueble"], "id_zona": r["id_zona"], "barrio": r["barrio"], "tipo_amenaza": r["tipo_amenaza"],
        "model_version": r.get("model_version", ""),
        "nivel": r["nivel"], "puntaje": _num(r["puntaje"]), "rank": int(_num(r["rank"], 0)),
        "prioridad": PRIORIDAD.get(r["nivel"], "baja"),
        "medida": r["medida"], "puntaje_despues": _num(r.get("puntaje_despues")), "nivel_despues": r.get("nivel_despues") or None,
        "por_que": [s.strip() for s in str(r.get("factores_top", "")).split("|") if s.strip()],
        "vulnerables": {"menores_5": int(_num(r.get("menores_5"), 0)), "adultos_mayores": int(_num(r.get("adultos_mayores"), 0)),
                        "discapacidad": int(_num(r.get("personas_discapacidad"), 0))},
        "perfil": perfil(inm, r),
        "acciones": acc,
        "costo_estimado_cop": costo,
        "narrativa": plantilla(r, acc), "narrativa_origen": "plantilla",
        "generado_en": (ahora or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
    }


def plantilla(r: dict, acc: list[dict]) -> str:
    """Texto determinista: lo que se muestra si no hay narrativa del LLM."""
    base = (f"{r['id_inmueble']} ({r['barrio']}): nivel {r['nivel']} con {_num(r['puntaje'])} puntos, "
            f"prioridad #{int(_num(r['rank'], 0))} en la zona {r['id_zona']}. Medida del plan: {r['medida']}.")
    pasos = "; ".join(a["titulo"].lower() for a in acc[:3])
    despues = _num(r.get("puntaje_despues"))
    cierre = f" Con la medida aplicada el puntaje esperado baja a {despues}." if r["medida"] in ("mitigar", "reubicar") and despues is not None else ""
    return f"{base} Acciones: {pasos}.{cierre}"


_NUM = re.compile(r"\d+(?:[.,]\d+)?")


def _norm(t: str) -> str:
    t = t.replace(",", ".")
    return t.rstrip("0").rstrip(".") if "." in t else t


def _tokens(s: str) -> set[str]:
    return {_norm(t) for t in _NUM.findall(s)}


def cifras_permitidas(plan: dict) -> set[str]:
    """Toda cifra que el plan ya contiene, más los costos en millones (28 M -> '28')."""
    import json
    base = {k: v for k, v in plan.items() if k not in ("narrativa", "narrativa_origen", "generado_en", "narrativa_descartada")}
    ok = _tokens(json.dumps(base, ensure_ascii=False))
    for a in plan.get("acciones", []):
        c = a.get("costo_ref_cop")
        if c:
            ok |= {str(int(c // 1_000_000)), str(int(c // 1_000))}
    return ok


def _rasgos(plan: dict) -> list[set[str]]:
    """Rasgos propios de este inmueble, cada uno con sus formas de decirlo. Un texto que no cite al menos dos es genérico."""
    p, grupos = plan.get("perfil", {}), []
    for k in ("material", "estado_estructural"):
        if p.get(k) and p[k] != "sin dato":
            grupos.append({str(p[k]).lower().split("/")[0]})
    for k in ("distancia_cauce_m", "distancia_vegetacion_m", "pendiente_pct", "personas"):
        if p.get(k) is not None:
            grupos.append({_norm(str(p[k]))})
    if plan.get("barrio"):
        grupos.append({str(plan["barrio"]).lower()})
    if any(plan.get("vulnerables", {}).values()):
        grupos.append({"menores", "niños", "niñas", "mayores", "discapacidad"})
    return grupos


def narrativa_valida(texto: str, plan: dict) -> tuple[bool, str]:
    if not (40 <= len(texto) <= 1500):
        return False, "largo_fuera_de_rango"
    if re.search(r"https?://|www\.", texto, re.I):
        return False, "contiene_enlace"
    extra = _tokens(texto) - cifras_permitidas(plan)
    if extra:
        return False, "cifras_no_verificadas:" + ",".join(sorted(extra)[:5])
    bajo = texto.lower()
    citados = sum(any(re.search(rf"(?<![\w.]){re.escape(r)}(?![\w])", bajo) for r in g) for g in _rasgos(plan))
    if citados < 2:
        return False, "generica"
    return True, ""


def contexto_llm(plan: dict) -> dict:
    """Lo único que ve el LLM: el plan base, sin narrativa ni metadatos."""
    return {k: plan[k] for k in ("id_inmueble", "id_zona", "barrio", "tipo_amenaza", "nivel", "puntaje", "rank", "prioridad",
                                  "medida", "puntaje_despues", "nivel_despues", "por_que", "vulnerables", "perfil", "acciones",
                                  "costo_estimado_cop")}
