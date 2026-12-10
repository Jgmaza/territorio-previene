# Schema BD — mapa + score + worker → QVAC

**Owner:** @Jgmaza (producto) · implementación data: @Drave18 / @danelmott  
**Motor:** PostgreSQL 15+ (Supabase u otro). PostGIS **opcional** en L1 (geometría puede ir en `jsonb` GeoJSON).  
**SQL:** [`db/schema.sql`](../db/schema.sql) · **Operación (migraciones, seed, RLS, env):** [`db/README.md`](../db/README.md)

## 1. Por qué hace falta

Hoy el mapa y QVAC leen **archivos** (`public/data/*.csv`, `data/raw/ingest/*.json`). Eso funciona en demo, pero el plan de acción institucional necesita:

1. **Dataset de referencia** versionado (qué score está “publicado” en el mapa).
2. **Señales recientes del worker** (lluvia / UNGRD) consultables sin depender del disco del deploy — interpretadas también como **posibles accidentes / incidentes**.
3. Un solo lugar de donde el backend arme el **contexto QVAC** = score + ingest fresco.
4. **Roles + auth mínima (cédula)** y, en capa 2, **push** a dispositivos vinculados a esa cédula cuando hay riesgo.

```text
Worker APIs ──► ingest_* + incidente_potencial (fresco)
                     │
Risk engine ──► model_run + riesgo_* + plan_zonas (referencia)
                     │
              ┌──────┴──────┐
              ▼             ▼
           Mapa PWA      /api/qvac (LLM interpreta; no inventa ranking)
                     │
              L2: push ──► dispositivos de cédulas en zona/inmueble en riesgo
```

## 2. Principios

