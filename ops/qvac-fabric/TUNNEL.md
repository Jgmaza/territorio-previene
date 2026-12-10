# Túnel — exponer Fabric al equipo / Vercel

`qvac serve` en `127.0.0.1:11435` solo lo ve esta Mac. Para PWA en Vercel o compañeros:

## Opción A — Cloudflare Tunnel (recomendada)

1. `npx cloudflared` o binario instalado ([docs](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/)).
2. Con Fabric corriendo:

```bash
npx cloudflared tunnel --url http://127.0.0.1:11435
```

3. Copiar la URL `https://….trycloudflare.com`.

### Uso como **primario** (solo Mac)

```bash
QVAC_MODE=fabric
QVAC_API_URL=https://….trycloudflare.com/v1/chat/completions
QVAC_API_TOKEN=
QVAC_MAX_TOKENS=2000
```

### Uso como **fallback** del endpoint del evento (recomendado demo)

```bash
QVAC_MODE=fabric
QVAC_API_URL=https://64.226.114.64/v1/chat/completions
QVAC_API_TOKEN=<token_evento>
QVAC_API_URL_FALLBACK=https://….trycloudflare.com/v1/chat/completions
QVAC_API_TOKEN_FALLBACK=
```

El cliente (`apps/web/lib/qvacClient.ts`) reintenta el primario y, ante `red|timeout|429|5xx`, llama al Fabric de la Mac. La API puede devolver `source: "qvac-fabric-fallback"`.

5. Mac **conectada a corriente**, sin dormir (`caffeinate -dimsu`).

## Opción B — ngrok

```bash
ngrok http 11435
# misma idea en QVAC_API_URL o QVAC_API_URL_FALLBACK
```

## Opción C — Holesail / Tailscale

Alineado al reto (P2P) o VPN del equipo. Path `/v1/chat/completions`.

## Checklist ops

- [ ] `curl https://<tunel>/v1/models` → modelo `ready`
- [ ] Completion de prueba
- [ ] Avisar al equipo (URL quick tunnel caduca al reiniciar)
- [ ] No dejar Fabric estable/público sin auth
