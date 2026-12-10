# Túnel — Fabric en la Mac de José (equipo / Vercel)

`qvac serve` en `127.0.0.1:11435` solo lo ve esa Mac. El resto del equipo y **Vercel** pueden usarlo así:

## ¿Para qué sirve?

| Uso | Cuándo |
|-----|--------|
| **`QVAC_API_URL_FALLBACK`** (recomendado) | Primario = endpoint del **evento**; si da 503/red/timeout, la PWA llama al túnel de José |
| **`QVAC_API_URL` primario** | Solo Mac (dev local sin evento) |

Cumple forma **1** del reto (Fabric en hardware que controlamos). Detalle de reintentos: [`docs/QVAC_TOPOLOGY.md`](../../docs/QVAC_TOPOLOGY.md) · issue **#91**.

Para **URL fija $0** (sin depender de la Mac): Oracle Always Free A1 → [`ORACLE_A1.md`](./ORACLE_A1.md).

## Si el equipo aún no tenía el túnel (checklist)

1. José (o quien tenga la Mac): en `ops/qvac-fabric/`

```bash
npm i
npx qvac serve --openai -p 11435 -H 127.0.0.1 --model territorio
# otra terminal:
npx cloudflared tunnel --url http://127.0.0.1:11435
```

2. Copiar `https://….trycloudflare.com` del log.
3. En **local** (`apps/web/.env.local`) y en **Vercel** (Production + Preview):

```bash
QVAC_MODE=fabric
QVAC_API_URL=https://64.226.114.64/v1/chat/completions
QVAC_API_TOKEN=<token_evento>
QVAC_API_URL_FALLBACK=https://….trycloudflare.com/v1/chat/completions
QVAC_API_TOKEN_FALLBACK=
QVAC_MAX_TOKENS=2000
QVAC_TIMEOUT_MS=60000
```

4. Probar:

```bash
curl -sS https://….trycloudflare.com/v1/models
# PWA: consulta QVAC; si el evento está busy → source qvac-fabric-fallback
```

5. Mac con corriente, sin dormir (`caffeinate -dimsu`). Avisar al equipo / #91 si regenerás la URL (el quick tunnel **caduca** al matar `cloudflared`).

## Opción A — Cloudflare (recomendada)

```bash
npx cloudflared tunnel --url http://127.0.0.1:11435
```

### Solo Mac como primario

```bash
QVAC_API_URL=https://….trycloudflare.com/v1/chat/completions
QVAC_API_TOKEN=
```

## Opción B — ngrok

```bash
ngrok http 11435
# misma variable FALLBACK o primaria
```

## Opción C — Holesail / Tailscale

Alineado al reto (P2P). Path `/v1/chat/completions`.

## Checklist ops

- [ ] `curl https://<tunel>/v1/models` → modelo `ready`
- [ ] Completion de prueba vía túnel
- [ ] `QVAC_API_URL_FALLBACK` en Vercel = URL actual
- [ ] Equipo avisado si cambió el túnel
- [ ] No dejar un túnel estable/público sin auth delante
