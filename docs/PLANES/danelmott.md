# Plan individual — @danelmott (MVP L1)

**Rol:** Implementación **QVAC×3 actores** + job cron técnico + QA datos  
**Depende de:** decisión de topología QVAC de **@Jgmaza** (local / Fabric / P2P)

## Regla

Toda IA = **QVAC**. Cero APIs cloud de inferencia. No eliges la topología: la implementas según `docs/QVAC_TOPOLOGY.md` (José).

## MVP L1 — qué entregas

1. Cliente QVAC **Fabric** (`QvacClient` + API key del evento; ver `docs/QVAC_TOPOLOGY.md`)
2. Capa **interpretativa**: score/plan derived + señal del worker → recomendaciones ×3
   - Gestión: qué **prevenir** (`prompts/chat_mapa.md`)
   - Campo: qué **actuar** (`prompts/campo_intervencion.md`)
   - Familias: **alerta + canales** (`prompts/familia_canales.md`)
3. Job cron técnico (ingest → clean → rescore) → alimenta el mismo contexto QVAC (P0 IDEAM)
4. Research APIs (#15, #18) y canales (#16)
5. **SDK (campo/familias):** speech-to-text, visor/multimodal, offline — roadmap #22/#38; no hay “contrato JSON” con Drave

## No es tuyo (owner José)

- Decidir local vs server vs P2P
- Validar con gestores de riesgo qué datos importan / qué lenguaje quieren oír

## Git

Branch `qvac/*` o `docs/*` → **PR a `dev`**. Spec: `docs/MVP_L1.md`
