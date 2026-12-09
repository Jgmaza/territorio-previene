# Plan individual — @drave18

**Rol:** Limpieza de datos + modelo de riesgo explicable + plan por zona  
**Pair:** @danelmott (QA datos + contrato para QVAC)

## Objetivo

Que el resto del equipo tenga, lo antes posible, artefactos en `data/clean` y `data/derived` para pintar el mapa y alimentar QVAC.

## Tareas

1. **Limpieza reproducible** del sample (`data/raw/sample_datos_reto_prevencion/`)
   - Duplicados, lat/lon invertidas, barrios MAYÚSCULAS, vacíos material/estado, flag 2026
2. **Modelo de riesgo** fórmula ponderada → `docs/MODELO_RIESGO.md` + `data/derived/riesgo_inmuebles.csv`
3. **Plan por zona** → `data/derived/plan_zonas.csv` (medida, orden, meta de reducción, justificación)
4. Acordar con Danel el **JSON de contexto** por inmueble/zona para prompts QVAC
5. (Opcional) Señal de frecuencia histórica con `eventos_historicos` sin reemplazar la fórmula

## Definition of done

- [ ] Scripts o notebook documentados en README del package
- [ ] `riesgo_inmuebles.csv` con puntaje, nivel, rank, factores
- [ ] `plan_zonas.csv` con meta de reducción recalculable
- [ ] PR a `dev` con sample limpio

## Issues

Buscar labels `data` + `L0` asignadas a ti.
