# Soluciones de datos por capa (L0–L5)

Owner de propuestas y QA: **@danelmott** (con **@drave18** en L0).  
Este documento responde: *“muéstrame qué se puede hacer en cada capa a nivel de datos”*.

## Vista rápida

| Capa | Pregunta de datos | Artefacto principal | ¿Bloquea MVP? |
|------|-------------------|---------------------|---------------|
| L0 | ¿Datos confiables + score + plan? | `clean/` + `riesgo_inmuebles` + `plan_zonas` | **Sí** |
| L1 | ¿El mapa puede pintar y filtrar? | GeoJSON + CSV con `nivel`/`puntaje` | Sí (consume L0) |
| L2 | ¿La IA de campo tiene contexto? | `ficha_campo` / context JSON + prompts | Nice→must producto |
| L3 | ¿Familia ve sin filtrar PII? | Agregados públicos + ficha mínima | Nice |
| L4 | ¿Bonus medibles? | Lluvia, costos, flags 2026 | Stretch |
| L5 | ¿Escala a Barranquilla real? | Overlays GIS oficiales | Pitch / post-hack |

---

## L0 — Fundamento (must)

**Qué hacer**

1. Detectar y corregir errores intencionales del sample ([`SAMPLE.md`](SAMPLE.md)).
2. Imputar o marcar vacíos de `material_predominante` / `estado_estructural` (documentar regla).
3. Normalizar barrios (title case).
4. Corregir lat/lon invertidas (heurística: Barranquilla ≈ lat 10.9–11.1, lon −74.9–−74.7).
5. Deduplicar por `id_inmueble` (o hash de campos si el id también se repite).
6. Flag `es_construccion_nueva_2026`.
7. Calcular score 0–100 + nivel + rank + `factores_top`.
8. Generar plan por zona: medida ∈ {mitigar, reubicar, vigilar, comunicar}, orden, meta de reducción.

**Salidas**

```text
data/clean/inmuebles.csv
data/clean/hogares.csv
data/clean/zonas_amenaza.geojson
data/derived/riesgo_inmuebles.csv   # id_inmueble,puntaje,nivel,rank,factores_top
data/derived/plan_zonas.csv         # id_zona,medida,orden,n_inmuebles,n_personas,meta_reduccion_criticos,justificacion
docs/MODELO_RIESGO.md
```

**Se puede hacer además:** score de probabilidad de evento por zona con `eventos_historicos` (extra); el ranking oficial sigue siendo la fórmula explicable.

---

## L1 — Mapa prevención (must)

**Qué hacer a nivel datos (sin fuentes nuevas)**

- Publicar capa de puntos: inmueble + `puntaje` + `nivel` + `id_zona` + `tipo_amenaza`
- Publicar polígonos/cauces del GeoJSON limpio
- Tabla/API de plan por zona
- Agregados para KPIs: críticos por localidad, vulnerables en crítico

**Contrato mínimo para UI**

```json
{
  "id_inmueble": "INM-00001",
  "latitud": 10.96,
  "longitud": -74.78,
  "nivel": "critico",
  "puntaje": 87,
  "id_zona": "ZI-01",
  "tipo_amenaza": "inundacion",
  "factores_top": ["amenaza_alta", "material_recuperado", "menores_5"]
}
```

---

## L2 — Campo + QVAC

**Qué hacer a nivel datos**

- Empaquetar **contexto estructurado** por inmueble/zona para el prompt (no mandar CSV crudo entero):
  - amenaza, vul física, vul social resumida, medida del plan, eventos previos, checklist base
- Versionar prompts en `prompts/campo_intervencion.md` y `prompts/chat_mapa.md`
- Opcional: log de sugerencias IA (`data/derived/ai_suggestions.jsonl`) sin PII

**Owner QVAC:** @danelmott — consume artefactos de @drave18; no recalcula el ranking.

---

## L3 — Familias (privacidad)

**Qué hacer a nivel datos**

- `data/derived/agregados_zona.csv`: solo conteos (nunca teléfonos ni composición nominal)
- Ficha consulta: `id_inmueble` o código predial sintético → nivel, por qué (factores), qué hacer (medida zona)
- Separar vistas: `funcionario` vs `consulta_publica` (Ley 1581)

---

## L4 — Bonus

| Bonus | Datos | Salida |
|-------|-------|--------|
| Alerta lluvia | `lluvia_horaria` + `umbral_lluvia_mm_h` | `alertas_lluvia.csv` / flag en zona |
| Costeo | `costos_referencia` + plan | `escenarios_costo_zona.csv` |
| Nuevos 2026 | flag L0 | capa mapa “sin visita técnica” |
| Notificaciones | `acepta_notificaciones=true` | cola mock (nunca teléfonos reales) |

---

## L5 — Datos oficiales (investigación → pitch)

Ver [`INVESTIGACION_DATOS.md`](INVESTIGACION_DATOS.md) y [`PLAN_INTEGRAL.md`](PLAN_INTEGRAL.md).

Regla del hackathon: el prototipo evaluable corre con el **sample**. Lo oficial se cita y, si hay tiempo, se muestra como overlay opcional “modo Barranquilla real”.
