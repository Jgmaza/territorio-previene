# MVP Capa 1 — Territorio Previene (PWA real)

Este es el **MVP que el equipo construye primero**. La capa 2 (app nativa) queda fuera hasta que L1 esté demoable.

## Regla general — IA

**Toda inferencia de IA es QVAC.** Prohibido OpenAI, Anthropic, OpenRouter u otras nubes de inferencia.

La topología se decide en el equipo (owner **@Jgmaza**):

| Opción | Descripción |
|--------|-------------|
| Local (SDK) | Inferencia en el dispositivo / máquina del equipo |
| Server Fabric | Endpoint del evento / servidor QVAC controlado |
| P2P | Inferencia delegada entre peers (p. ej. Holesail / Fabric P2P) |

**Decisión:** Fabric + API key del evento (`docs/QVAC_TOPOLOGY.md`).  
QVAC **interpreta** `score/plan` (derived) + datos del **worker**; no inventa el ranking.  
SDK (speech, visor, poca conexión) = campo/familias en #22/#38, no bloquea L0 datos.

**Datos que importan (#29):** inventario cerrado en [`docs/INFORME_DATOS_WORKER.md`](INFORME_DATOS_WORKER.md) — el worker vivo consulta **IDEAM lluvia** + **UNGRD histórico**; validación gestores en [`VALIDACION_GESTORES.md`](VALIDACION_GESTORES.md).

## Qué debe lograr el MVP L1

| Bloque | Resultado observable |
|--------|----------------------|
| **1. Carga y limpieza** | Sample (y luego datos reales) entra limpio a `data/clean` + `data/derived` |
| **2. Mapa con polígonos** | Zonas de amenaza + inmuebles; cada polígono/punto muestra info valiosa (nivel, medida, vulnerables, justificación) |
| **3. IA interoperable por actor** | Misma capa QVAC, **tres modos de recomendación** |
| **4. PWA** | Una web instalable (no app store). Familias y campo no dependen de APK/IPA |
| **5. Ingesta periódica + reentrenamiento** | Job (cron preferido) consulta fuentes; el modelo se puede **reentrenar/recalcular** con datos nuevos |

### Recomendaciones IA por actor (mismo motor, distinto prompt/contexto)

Entrada común L1: **puntaje ponderado + plan** + (cuando exista) **payload del cron**. Sin esquema JSON formal entre risk-engine y QVAC.

| Actor | Canal | Salida QVAC |
|-------|-------|-------------|
| Gestión (monitoreo) | Fabric chat | Qué **prevenir**, zona, por qué (score + plan) |
| Campo | Fabric + **SDK** (voz/visor/offline) | Qué **actuar** en la visita |
| Familias | Fabric + **SDK** (voz / poca red) | **Alertar** + **canales** oficiales |

## Fuera de MVP L1 (Capa 2+)

- App móvil nativa
- Offline-first pesado en campo
- Integración satelital/drones
- Microdatos SISBÉN en producción

## Arquitectura mínima del MVP

```mermaid
flowchart LR
  subgraph ingest [Ingesta]
    sample[Sample_o_ETL]
    cron[Cron_consulta_fuentes]
  end
  subgraph core [Nucleo]
    clean[Limpieza]
    model[Modelo_riesgo]
    plan[Plan_por_zona]
    retrain[Recalc_o_retrain]
  end
  subgraph pwa [PWA_unica]
    map[Mapa_poligonos]
    riskUI[Vista_prevencion]
    fieldUI[Vista_campo]
    famUI[Vista_familias]
    qvac[QVAC_por_actor]
  end
  sample --> clean
  cron --> clean
  clean --> model --> plan
  cron --> retrain
  retrain --> model
  plan --> map
  model --> map
  map --> riskUI
  map --> fieldUI
  map --> famUI
  plan --> qvac
  model --> qvac
  qvac --> riskUI
  qvac --> fieldUI
  qvac --> famUI
```

### Cron vs worker

Para el MVP preferimos **cron / scheduled job** (Vercel cron, GitHub Actions, o script en servidor):

- Consulta periódica de fuentes abiertas (lluvia, alertas, capas GIS si el API aguanta)
- Escribe raw → dispara limpieza → **recalcula scores y plan** (y, si hay ML, reentrena)
- Más simple de operar en entidad pública que un worker siempre encendido

Un worker largo solo si la investigación (#issues) demuestra necesidad (streaming, colas). Decisión a validar con data/QVAC.

### Reentrenamiento / recálculo

Contrato del MVP:

1. `packages/risk-engine` expone `fit_or_score(clean_path) → derived/`
2. El job de ingesta **siempre** puede volver a correr el pipeline con datos nuevos (sample hoy, GIS/IDEAM mañana)
3. Versionar artefactos: `data/derived/vYYYYMMDD/` o metadata `model_version` en CSV
4. La PWA lee la versión “current” sin redeploy manual de pesos si se publica derived

Eso es el corazón del **plan integral**: prevención continua = dato fresco + modelo actualizable + plan republished + IA por actor.

## Definition of done — demo L1

- [x] Datos limpios cargados (`data/clean` → `data/derived` / `apps/web/public/data`, `ponderado-v1`)
- [x] Mapa PWA con polígonos y popups útiles (3 roles · RoleGate / códigos)
- [x] Tres recomendaciones IA demoables (prevencion / campo / familias vía `/api/qvac` + Fabric)
- [x] Un job documentado que “consulta → limpia → rescore” (`packages/worker` + `packages/risk-engine/score.py`)
- [x] README: cómo correr PWA + pipeline (`apps/web/README.md`, `packages/*/README.md`)

### Corte 2026-12-10 (antes de demo)

**Hecho además del DoD:** contexto QVAC con score descompuesto (`componentesScore` + `score_meta`); worker IDEAM/UNGRD → `data/raw/ingest/`; PDF; visitas campo; Markdown en respuestas del chat; Fabric local en Mac (`ops/qvac-fabric`, modelo 0.6B OK latencia / calidad justa).

**Pendiente para pasar a capa 2 (prioridad mañana):**

| # | Qué | Quién |
|---|-----|-------|
| 1 | Smoke demo: PWA + Fabric propio (+ túnel si hace falta) sin 503 del evento | Ops / José + Danel |
| 2 | Release usable: `dev` → `main` y/o URL Vercel (#80) | Equipo |
| 3 | **Pitch 5+5** ensayado (`GUION_DEMO.md` + `PITCH_PROMESA.md`) | **@Jgmaza** |
| 4 | **Doc integración ≤3 pág.** listo para entrega (`INTEGRACION.md`) | **@Jgmaza** |
| 5 | (Opcional) Modelo 7B+ si el 0.6B no convence en vivo | Ops |

**No bloquea L1 / es L2:** auth cédula + push (#68), worker→BD (#62/#64), SDK voz/visor, pixel-perfect Turriago (#53).

## Cómo aporta cada quien al MVP

| Persona | Aporte a L1 |
|---------|-------------|
| @Jgmaza | Topología QVAC; datos que importan + consulta gestores de riesgo; PWA; plan integral |
| @Drave18 | Limpieza, modelo, plan, API de rescore/retrain |
| @danelmott | Implementar QVAC×3 (según topología); cron técnico; research APIs |
| @turriago | UX PWA mapa + 3 modos de UI |

## Git

- `main` protegida (solo PR)
- Trabajo → branch → **PR a `dev`**
- Release a `main` cuando el MVP L1 esté estable para demo
