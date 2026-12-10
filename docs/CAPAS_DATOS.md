# Soluciones de datos por capa

Owner de propuestas y QA: **@danelmott** (con **@Drave18** en limpieza/modelo).  
Spec de producto: [`MVP_L1.md`](MVP_L1.md).

## Vista rápida (alineada al MVP L1)

| Bloque MVP | Pregunta de datos | Artefacto | ¿Bloquea? |
|------------|-------------------|-----------|-----------|
| Carga/limpieza | ¿Datos confiables? | `data/clean/` | **Sí** |
| Modelo + plan | ¿Score y qué hacer por zona? | `riesgo_inmuebles` + `plan_zonas` | **Sí** |
| Mapa polígonos | ¿Info valiosa en popup? | GeoJSON + derived join | **Sí** |
| QVAC×3 | ¿Contexto por actor? | Derived score/plan + worker → `/api/qvac` + prompts (Fabric; SDK campo/familias) | **Sí** |
| Cron + rescore | ¿Qué consultar cada X tiempo? | Job + `model_version` | **Sí** (aunque dry-run) |
| Capa 2 nativa | Offline / sync | Más adelante | No L1 |
| Escala GIS real | Overlays oficiales | Investigación | Pitch |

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

## Cron / job de consulta (bloque MVP L1)

Preferencia de producto: **cron** (GitHub Actions, Vercel Cron, o script programado), no worker 24/7, salvo que la investigación demuestre lo contrario.

**Preguntas que debe responder @danelmott (+ apoyo Drave) en issues:**

1. ¿Qué fuentes consultar cada N minutos/horas? (lluvia IDEAM, umbrales, capas amenaza BQ, alertas UNGRD…)
2. ¿Rate limits / paginación / CRS?
3. ¿El job solo **recalcula** fórmula o también **reentrena** un modelo ML?
4. ¿Dónde escribe? `data/raw/ingest/…` → pipeline → `data/derived` con `model_version`

Ver [`MVP_L1.md`](MVP_L1.md) y [`INVESTIGACION_DATOS.md`](INVESTIGACION_DATOS.md).

## Escala — Datos oficiales (investigación → pitch)

Regla del hackathon: el prototipo evaluable corre con el **sample**. Lo oficial se cita y fundamenta el cron; overlay “Barranquilla real” si hay tiempo.
