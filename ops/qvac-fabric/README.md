# ops/qvac-fabric

Corre **QVAC Fabric** en la máquina del equipo (no ChatGPT: solo API OpenAI-compatible).

## Quick start (Mac José)

```bash
cd ops/qvac-fabric
npm i
npx qvac doctor
npx qvac configure -y --modality chat   # o editar qvac.config.json
npx qvac serve --openai -p 11435 -H 127.0.0.1 --model territorio
```

Config actual (`qvac.config.json`): alias `territorio` → `QWEN3_600M_INST_Q4`.

**No** uses la clave `ctxSize` en `config` de este CLI (0.15.x la rechaza y el modelo queda en `error`).

## PWA local

En `apps/web/.env.local`:

```bash
QVAC_MODE=fabric
QVAC_API_URL=http://127.0.0.1:11435/v1/chat/completions
QVAC_API_TOKEN=
QVAC_MAX_TOKENS=2000
QVAC_TIMEOUT_MS=60000
```

## Túnel para el equipo / Vercel

Ver [`TUNNEL.md`](./TUNNEL.md). Bench + costeo: [`BENCH.md`](./BENCH.md). Guía larga: [`docs/QVAC_FABRIC_LOCAL.md`](../../docs/QVAC_FABRIC_LOCAL.md).

## VPS gratis (Oracle Always Free A1)

URL fija $0 para fallback: [`ORACLE_A1.md`](./ORACLE_A1.md) · `install-oracle.sh` · `cloud-init-oracle.yaml`.

## Scripts útiles

```bash
npm run serve   # qvac serve --openai -p 11435
npm run doctor
```
