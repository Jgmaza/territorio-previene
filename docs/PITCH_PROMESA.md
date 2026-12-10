# Promesa de pitch (5 min) — Ceiba (validación MVP)

**Marca:** **Ceiba** — *«Raíz firme para prevenir antes de reconstruir.»* ([guía de marca](ux/marca/GUIA_MARCA.md))  
**Owner:** @Jgmaza  
**Estado:** borrador validado (ronda 1) · **foco mañana:** ensayar pitch 5+5 + cerrar `INTEGRACION.md`  
**Guion minuto a minuto:** [`GUION_DEMO.md`](GUION_DEMO.md)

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

**Gancho (lo que les gusta oír):** prevenir sale mejor que pagar el desastre — familias afectadas, costo de reubicar/mitigar e impacto social-ambiental son el **costo de oportunidad** de no actuar.

**Demo:** plan interoperable en el mapa: prioriza zonas, muestra familias vulnerables + medida + costo estimado; QVAC le dice a gestión **qué prevenir**, a campo **qué actuar**, y a familias **a qué canales conectarse**.

**Cierre:** el pipeline limpia → score explicable → plan → IA interpretativa vs señales frescas (lluvia/alertas); con data real (POT, IDEAM, IGAC, …) se recalcula/reentrena hacia un **modelo institucional** de prevención (2027: menos crisis, menos déficit).

## Qué NO decir en el pitch

- Que ya somos el sistema oficial del distrito
- Que predecimos desastres con ML black-box no explicable (el reto exige explicabilidad)
- Que el sample sintético es el mapa real de Barranquilla

## Arco de demo sugerido

1. Mapa / polígonos con riesgo  
2. Plan por zona  
3. QVAC×3 (un ejemplo corto por actor)  
4. “Cron + rescore” = cómo se vuelve oficial con data real  