| Principio | Decisión |
|-----------|----------|
| QVAC no escribe score | Solo lee; el ranking lo produce `ponderado-v1` |
| QVAC no habla SQL | **L1:** el backend busca por `id_inmueble` / `id_zona` y **inyecta** el context. **L2:** tools acotadas (`get_inmueble`, etc.), nunca SQL libre |
| Ingest ≠ modelo | `ingest_*` / `incidente_potencial` son señales; `model_run` es snapshot del score |
| Worker = posibles accidentes | Lluvia sobre umbral, UNGRD y alertas se modelan como **incidentes potenciales** (no “accidente confirmado” jurídico) |
| Un “run” activo | `model_run.is_current = true` alimenta mapa y LLM |
| Auth L1 limitada | Identidad ciudadana = **cédula** (solo hash en BD); roles institucionales = enum + vínculo |
| Push L2 | Dispositivos que “contactaron” una cédula reciben push si esa cédula/inmueble/zona está en riesgo |
| Push por zona (MVP, #68) | Sin cédula: el navegador se suscribe a una zona (`push_suscripcion`) y recibe las alertas de lluvia de esa zona. Ver [`PUSH.md`](PUSH.md) |
| Privacidad (Ley 1581) | No guardar cédula en claro; no PII de hogares en vistas familias; visitas sin nombres |
| Geometría L1 | `geojson jsonb`; PostGIS después |

## 3. Cómo QVAC lee la BD (L1 vs L2)

### L1 — recomendado ahora (context injection)

```text
UI  →  POST /api/qvac { actor, id_inmueble? , id_zona? }
         → backend valida id (INM-##### / Z*-##)
         → SELECT ficha + plan + lluvia + incidentes de ESA fila
         → prompt = system + context JSON
         → Fabric interpreta
```

- El LLM **no** tiene `DATABASE_URL`.
- Obligar lookup por id: regex + query parametrizada + no meter otros inmuebles en el context.
- Ya alineado con `apps/web/lib/qvacContext.ts` / `/api/qvac`.

### L2 — tools (opcional)

Solo si hace falta multi-turno. Tools ejecutadas **en el servidor**:

| Tool | Args | Devuelve |
|------|------|----------|
| `get_inmueble` | `id_inmueble` | Ficha score + factores (filtrada por rol) |
| `get_zona` | `id_zona` | Plan + lluvia + incidentes potenciales |
| `list_incidentes_zona` | `id_zona`, `desde?` | Señales worker (alerta lluvia, evento UNGRD) |

Misma validación de ids y mismos filtros de rol. **Prohibido:** tool de SQL arbitrario.

Ver también [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md) y [`QVAC_SDK_PLAN.md`](QVAC_SDK_PLAN.md).

## 4. Dominios

### A. Referencia territorial (mapa)

| Tabla | Uso |
|-------|-----|
| `zona` | Polígonos / tipo amenaza / umbral lluvia |
| `inmueble_base` | Lat/lon, barrio (sin score) |

### B. Score ponderado

| Tabla | Uso |
|-------|-----|
| `model_run` | Corrida `ponderado-v1` + `is_current` |
| `riesgo_inmueble` | Puntaje, nivel, factores, medida |
| `plan_zona` | Orden, costos, metas |

### C. Worker → señales y **posibles accidentes**

| Tabla | Uso |
|-------|-----|
| `ingest_run` | Metadata de cada pull |
| `lluvia_estacion` / `lluvia_zona` | Señal IDEAM vs umbral |
| `ungrd_evento` / `ungrd_agregado` | Histórico / impacto |
| **`incidente_potencial`** | Fila unificada: “esto puede ser / anticipa un accidente” (alerta lluvia, evento UNGRD, etc.) para mapa, QVAC y push |

Tipos sugeridos de `incidente_potencial.tipo`:

| tipo | Origen | Lectura de producto |
|------|--------|---------------------|
| `alerta_lluvia` | `lluvia_zona.estado` ∈ sobre_umbral / vigilancia | Posible inundación o deslizamiento |
| `evento_ungrd` | `ungrd_evento` | Accidente/emergencia reportada (histórico o reciente) |
| `umbrales_compuestos` | (futuro) lluvia + zona crítica score | Escalada preventiva |

No afirmar “accidente ocurrido” en copy ciudadano salvo que la fuente sea un evento UNGRD explícito; lluvia = **prevención / posible**.

### D. Auth, roles, vínculos (cédula)

| Tabla | Uso |
|-------|-----|
| `usuario` | Persona: `cedula_hash`, rol app, opcional `id_inmueble` / `id_zona` de interés |
| `sesion` | Token de sesión corto (L1 mock OK) |
| `usuario_dispositivo` | Push tokens vinculados a la cédula (L2) |
| `consentimiento_push` | Opt-in Ley 1581 / canal |

**Cédula:** nunca en claro. Guardar `cedula_hash = HMAC-SHA256(pepper, cedula_normalizada)`. Login L1: el cliente envía cédula → servidor hashea → busca usuario → emite sesión con `rol`.

Roles (`app_rol`):

| Rol | Quién | Auth típica L1 |
|-----|-------|----------------|
| `monitoreo` | Agencia / admin | Cédula allowlist o código institucional (después) |
| `campo` | Funcionario | Cédula allowlist |
| `ciudadania` | Familia / persona natural | Cédula + vínculo a inmueble/zona |

### E. Push L2 (riesgo → dispositivos)

Flujo:

1. Persona inicia sesión / “contacta” con **cédula** y registra el **device** (`usuario_dispositivo`).
2. Worker o score marca zona/inmueble en riesgo → fila en `incidente_potencial` o nivel crítico.
3. Job push: `usuario` con esa `id_zona` / `id_inmueble` → todos sus dispositivos con `consentimiento_push` activo.
4. Payload mínimo: zona, nivel/alerta, canal oficial — **sin** datos de vecinos.

### F. Campo

| Tabla | Uso |
|-------|-----|
| `visita_campo` | Checklist / estado — sin PII |

## 5. Diagrama (ampliado)

```mermaid
erDiagram
  model_run ||--o{ riesgo_inmueble : produce
  model_run ||--o{ plan_zona : produce
  zona ||--o{ riesgo_inmueble : contiene
  zona ||--o{ plan_zona : planifica
  zona ||--o{ lluvia_zona : alerta
  zona ||--o{ incidente_potencial : senales
  ingest_run ||--o{ lluvia_estacion : carga
  ingest_run ||--o{ lluvia_zona : carga
  ingest_run ||--o{ ungrd_evento : carga
  ingest_run ||--o{ incidente_potencial : deriva
  usuario ||--o{ sesion : tiene
  usuario ||--o{ usuario_dispositivo : registra
  usuario }o--o| inmueble_base : vinculo
  usuario }o--o| zona : vive_en
  usuario_dispositivo ||--o{ push_envio : recibe
  incidente_potencial ||--o{ push_envio : dispara
  zona ||--o{ visita_campo : visita
```

## 6. Contexto mínimo del LLM

```json
{
  "model_version": "ponderado-v1",
  "plan_zona": { "id_zona": "ZI-01", "medida": "mitigar", "orden": 1 },
  "riesgo_inmueble": { "id_inmueble": "INM-00045", "puntaje": 73.6, "nivel": "critico" },
  "senal_lluvia": { "estado": "vigilancia", "mm_1h_max": 28, "umbral_mm_h": 35 },
  "incidentes_potenciales": [
    { "tipo": "alerta_lluvia", "severidad": "vigilancia", "id_zona": "ZI-01" }
  ],
  "historico_ungrd": { "amenaza": "inundacion", "eventos": 12, "familias": 400 },
  "actor": "prevencion"
}
```

| Actor | Lee |
|-------|-----|
| Monitoreo | Plan, costos, lluvia, incidentes, inmuebles |
| Campo | Un `id_inmueble` + plan + lluvia + incidentes + visita |
| Ciudadanía | Agregados de **su** zona + lluvia/incidentes + canales — sin listado ajeno de inmuebles |

## 7. Flujo de escritura

1. **Worker** → `ingest_run` + `lluvia_*` / `ungrd_*` → **materializar** `incidente_potencial` (alerta_lluvia / evento_ungrd).
2. **Score** → `model_run` (`is_current`) + `riesgo_inmueble` / `plan_zona`.
3. **Auth** → hash cédula → `usuario` / `sesion`; L2 registra `usuario_dispositivo`.
4. **PWA / QVAC** → SELECT por id; L2 tools o push job según `incidente_potencial` + vínculos cédula.

## 8. MVP (L1) vs capa 2

| L1 | L2 |
|----|----|
| Context injection por `id_inmueble` / `id_zona` | Tools `get_inmueble` / `get_zona` / `list_incidentes_zona` |
| Auth mock o cédula→hash allowlist | Sesión + RLS por rol |
| `incidente_potencial` poblado desde worker | Push a `usuario_dispositivo` si riesgo |
| Archivos fallback | BD fuente de verdad + Realtime opcional |
| Sin guardar teléfono en claro | Token push + consentimiento explícito |

## 9. Checklist equipo

- [ ] Aprobar este doc + `db/schema.sql` (incluye auth/incidentes/push)
- [x] Proyecto Postgres/Supabase **dedicado** (`territorio-previene`, #62)
- [x] Migración + seed derived/ingest → también `incidente_potencial` (#62; ingest vía worker #64)
- [ ] `/api/qvac` lee BD por id (fallback archivo); tools = backlog L2
- [x] Documentar pepper de cédula solo en secretos (1Password / env) — `db/README.md`
- [ ] RLS + políticas por `app_rol` antes de anon key (L1: RLS deny-by-default aplicado; plan L2 en `db/README.md`)
- [ ] Issues #62 #64 #50 #38 #52

## 10. Seguridad

- **Cédula:** solo hash; pepper fuera del repo.
- **RLS off** en Supabase = exposición total con anon key.
- No mezclar este schema con otros productos del mismo proyecto MCP.
- Push: opt-in; payload sin datos de terceros; auditar `push_envio`.
