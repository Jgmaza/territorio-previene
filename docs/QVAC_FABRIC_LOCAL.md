# QVAC Fabric propio (Mac / servidor del equipo)

**Owner:** @Jgmaza · Relacionado: [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md) · Docs oficiales: [HTTP server](https://docs.qvac.tether.io/cli/http-server/) · [Platform support](https://docs.qvac.tether.io/sdk/platform-support/)

Objetivo: **no depender del Fabric compartido del evento** (`64.226.114.64`) cuando responde 503 *server is busy*. Montar Fabric en hardware que **controlamos** (forma 1 del reto).

## Hardware de referencia (José)

| | |
|--|--|
| Chip | Apple **M2 Pro** (arm64 + Metal — soportado) |
| RAM | **16 GB** unificada |
| Disco | Suficiente (dejar ≥10 GB libres para modelos) |
| Node | ≥ **22.17** (en esta máquina ya hay v24.x) |

### ¿Qué modelo cabe?

| Modelo | En M2 Pro 16 GB | Notas |
|--------|-----------------|-------|
| Qwen3 **600M** Q4 (default CLI) | Excelente | Rápido; calidad básica |
| ~7–8B Q4 | Bueno para demo | Recomendado pitch |
| **27B Q4** (como el del evento) | Arriesgado / lento | Puede no cargar; mejor en GPU alquilada |

Para el reto basta un modelo QVAC que corra estable; no hace falta clonar el 27B del evento.

## A. Montar en tu Mac (desarrollo + demo)

### 1. Instalar CLI (local al repo)

`npm install -g` puede fallar por permisos (`EACCES`). Preferir carpeta del repo:

```bash
cd ops/qvac-fabric
npm i                 # @qvac/cli en node_modules
npx qvac --version
npx qvac doctor       # Node ≥22.17 + Metal
```

### 2. Configurar modelo

```bash
npx qvac configure -y --modality chat
# o editar qvac.config.json (alias territorio → QWEN3_600M_INST_Q4)
```

Ejemplo válido en CLI **0.15.x** (sin `ctxSize` — esa clave rompe el load):

```json
{
  "serve": {
    "models": {
      "territorio": {
        "model": "QWEN3_600M_INST_Q4",
        "default": true,
        "preload": false
      }
    }
  }
}
```

### 3. Arrancar Fabric (OpenAI-compatible)

```bash
cd ops/qvac-fabric
npm run serve
# equivalente: npx qvac serve --openai -p 11435 -H 127.0.0.1 --model territorio
```

Probar:

```bash
curl -sS http://127.0.0.1:11435/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "territorio",
    "messages": [{"role": "user", "content": "Di solo: ok"}],
    "max_tokens": 64
  }'
```

**Bench medido (2026-12-10, M2 Pro 16 GB, Qwen3 0.6B Q4):** ~**170 tok/s**, ~**2–3 s** por respuesta L1. Detalle y costeo VPS/GPU: [`ops/qvac-fabric/BENCH.md`](../ops/qvac-fabric/BENCH.md). Túnel: [`ops/qvac-fabric/TUNNEL.md`](../ops/qvac-fabric/TUNNEL.md).

### 4. Apuntar la PWA

En `apps/web/.env.local` (nunca en git):

```bash
QVAC_MODE=fabric
QVAC_API_URL=http://127.0.0.1:11435/v1/chat/completions
# Token vacío OK en localhost (el cliente lo permite)
QVAC_API_TOKEN=
QVAC_MAX_TOKENS=2000
QVAC_TIMEOUT_MS=60000
```

Reiniciar `pnpm dev`. En la UI, QVAC debe devolver `source: "qvac-fabric"` (no `fallback-local`).

### 5. Compartir con el equipo (Mac encendida) — túnel de José

Si el equipo **aún no** tenía URL pública del Fabric: usar el **túnel Cloudflare de esta Mac** como `QVAC_API_URL_FALLBACK` (evento sigue siendo primario). Guía paso a paso: [`ops/qvac-fabric/TUNNEL.md`](../ops/qvac-fabric/TUNNEL.md).

`localhost` solo lo ve José. Opciones:

| Método | Cómo | Notas |
|--------|------|-------|
| **Cloudflare Tunnel / ngrok** | Túnel HTTPS → `11435` | URL pública temporal |
| **Holesail** (mencionado en el reto) | P2P / túnel | Alineado al criterio de arquitectura del challenge |
| VPN / Tailscale | Misma LAN virtual | Bien para el equipo, no para jueces externos |

Los compañeros (o el deploy de la PWA) ponen:

```bash
QVAC_API_URL=https://<tu-tunel>/v1/chat/completions
```

Requisitos: Mac **no dormir**, proceso con batería/cargador, red estable.

## B. Alojarlo en un servidor que desplegamos

### ¿Puede ir en el mismo host que la PWA?

| Host | ¿PWA Next? | ¿Fabric QVAC? |
|------|------------|---------------|
| **Vercel / Netlify (serverless)** | Sí | **No** — Fabric necesita proceso Node **largo** + modelo en RAM |
| **VPS CPU** (DigitalOcean, etc.) | Sí (Node/Docker) | Solo modelos **pequeños** |
| **GPU cloud** (RunPod, Vast, …) | Mejor no mezclar | **Sí** — ideal 7B–27B |
| **Mac Mini / laptop en sitio** | No hace falta | Sí + túnel |

Arquitectura recomendada de release:

```text
                    ┌─────────────────────────────┐
  Jueces / equipo → │  PWA (Vercel o VPS)         │
                    │  apps/web  /api/qvac        │
                    └─────────────┬───────────────┘
                                  │ QVAC_API_URL
                                  ▼
                    ┌─────────────────────────────┐
                    │  Fabric QVAC (siempre on)   │
                    │  qvac serve --openai        │
                    │  Mac M2  -o-  VPS/GPU       │
                    └─────────────────────────────┘
```

**Regla del reto:** ese servidor debe correr **QVAC Fabric**, no OpenAI/Anthropic/OpenRouter.

### Checklist servidor Fabric (GPU o VPS)

1. Ubuntu 22+ (o Mac remoto) + Node ≥ 22.17  
2. `npm i -g @qvac/cli` → `qvac configure` → `qvac serve --openai --host 0.0.0.0` (si el CLI lo permite; si no, reverse proxy)  
3. Reverse proxy (Caddy/Nginx) con HTTPS + auth básica o token que solo conozca la PWA  
4. Firewall: solo puerto 443 (o el del túnel)  
5. En el deploy de la PWA: `QVAC_API_URL=https://fabric.tudominio/v1/chat/completions`  
6. Healthcheck: cron `curl` cada 5 min; alertar si 5xx  

### Coste / tamaño (dic-2026, vs bench local)

| Escenario | Coste orientativo | Cuándo |
|-----------|-------------------|--------|
| Mac M2 + túnel (0.6B medido ~170 tok/s) | ~$0 | Hack / demo en sala |
| VPS CPU 8 GB (DO Basic) | ~$48/mes | URL fija, modelo chico |
| GPU 4090 Community 8 h | ~$2.7 (@ $0.34/h) | Pitch con 7B–27B |
| GPU 4090 Secure / día | ~$8–21 | Jueces 24/7 más fiable |

Tabla completa: [`ops/qvac-fabric/BENCH.md`](../ops/qvac-fabric/BENCH.md).

## C. Relación con `main` / producción

Ver [`DESPLIEGUE.md`](DESPLIEGUE.md):

1. Merge `dev` → `main` (release demo)  
2. Deploy PWA desde `main`  
3. Fabric **aparte** (Mac o GPU) con env de producción apuntando a él  
4. Endpoint del evento solo como respaldo de desarrollo (`QVAC_API_URL` alterno)

## D. Troubleshooting

| Síntoma | Qué mirar |
|---------|-----------|
| PWA `degraded: http_503` al evento | Cambiar a Fabric propio (esta guía) |
| `degraded: red` / timeout a localhost | ¿`qvac serve` corriendo? ¿puerto 11435? |
| Modelo no carga / OOM | Bajar a 600M o 7B; cerrar apps pesadas |
| `respuesta_vacia` | Subir `QVAC_MAX_TOKENS` (≥2000) |
| Equipo no conecta | Túnel caído o Mac dormida |

## E. Mensaje honesto en el pitch

> La IA corre en **QVAC Fabric bajo nuestro control** (máquina del equipo / servidor propio). El endpoint compartido del hack se usó en desarrollo; en demo evitamos saturar el servidor del evento.
