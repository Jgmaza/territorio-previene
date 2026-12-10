# Territorio Previene — PWA (`apps/web`)

Next.js App Router + Leaflet + modos Prevención / Campo / Familias + `/api/qvac` (Fabric).

## Setup

```bash
cd apps/web
cp .env.example .env.local   # pegar QVAC_API_TOKEN del equipo
pnpm install
pnpm dev
```

Abre http://localhost:3000

## Datos

Estáticos en `public/data/`:

- `zonas_amenaza.geojson` (sample)
- `riesgo_inmuebles.csv` / `plan_zonas.csv` / `score_meta.json` (generados por `packages/risk-engine/score.py`). `score_meta.json` trae los indicadores globales: inmuebles y personas por nivel antes y después del plan; menores de 5, adultos mayores y personas con discapacidad en crítico y cuántos salen de crítico; inmuebles y personas que bajan de nivel; construcciones nuevas detectadas, y costo del plan.

Copia espejo en `../../data/derived/`.

## QVAC

Roles UI: `monitoreo` | `campo` | `ciudadania` (`lib/roles.ts`). Gate al entrar; Familias no ve puntos/costos.

`POST /api/qvac` con `{ "actor": "prevencion"|"campo"|"familias", "context": {...} }` (mapeo desde el rol).

- Con `QVAC_API_TOKEN` → Fabric
- Si falla → fallback local (la demo no se cae)

Token solo server-side.

## PWA

`/manifest.webmanifest` — en móvil: añadir a pantalla de inicio.

## Git

`feat/*` → PR a `dev`.
