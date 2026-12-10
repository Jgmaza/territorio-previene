# Ceiba

Producto del reto **Territorio Previene** (Tether Caribe Hack 2026).

> **Raíz firme para prevenir antes de reconstruir.**

Hackatón **Tether Caribe Hack 2026** × **Territorios Inteligentes** — prevención del riesgo con IA local (**QVAC**). Guía de marca: [`docs/ux/marca/GUIA_MARCA.md`](docs/ux/marca/GUIA_MARCA.md).

**MVP L1 (ahora):** PWA única con (1) carga/limpieza de datos, (2) mapa de polígonos con info útil, (3) recomendaciones QVAC por actor (prevención / campo / familias→canales), (4) job periódico de consulta + **recálculo/reentrenamiento** del modelo.

Spec: [`docs/MVP_L1.md`](docs/MVP_L1.md) · Flujo: [`docs/FLUJO_MVP.md`](docs/FLUJO_MVP.md) · Plan integral: [`docs/PLAN_INTEGRAL.md`](docs/PLAN_INTEGRAL.md)  
Lineamientos: [`docs/LINEAMIENTOS_TERRITORIO_PREVIENE.md`](docs/LINEAMIENTOS_TERRITORIO_PREVIENE.md) · [`docs/LINEAMIENTOS_QVAC.md`](docs/LINEAMIENTOS_QVAC.md) · índice [`docs/README.md`](docs/README.md)

## Equipo

| GitHub | Rol en MVP L1 |
|--------|----------------|
| [@Jgmaza](https://github.com/Jgmaza) | PWA, **topología QVAC** (local/Fabric/P2P), **datos que importan** + gestores de riesgo, plan integral |
| [@Drave18](https://github.com/Drave18) | Limpieza, modelo, plan zona, pipeline rescore/retrain |
| [@danelmott](https://github.com/danelmott) | Implementar QVAC×3 según topología decidida, cron técnico, research APIs |
| [@turriago](https://github.com/turriago) | UX `.pen` PWA (mapa + 3 modos) |

**IA:** solo QVAC — ver [`docs/QVAC_TOPOLOGY.md`](docs/QVAC_TOPOLOGY.md).

Planes: [`docs/PLANES/`](docs/PLANES/) · Cómo contribuir: [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md)

## Git (obligatorio)

- `main` **protegida** — solo PR
- Features → branch → **PR a `dev`**
- Release demo: PR `dev` → `main`

Despliegue (PWA + Fabric propio): [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md) · Fabric local: [`docs/QVAC_FABRIC_LOCAL.md`](docs/QVAC_FABRIC_LOCAL.md)

## Estructura

```text
apps/web/              # PWA Next.js + Leaflet + /api/qvac
packages/risk-engine/  # limpieza + score + rescore (Drave)
data/raw|clean|derived/
docs/                  # MVP, flujo, plan integral, investigación
prompts/               # QVAC por actor
```

### Correr PWA

```bash
cd apps/web && pnpm install && pnpm dev
```


## Datos

Sample: `data/raw/sample_datos_reto_prevencion/` — [`docs/SAMPLE.md`](docs/SAMPLE.md)

Salidas esperadas:

- `data/clean/`
- `data/derived/riesgo_inmuebles.csv`
- `data/derived/plan_zonas.csv`

## QVAC

Regla: **solo QVAC** (local SDK, Fabric server o P2P — lo decide **@Jgmaza**).  
Implementación×3 actores: **@danelmott**. Prompts en `prompts/`.
