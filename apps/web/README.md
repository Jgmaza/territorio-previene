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

`POST /api/qvac` con `{ "actor": "prevencion"|"campo"|"familias", "id_zona"?, "id_inmueble"?, "visita"? }` (mapeo desde el rol).

El navegador solo dice **qué** zona o inmueble consulta. El **servidor arma el contexto** desde el score (`public/data`), el worker (`data/raw/ingest`) y los canales verificados (`prompts/canales_verificados.json`), y aplica la privacidad por rol (`lib/qvacContext.ts`):

| Actor | Recibe | No recibe |
|---|---|---|
| `prevencion` | plan de la zona (cobertura, meta, costos), críticos top, indicadores globales, lluvia y UNGRD | datos de hogares |
| `campo` | ficha del inmueble, plan sin costos, visita (checklist y notas), lluvia | costos, coordenadas |
| `familias` | agregados de la zona y canales verificados | inmuebles, hogares, costos, conteos de vulnerables |

- Con `QVAC_API_TOKEN` → Fabric (`lib/qvacClient.ts`: timeout 30 s, `max_tokens` 2000 (el modelo gasta tokens en razonar antes de responder), un reintento en error de red/5xx/429, el razonamiento `<think>` del modelo se descarta).
- Si falla (`sin_token`, `timeout`, `http_500`, `tls`, `respuesta_vacia`…) → respaldo local con plantillas, y la respuesta trae `source` y `degraded` (la demo no se cae).
- `QVAC_MODE=off` fuerza el respaldo; con `QVAC_API_URL` a localhost el token es opcional.

Pruebas del contexto, la privacidad y el cliente: `node --test apps/web/tests/qvac.test.mjs` (Node ≥ 22).

Modo **campo**: cola de "Siguientes visitas" (críticos y altos por orden de zona) y checklist por amenaza con notas, guardados en el dispositivo (`lib/visitas.ts`).

Token solo server-side.

## PDF (plantillas, sin IA)

`POST /api/pdf` con `{ "tipo": "inmueble"|"zona"|"familia", "actor", "id_zona"?, "id_inmueble"?, "visita"? }` devuelve un PDF A4. **El LLM no redacta ni rellena nada**: `lib/pdfFicha.ts` arma el contenido con las filas de `plan_zonas.csv` / `riesgo_inmuebles.csv`, la señal de lluvia y textos fijos; `lib/pdfRender.ts` lo dibuja con `pdf-lib`. El botón «Descargar PDF» del panel usa la plantilla que corresponde al rol.

| Plantilla | Quién | Contenido |
|---|---|---|
| `inmueble` | monitoreo, campo | Puntaje, nivel, factores, medida, ocupantes registrados, zona, lluvia, **checklist de visita** (casillas; marca cumple/problema si se envía la `visita` guardada) y espacio para notas y firmas. Sin coordenadas ni costos |
| `zona` | monitoreo (con costos y críticos por prioridad), campo (sin costos) | Resumen, cobertura por medida, meta, justificación |
| `familia` | cualquier rol | Solo agregados de la zona: nivel, barrios, qué hacer (texto fijo por amenaza) y canales oficiales verificados. Sin inmuebles, hogares ni costos |

El pie de cada PDF indica la versión del modelo, de dónde salieron los datos y el retraso de la lluvia (IDEAM no es tiempo real). Pruebas: `node --test apps/web/tests/pdf.test.mjs`.

## PWA

`/manifest.webmanifest` — en móvil: añadir a pantalla de inicio.

## Git

`feat/*` → PR a `dev`.
