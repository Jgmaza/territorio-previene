# Plan individual — @danelmott (MVP L1)

**Rol:** **QVAC×3 actores** + investigación de fuentes/cron + diseño del job de ingesta

## MVP L1 — qué entregas

1. Cliente QVAC (Fabric/SDK) server-side
2. Tres modos de recomendación:
   - Gestión: qué **prevenir** (`prompts/chat_mapa.md`)
   - Campo: qué **actuar** (`prompts/campo_intervencion.md`)
   - Familias: **alerta + canales** (`prompts/familia_canales.md`)
3. Investigación: **qué datos valen la pena consultar cada X tiempo** (IDEAM, GIS BQ, alertas) → fundamentar el cron
4. Diseño del job (preferimos **cron** sobre worker largo salvo evidencia)
5. Apoyo a Drave en QA de datos y contrato de contexto

## Issues de investigación (prioridad)

Fundar el MVP en lo real: frecuencias, APIs, límites, CRS, privacidad. Comentar hallazgos en las issues.

## Git

Branch `qvac/*` o `docs/*` → **PR a `dev`**. Spec: `docs/MVP_L1.md`
