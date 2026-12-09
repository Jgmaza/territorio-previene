# Promesa de pitch (5 min) — validación MVP

**Owner:** @Jgmaza  
**Estado:** borrador validado (ronda 1)

## Intención del equipo (cruda)

> Solución = plan interoperable que predice el riesgo en tiempo real y avisa a quienes lo necesitan; con data real el modelo se entrena de forma óptima hasta ser el modelo oficial de prevención.

## Validación (asistente MVP)

| Afirmación | ¿Demoable en L1? | Riesgo ante jurado | Ajuste |
|------------|------------------|--------------------|--------|
| Plan interoperable (prevención + campo + familias) | Sí | Bajo | Mantener — es el núcleo |
| Avisar a quien lo necesita (3 actores + canales) | Sí (QVAC×3) | Bajo | Mantener |
| “Predecir en tiempo real” | Parcial | Alto si suena a magia | Decir: **riesgo actualizado** vía score + job periódico (cron), no satélite en vivo |
| “Modelo oficial de prevención” | No en 2 días | Alto (sobreclaim) | Decirlo como **visión / plan integral**: pipeline listo para reentrenar/recalcular con datos reales |

## Promesa cerrada para el pitch (usar esta)

**En 5 minutos mostramos un plan de prevención interoperable:** el mapa prioriza zonas, QVAC le dice a gestión **qué prevenir**, a campo **qué actuar**, y a familias **a qué canales oficiales conectarse** — y el mismo pipeline puede **recalcularse/reentrenarse** cuando entre data real, camino a un modelo institucional de prevención.

## Qué NO decir en el pitch

- Que ya somos el sistema oficial del distrito
- Que predecimos desastres con ML black-box no explicable (el reto exige explicabilidad)
- Que el sample sintético es el mapa real de Barranquilla

## Arco de demo sugerido

1. Mapa / polígonos con riesgo  
2. Plan por zona  
3. QVAC×3 (un ejemplo corto por actor)  
4. “Cron + rescore” = cómo se vuelve oficial con data real  
