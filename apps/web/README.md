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

- Fabric (`lib/qvacClient.ts`): primario `QVAC_API_URL` (evento) → **reintento ~800 ms** en red/timeout/429/5xx → si hay `QVAC_API_URL_FALLBACK`, **túnel de la Mac de José** (`source: qvac-fabric-fallback`). Token opcional en localhost / `*.trycloudflare.com`.
- Si primario y fallback fallan → respaldo local (plantillas) con `source` / `degraded` (la demo no se cae).
- `QVAC_MODE=off` fuerza el respaldo. **Cómo usar el túnel si no estaba:** [`ops/qvac-fabric/TUNNEL.md`](../../ops/qvac-fabric/TUNNEL.md) · topología [`docs/QVAC_TOPOLOGY.md`](../../docs/QVAC_TOPOLOGY.md).

Pruebas del contexto, la privacidad y el cliente: `node --test apps/web/tests/qvac.test.mjs` (Node ≥ 22).

### Supabase y tools (capa 2)

**De dónde salen los datos.** `lib/qvacData.ts` lee primero de Supabase (`lib/db.ts` + `lib/qvacDb.ts`: `v_mapa_plan_actual`, `v_mapa_inmuebles_actual`, `model_run`, última lluvia/UNGRD OK, `v_incidentes_zona_vigentes`) y, si no hay `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` o la BD no responde, usa los archivos del repo. La respuesta de `/api/qvac` trae `fuentes.origen` (`bd` | `archivos`). Las tablas las crea `db/schema.sql` (#62); este cliente solo se conecta. `lib/db.ts` es solo de servidor: la service role se salta RLS y no puede ir al navegador.

**Tools.** Fabric acepta tool calling estilo OpenAI. `lib/qvacTools.ts` ofrece tres, siempre de lectura y ejecutadas en el servidor: `get_zona`, `get_inmueble`, `list_incidentes_zona`.

| Regla | Detalle |
|---|---|
| Por rol | `familias` no recibe `get_inmueble`; `get_zona` reutiliza el mismo filtrado del contexto inyectado |
| Alcance | `familias` y `campo` solo pueden consultar la zona (o el inmueble) de la petición; `prevencion` ve cualquier zona |
| Entrada | ids validados por regex (`ZI-01`, `INM-00045`); no hay tool de SQL ni de escritura |
| Bucle | hasta 3 rondas de tools y luego respuesta final; presupuesto total 2× `QVAC_TIMEOUT_MS`; no se reenvía `reasoning_content` |
| Degradación | si el servidor rechaza `tools` (HTTP 400) se repite sin ellas; si Fabric falla, respaldo local. `QVAC_TOOLS=off` las desactiva |

Pruebas: `node --test apps/web/tests/qvacTools.test.mjs apps/web/tests/qvac.test.mjs`.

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

## Acceso institucional (código, stopgap hasta #68)

Monitoreo y campo piden un **código institucional** al entrar. Se valida en el servidor (`/api/acceso`, `lib/acceso.ts`), que emite una cookie `httpOnly` firmada (HMAC, 12 h). `/api/qvac` y `/api/pdf` ya no confían en el `actor` del body: lo comparan con la sesión (`lib/autorizar.ts`).

| Actor pedido | Quién puede |
|---|---|
| `familias` | cualquiera (sin código) |
| `campo` | sesión de campo o de monitoreo |
| `prevencion` | solo sesión de monitoreo |

Variables (`.env.example`): `ACCESO_CODIGO_MONITOREO`, `ACCESO_CODIGO_CAMPO`, `SESION_SECRETO` (≥ 16 caracteres, aleatorio). Sin ningún código: en desarrollo queda **abierto** (`/api/acceso` devuelve `abierto: true` y la UI no pide nada); con `NODE_ENV=production` se niega todo salvo familias. Un rol sin código no se puede desbloquear. Hay límite de 5 intentos fallidos por IP en 5 min (y 30 en total, porque `x-forwarded-for` es falsificable).

Límites conocidos: es un código compartido, no identifica personas ni deja auditoría por usuario (eso es #68: cédula + sesión + RLS), y el límite de intentos vive en memoria de un solo proceso. Pruebas: `node --test apps/web/tests/acceso.test.mjs`.

## Plan de mejoramiento por inmueble (worker)

El worker (`packages/worker/worker.py`, ver `docs/WORKER_COLA.md`) genera `data/raw/ingest/planes_inmueble.json`: por inmueble, medida, puntaje esperado, por qué y acciones (base determinista) y una narrativa que QVAC redacta solo si pasa la validación de cifras. La app lo lee de ahí o de la tabla `plan_inmueble` si existe.

- `GET /api/plan?id_inmueble=` (sesión de campo o monitoreo; campo sin costos) y tarjeta «Plan de mejoramiento» en el panel del inmueble.
- QVAC campo recibe el plan base en su contexto (sin costos y **sin** la narrativa de otro LLM) y la tool `get_plan_inmueble` (mismo alcance que `get_inmueble`).
- El PDF de la ficha de inmueble (reporte de riesgo) es una plantilla con los datos del modelo; su sección de plan lleva la explicación redactada por QVAC sobre el plan base (si el worker la validó; si no, un resumen automático) y la tabla de acciones. Costos de referencia solo para monitoreo.

Pruebas: `node --test apps/web/tests/plan.test.mjs`.

## PWA

`/manifest.webmanifest` — en móvil: añadir a pantalla de inicio.

## Git

`feat/*` → PR a `dev`.
