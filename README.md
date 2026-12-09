# Territorio Previene

Hackatón **Tether Caribe Hack 2026** × **Territorios Inteligentes** — prevención del riesgo en el territorio con IA local (QVAC).

Producto único multi-rol: equipo de prevención, funcionarios de campo y familias. El score de riesgo es una **fórmula explicable**; QVAC asiste en lenguaje operativo (qué prevenir, qué hacer, en qué orden).

## Equipo

| GitHub | Rol |
|--------|-----|
| [@Jgmaza](https://github.com/Jgmaza) | Producto, web/PWA, plan integral estatal, repo |
| [@drave18](https://github.com/drave18) | Limpieza de datos, modelo de riesgo, plan por zona |
| [@danelmott](https://github.com/danelmott) | QVAC, soluciones de datos por capa, investigación abiertos |
| [@turriago](https://github.com/turriago) | UX en `.pen` (mapa por capas) |

Planes individuales: [`docs/PLANES/`](docs/PLANES/).

## Capas MVP

| Capa | Qué | Dueños |
|------|-----|--------|
| L0 | Datos limpios + score + plan por zona | drave18 (+ danelmott QA) |
| L1 | Web mapa + plan para gestión de riesgo | José + turriago UX |
| L2 | PWA campo + asistente QVAC | José UI + danelmott QVAC |
| L3 | PWA consulta familias | José + turriago + QVAC textos |
| L4 | Bonus (lluvia, costeo, notificaciones) | abierto |
| L5 | Escala: app nativa + datos oficiales BQ | post-hack / pitch |

Detalle de datos por capa: [`docs/CAPAS_DATOS.md`](docs/CAPAS_DATOS.md).  
Plan integral y conexiones estatales: [`docs/PLAN_INTEGRAL.md`](docs/PLAN_INTEGRAL.md).

## Estructura

```text
territorio-previene/
  apps/web/           # Next.js + PWA (por implementar)
  packages/risk-engine/
  data/raw|clean|derived/
  docs/               # reto, sample, capas, investigación, planes
  prompts/            # prompts QVAC
```

## Datos

Sample sintético en `data/raw/sample_datos_reto_prevencion/`. Explicación: [`docs/SAMPLE.md`](docs/SAMPLE.md).

Artefactos que debe producir data:

- `data/clean/` — tablas limpias
- `data/derived/riesgo_inmuebles.csv`
- `data/derived/plan_zonas.csv`

## QVAC

Inferencia **100% local / Fabric** — sin OpenAI/Anthropic. Owner: **danelmott**. Ver `prompts/` y issues etiquetadas `qvac`.

## Git flow

- `main` — demo estable
- `dev` — integración
- ramas: `data/*`, `ux/*`, `feat/*`, `docs/*`

## Cómo empezar (cuando exista la app)

```bash
# data
ls data/raw/sample_datos_reto_prevencion

# web (pendiente scaffold)
cd apps/web && pnpm i && pnpm dev
```

## Documentos clave

- [`docs/RETO.md`](docs/RETO.md) — enunciado combinado
- [`docs/SAMPLE.md`](docs/SAMPLE.md) — qué trae el sample
- [`docs/CAPAS_DATOS.md`](docs/CAPAS_DATOS.md) — soluciones de datos por capa
- [`docs/INVESTIGACION_DATOS.md`](docs/INVESTIGACION_DATOS.md) — GIS Barranquilla, IDEAM, catastro
- [`docs/PLAN_INTEGRAL.md`](docs/PLAN_INTEGRAL.md) — arquitectura de producto + conexiones estatales
- [`docs/INTEGRACION.md`](docs/INTEGRACION.md) — borrador entregable ≤3 páginas
