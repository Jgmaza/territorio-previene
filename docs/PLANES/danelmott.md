# Plan individual — @danelmott (MVP L1)

**Rol:** Implementación **QVAC×3 actores** + job cron técnico + QA datos  
**Depende de:** decisión de topología QVAC de **@Jgmaza** (local / Fabric / P2P)

## Regla

Toda IA = **QVAC**. Cero APIs cloud de inferencia. No eliges la topología: la implementas según `docs/QVAC_TOPOLOGY.md` (José).

## MVP L1 — qué entregas

1. Cliente QVAC según topología decidida (`QvacClient` + env)
2. Tres modos de recomendación:
   - Gestión: qué **prevenir** (`prompts/chat_mapa.md`)
   - Campo: qué **actuar** (`prompts/campo_intervencion.md`)
   - Familias: **alerta + canales** (`prompts/familia_canales.md`)
3. Job cron técnico (ingest → clean → rescore) según fuentes priorizadas por José + tu research de APIs
4. Research técnica de APIs (límites, CRS, endpoints) — issues #15, #18
5. Apoyo a Drave en QA y contrato de contexto JSON

## No es tuyo (owner José)

- Decidir local vs server vs P2P
- Validar con gestores de riesgo qué datos importan / qué lenguaje quieren oír

## Git

Branch `qvac/*` o `docs/*` → **PR a `dev`**. Spec: `docs/MVP_L1.md`
