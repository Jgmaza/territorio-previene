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

## Cómo alimentamos QVAC (sin “contrato JSON” aparte)

**No** hay entregable de esquema JSON formal entre risk-engine y QVAC. El servidor Fabric ya recibe mensajes OpenAI-compatible; el backend arma el `context` en la ruta (`apps/web/app/api/qvac`) con lo que ya existe.

| Entrada | Origen | Rol |
|---------|--------|-----|
| **Score + plan** | `data/derived/` (`riesgo_inmuebles`, `plan_zonas`, `factores_top`, `model_version`) | Referencia numérica / ranking — QVAC **no** inventa el puntaje |
| **Señal viva** | Worker/cron (#21): IDEAM y demás P0 | Contexto fresco (lluvia vs umbral, alertas) que el LLM interpreta junto al score |
| **Actor** | Rol PWA → `prevencion` / `campo` / `familias` | Prompt distinto, misma capa |

**Modelo interpretativo (Fabric, demo L1):** lee score + plan + payload del worker y responde en lenguaje de entidad (qué prevenir / qué actuar / a qué canales).

### Lectura de BD / datos (L1 vs L2)

| Capa | Mecanismo | Cómo se limita por inmueble |
|------|-----------|------------------------------|
| **L1 (ahora)** | El backend busca por `id_inmueble` / `id_zona` e **inyecta** el context en el prompt. QVAC **no** tiene acceso SQL. | Regex id + `SELECT … WHERE id = $1` (+ filtros de rol). Ver `qvacContext.ts` / `docs/SCHEMA_BD.md` |
| **L2** | Tools acotadas (`get_inmueble`, `get_zona`, `list_incidentes_zona`) ejecutadas en el servidor | Mismos ids y roles; **nunca** SQL libre |

El worker alimenta señales que en BD se modelan como **`incidente_potencial`** (posibles accidentes / alertas), no solo JSON suelto.

## SDK — campo y familias (capa 2 / bonus L1)

Además del chat interpretativo en Fabric, el **QVAC SDK** habilita capacidades on-device cuando hay poca conexión o hace falta multimodal:

| Capacidad | Actor | Para qué |
|-----------|-------|----------|
| Speech-to-text / voz | Campo (y familias) | Reportar visita o pedir ayuda sin teclear |
| Visor / multimodal | Campo | Foto de daño + contexto local |
| Inferencia local (plan B) | Todos | Demo sin Fabric o zona sin red |

Prioridad L1: **Fabric + score + derived (+ stub worker)**. SDK = roadmap explícito en pitch y issues #22 / #38 (no bloquea el score de Drave).

## Implicaciones para el equipo

- @danelmott: `QvacClient` en modo `fabric` (env + API key del evento); prompts ×3; worker alimenta el mismo context
- @Drave18: **no** debe un “JSON contrato QVAC”; basta CSV/meta derived estables (`ponderado-v1`)
- La PWA **nunca** llama al endpoint desde el browser con el token; solo backend/server route
- Plan B demo: fallback local / SDK si Fabric no responde
