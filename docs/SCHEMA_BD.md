# Schema BD — mapa + score + worker → QVAC

**Owner:** @Jgmaza (producto) · implementación data: @Drave18 / @danelmott  
**Motor:** PostgreSQL 15+ (Supabase u otro). PostGIS **opcional** en L1 (geometría puede ir en `jsonb` GeoJSON).  
**SQL:** [`db/schema.sql`](../db/schema.sql)

## 1. Por qué hace falta

Hoy el mapa y QVAC leen **archivos** (`public/data/*.csv`, `data/raw/ingest/*.json`). Eso funciona en demo, pero el plan de acción institucional necesita:

1. **Dataset de referencia** versionado (qué score está “publicado” en el mapa).
2. **Señales recientes del worker** (lluvia / UNGRD) consultables sin depender del disco del deploy.
3. Un solo lugar de donde el backend arme el **contexto QVAC** = score + ingest fresco.

```text
Worker APIs ──► ingest_* (fresco)
                     │
Risk engine ──► model_run + riesgo_* + plan_zonas (referencia)
                     │
              ┌──────┴──────┐
              ▼             ▼
           Mapa PWA      /api/qvac (LLM interpreta; no inventa ranking)
```

## 2. Principios

| Principio | Decisión |
|-----------|----------|
| QVAC no escribe score | Solo lee; el ranking lo produce `ponderado-v1` |
| Ingest ≠ modelo | Tablas `ingest_*` se pisan/insertan por corrida; `model_run` es snapshot del score |
| Un “run” activo | `model_run.is_current = true` alimenta mapa y LLM |
| Privacidad | Vista / API filtra por rol: familias sin filas de inmueble nominativas |
| Sin PII de hogares | No persistir nombres/teléfonos; visitas solo checklist agregado |
| Geometría L1 | `geojson jsonb`; migrar a PostGIS `geometry` cuando haga falta spatial index |

## 3. Dominios (3 capas)

### A. Referencia territorial (mapa)

| Tabla | Origen actual | Uso |
|-------|---------------|-----|
| `zona` | `zonas_amenaza.geojson` | Polígonos / tipo amenaza / umbral lluvia |
| `inmueble_base` | `data/clean/inmuebles.csv` (opcional L1) | Lat/lon, barrio; sin score |

### B. Score ponderado (referencia del modelo)

| Tabla | Origen actual | Uso |
|-------|---------------|-----|
| `model_run` | `score_meta.json` + `model_version` | Una corrida de `score.py` |
| `riesgo_inmueble` | `riesgo_inmuebles.csv` | Puntaje, nivel, factores, medida |
| `plan_zona` | `plan_zonas.csv` | Orden, costos, metas por zona |

### C. Worker (datos recientes)

| Tabla | Origen actual | Uso |
|-------|---------------|-----|
| `ingest_run` | metadata de `ingest.py` | Cuándo corrió, fuente, OK/fail |
| `lluvia_estacion` | `lluvia_ideam.json` | mm 1h/3h/24h por estación |
| `lluvia_zona` | `lluvia_zonas.json` | estado vs umbral por zona |
| `ungrd_evento` | `ungrd_atlantico.json` | Eventos normalizados |
| `ungrd_agregado` | `agregados` del mismo JSON | KPIs pitch / contexto LLM |

### D. Operación campo (ligero)

| Tabla | Uso |
|-------|-----|
| `visita_campo` | Checklist / estado visita (ya mock en PWA) — sin PII |

## 4. Diagrama

```mermaid
erDiagram
  model_run ||--o{ riesgo_inmueble : produce
  model_run ||--o{ plan_zona : produce
  zona ||--o{ riesgo_inmueble : contiene
  zona ||--o{ plan_zona : planifica
  zona ||--o{ lluvia_zona : alerta
  ingest_run ||--o{ lluvia_estacion : carga
  ingest_run ||--o{ lluvia_zona : carga
  ingest_run ||--o{ ungrd_evento : carga
  zona ||--o{ visita_campo : visita
  riesgo_inmueble ||--o{ visita_campo : opcional
```

## 5. Qué necesita el LLM (contexto mínimo)

Armar en backend (igual que `apps/web/lib/qvacContext.ts`) desde BD:

```json
{
  "model_version": "ponderado-v1",
  "plan_zona": { "id_zona": "ZI-01", "medida": "mitigar", "orden": 1, "puntaje_promedio": 62.1, "...": "..." },
  "riesgo_inmueble": { "id_inmueble": "INM-00045", "puntaje": 73.6, "factores_top": "...", "nivel": "critico" },
  "senal_lluvia": { "estado": "vigilancia", "mm_1h_max": 28, "umbral_mm_h": 35, "generado_en": "...", "tiempo_real": false },
  "historico_ungrd": { "amenaza": "inundacion", "eventos": 12, "familias": 400 },
  "actor": "prevencion"
}
```

| Actor | Lee de BD |
|-------|-----------|
| Monitoreo | `plan_zona` + agregados + `lluvia_zona` + costos |
| Campo | `riesgo_inmueble` + plan + lluvia + `visita_campo` |
| Familias | Solo agregados de zona + lluvia + canales (sin lista de inmuebles) |

## 6. Flujo de escritura

1. **Worker** (`ingest.py`) → upsert `ingest_run` + `lluvia_*` + `ungrd_*`.
2. **Score** (`score.py`) → insert `model_run` (marcar `is_current`), bulk `riesgo_inmueble` / `plan_zona` (o replace por `model_run_id`).
3. **PWA** mapa → `SELECT` where `model_run.is_current` (+ join `lluvia_zona` para badge).
4. **`/api/qvac`** → mismos joins; nunca confiar en el body del browser para score.

## 7. MVP vs después

| L1 (hack) | Después |
|-----------|---------|
| Schema + seed desde CSV/JSON existentes | API REST / Realtime |
| Geometría en `jsonb` | PostGIS + índices GIST |
| Un municipio (BQ sample) | Multi-territorio |
| Archivos siguen como fallback | BD fuente de verdad |
| RLS por rol cuando haya auth | Roles mock hoy |

## 8. Checklist equipo

- [ ] Revisar/aprobar este doc + `db/schema.sql`
- [ ] Proyecto Supabase **dedicado** a Territorio Previene (no mezclar con otros productos)
- [ ] Migración + seed desde `data/derived` + `data/raw/ingest`
- [ ] Adaptar `loadData` / `qvacData` a leer BD con fallback a archivos
- [ ] Habilitar **RLS** antes de exponer anon key
- [ ] Issue de implementación enlazada al plan integral (#25)

## 9. Seguridad (importante)

Si usas Supabase: **RLS off = cualquiera con la anon key lee/escribe todo**. En proyecto dedicado, habilitar RLS y políticas por rol antes de producción. El MCP actual del workspace puede estar apuntando a **otro** proyecto con tablas distintas (`reports`, `geographic_*`): no aplicar este schema ahí sin confirmar `project_ref`.
