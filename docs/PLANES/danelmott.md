# Plan individual — @danelmott (MVP L1)

**Rol:** Implementación **QVAC×3** + worker/cron + QA smoke LLM  
**Depende de:** topología QVAC de **@Jgmaza** (`docs/QVAC_TOPOLOGY.md` — Fabric evento + fallback Mac)

## Regla

Toda IA = **QVAC**. Cero APIs cloud de inferencia.

## Prioridad ahora (demo)

| Issue | Qué |
|-------|-----|
| **#91** | **Smoke riguroso** en prod: 3 roles + `source`/`endpoint`/latencia + fallback túnel (ops ya listo; falta evidencia en el hilo) |
| **#107** | **QA contenido:** respuesta LLM vs **score + contexto actual** (señales) ×3 actores |
| **#92** | Worker actualidad: instituciones → señales para QVAC (si aún hay gaps) |
| **#64** | Persistir ingest lluvia/UNGRD en BD |
| **#80** | Release/Fabric propio (ops, con José) |
| **#38** | Campo + QVAC; SDK STT/visor = L2 (UI en #90) |

## Ya cerrado (referencia)

#51 worker IDEAM/UNGRD · #21 cron · #22 QVAC×3 base · research #15/#16/#18

## MVP L1 — entregas

1. Cliente Fabric estable (primario + fallback)  
2. Contexto interpretativo: score/plan + señales worker → ×3 actores  
3. Job ingest institucional vivo → mismos `senales` que lee `/api/qvac`  
4. SDK campo/familias (STT, visor) — roadmap L2  

## Git

Branch `qvac/*` o `data/*` → **PR a `dev`**.
