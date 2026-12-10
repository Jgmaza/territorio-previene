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

## Las 3 formas del reto (lineamientos QVAC)

| # | Forma | Qué es | ¿Nube OpenAI/etc.? |
|---|--------|--------|---------------------|
| 1 | **Fabric en máquina que controlas** | Corres QVAC Fabric en laptop/GPU propia (o VPS/GPU **tuya**, no API de terceros) y expones `/v1/chat/completions` | No — es inferencia delegada bajo tu control |
| 2 | **SDK on-device** | Inferencia en el dispositivo (campo/familias / laptop demo) | No |
| 3 | **Servidor del evento** | Endpoint gratis del hack (`64.226.114.64`) + token org | No — lo opera Tether para el evento |

P2P / túnel (p. ej. Holesail) = cómo **publicar** la opción 1 si el teléfono no tiene GPU.

**Prohibido:** OpenAI, Anthropic, OpenRouter u otras nubes de inferencia cerradas → descalificación.

## Decisión (viva — evento + túnel Mac)

- [x] **Primario:** forma **3** — Fabric del evento (`QVAC_MODE=fabric` + token)
- [x] **Fallback automático:** forma **1** — Fabric en la **Mac de @Jgmaza** expuesto con **Cloudflare Tunnel** (`QVAC_API_URL_FALLBACK`)
- [x] Fecha: 2026-12-09; revisada 2026-12-10 (503 + client retry/fallback)
- [x] **Orden de fallo en runtime** (`apps/web/lib/qvacClient.ts`):
  1. Llamada al endpoint del evento
  2. Si `red` / `timeout` / `429` / `5xx` → **reintento ~800 ms** al mismo primario
  3. Si sigue fallando y hay fallback → **túnel de José** (`source: qvac-fabric-fallback`)
  4. Si ambos fallan → **`fallback-local`** (plantillas sin LLM; decirlo en demo)
- [x] Variables (secretos **solo** en `.env.local` / Vercel; no en git):
  - `QVAC_MODE=fabric`
  - `QVAC_API_URL=` `https://64.226.114.64/v1/chat/completions`
  - `QVAC_API_TOKEN=` token del evento
  - `QVAC_API_URL_FALLBACK=` `https://<tunel-jose>.trycloudflare.com/v1/chat/completions`
  - `QVAC_API_TOKEN_FALLBACK=` *(vacío OK en trycloudflare / localhost)*
  - `QVAC_MAX_TOKENS=2000` · `QVAC_TIMEOUT_MS=60000`

**Cómo usar el túnel de José si el equipo aún no lo tenía:** guía [`ops/qvac-fabric/TUNNEL.md`](../ops/qvac-fabric/TUNNEL.md) · Fabric local [`QVAC_FABRIC_LOCAL.md`](QVAC_FABRIC_LOCAL.md). La URL `*.trycloudflare.com` **caduca** al reiniciar `cloudflared`; José regenera y actualiza `QVAC_API_URL_FALLBACK` en Vercel + avisa en #91.

**Alternativa $0 con URL fija:** Oracle Always Free A1 → [`ops/qvac-fabric/ORACLE_A1.md`](../ops/qvac-fabric/ORACLE_A1.md) (mismo `QVAC_API_URL_FALLBACK`, sin depender de que la Mac esté despierta).

### Diagnóstico 503 / degradación (2026-12-10)

Sonda al endpoint del evento:

```text
HTTP 503  {"error":{"code":503,"message":"The server is busy, try again later","type":"unavailable_error"}}
```

A veces responde **200** pero con `content` vacío y solo `reasoning_content` (presupuesto de tokens gastado en “pensar”).

| Síntoma en la PWA | Causa probable | Qué hacer |
|-------------------|----------------|-----------|
| `degraded: http_503` + `source: fallback-local` | Evento busy **y** sin fallback / Mac apagada | Arrancar Fabric+túnel José; set `QVAC_API_URL_FALLBACK` |
| `source: qvac-fabric-fallback` | Primario falló; contestó el túnel Mac | OK para demo — mencionar “Fabric del equipo” |
| `degraded: timeout` / `red` | Latencia o red | Subir timeout; verificar túnel |
| `degraded: sin_tokens` / `respuesta_vacia` | `max_tokens` corto vs razonamiento | Mantener `QVAC_MAX_TOKENS≥2000` |
| HTTP **503** en `/api/qvac` con “Datos del modelo no disponibles” | No hay `plan_zonas` (archivos/BD vacíos) | Distinto: arreglar datos, no Fabric |
| Respuesta OK amarrada al plan | Context injection + tools L2 funcionando | Nada |

**Conclusión:** los 503 con mensaje *server is busy* **sí** son del servidor compartido del hack. Solución de producto: **no depender solo de él en el pitch** — tener Fabric local apuntando con `QVAC_API_URL=http://127.0.0.1:…` (misma ruta `/api/qvac`, cero cambio de UI).

### ¿Alquilar nube para el LLM?

| Opción | ¿Válida en el reto? |
|--------|---------------------|
| OpenAI / Anthropic / OpenRouter | **No** — descalifica |
| VPS/GPU donde **ustedes** instalan **QVAC Fabric** y solo ustedes lo usan | **Sí** — es forma 1 (dispositivo que controlan) |
| Seguir con el endpoint del evento + fallback | Sí, pero frágil si está busy |

Recomendación: **demo día = Fabric en una laptop del equipo con GPU/RAM suficiente** (o un box GPU propio con Fabric); el endpoint del evento queda como atajo de desarrollo. Documentar ambos URLs en el pitch.

**Guía práctica (Mac M2 + servidor propio):** [`QVAC_FABRIC_LOCAL.md`](QVAC_FABRIC_LOCAL.md) · **Release `main`:** [`DESPLIEGUE.md`](DESPLIEGUE.md).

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
