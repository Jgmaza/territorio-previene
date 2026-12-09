# QVAC — topología

**Owner:** @Jgmaza  
**Regla:** toda IA del producto es QVAC. Sin nubes de inferencia externas.

## Opciones

| ID | Modo | Pros | Contras | Cuándo |
|----|------|------|---------|--------|
| A | SDK local (on-device / laptop) | Cumple “sé tu propio centro de datos”; demo soberana | Hardware del equipo / jueces | Si hay GPU/RAM suficiente |
| B | Fabric server (endpoint evento) | Estable para demo; token del org | Dependes del server del hack | Default seguro día 1–2 |
| C | P2P / inferencia delegada | Flexible si el teléfono no corre el modelo | Más ops (túnel, peers) | Si A no alcanza y B no basta |

Endpoint Fabric del evento: `https://64.226.114.64/v1/chat/completions`

## Decisión (cerrada)

- [x] Elegida: **B — Fabric server** (plan B: A local si el server cae en demo)
- [x] Fecha: 2026-12-09
- [x] Justificación: el evento entregó API key / acceso al server de inferencia; maximiza probabilidad de demo estable con Qwen vía QVAC sin depender del hardware de cada teammate. Local/P2P quedan como escala / plan de contingencia en el pitch.
- [x] Variables (valores secretos **solo** en `.env.local`, nunca en git):
  - `QVAC_MODE=fabric`
  - `QVAC_API_URL=https://64.226.114.64/v1/chat/completions`
  - `QVAC_API_TOKEN=` *(pedir a José / 1Password del equipo — no pegar en issues ni chat público)*

## Implicaciones para el equipo

- @danelmott implementa `QvacClient` en modo `fabric` leyendo env
- La PWA **nunca** llama al endpoint desde el browser con el token; solo backend/server route
- Plan B demo: documentar 5 líneas de fallback local si Fabric no responde
