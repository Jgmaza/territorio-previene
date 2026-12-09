# Plan individual — @Drave18 (MVP L1)

**Rol:** Limpieza + modelo + plan por zona + **pipeline de rescore/retrain**

## MVP L1 — qué entregas

1. Carga y limpieza del sample → `data/clean/`
2. Score explicable + `riesgo_inmuebles.csv`
3. `plan_zonas.csv` (medida, orden, meta)
4. Función/script: `rescore` (y si aplica `retrain`) que el **cron** pueda llamar con datos nuevos
5. Contrato JSON de contexto para QVAC (@danelmott)

## Investigación que te pedimos en issues

- Qué features del sample (y de fuentes reales) deben entrar al modelo para que el rescore tenga sentido
- Cómo versionar `model_version` / derived

## Git

Branch `data/*` → **PR a `dev`**. Spec: `docs/MVP_L1.md`
