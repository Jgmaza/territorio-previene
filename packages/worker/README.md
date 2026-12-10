# worker (ingest)

Trae las fuentes de [`docs/APIS_CIENCIA_DATOS.md`](../../docs/APIS_CIENCIA_DATOS.md) que sí se actualizan y las deja en `data/raw/ingest/` para QVAC y para el rescore. Solo stdlib de Python, sin instalar nada.

**Owner:** @danelmott · Issue #51

```bash
python packages/worker/ingest.py all                 # lluvia + UNGRD
python packages/worker/ingest.py lluvia --horas 48   # ventana de lluvia en horas (default 24)
python packages/worker/ingest.py ungrd --out /tmp/x  # carpeta de salida distinta
python packages/worker/ingest.py all --cada 60       # bucle: lluvia cada 60 min, UNGRD 1× día
```

Cron equivalente (1× día basta, ver abajo): `0 9 * * * cd /ruta/repo && python3 packages/worker/ingest.py all`.

Opcional: `SODA_APP_TOKEN` en el entorno sube el límite de peticiones de datos.gov.co.
Si una fuente falla, el comando termina con exit code 1, avisa por stderr y **conserva el archivo anterior** (escritura atómica); la otra fuente se procesa igual.

## Worker completo: plan de mejoramiento con cola

`worker.py` envuelve este ingest y además genera, con una **cola** (SQLite), el plan de mejoramiento de cada inmueble: plan base determinista + narrativa de QVAC Fabric para críticos y altos. Detalle, reglas y tabla propuesta en [`docs/WORKER_COLA.md`](../../docs/WORKER_COLA.md).

```bash
python3 packages/worker/worker.py ciclo --sin-fetch --sin-llm   # plan base de los 910 inmuebles, sin red
python3 packages/worker/worker.py ciclo --bd                    # fetch + cola + plan + Supabase
```

## Salidas (`data/raw/ingest/`)

| Archivo | Contenido |
|---|---|
| `lluvia_ideam.json` | 3 estaciones IDEAM de Barranquilla: mm en 1 h / 3 h / 24 h, máximo de 1 h móvil y la serie de 10 min. Incluye `retraso_horas` y `tiempo_real` |
| `lluvia_zonas.json` | Cruce con las 14 zonas: estación más cercana, umbral de la zona (mm/h) y `estado` |
| `planes_inmueble.json` | Plan de mejoramiento por inmueble (`worker.py`): acciones, medida, puntaje esperado y narrativa |
| `ungrd_atlantico.json` | Emergencias UNGRD de Atlántico normalizadas (128 eventos) y agregados por evento, año y amenaza del reto |

No hay datos personales: lluvia por estación y eventos por municipio. Del UNGRD se descartan los campos de texto libre (`comentarios`).

## Persistir en Supabase (`--bd`, issue #64)

```bash
export SUPABASE_URL=https://<proyecto>.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=...        # secreto de servidor: no va al repo, al navegador ni a los logs
python packages/worker/ingest.py all --bd   # escribe los JSON y además carga la BD
```

Requiere que `db/schema.sql` esté aplicado y las zonas sembradas (#62, de @Jgmaza/@Drave18): `lluvia_zona.id_zona` es llave foránea a `zona`.
Cliente en `bd.py` (PostgREST por HTTPS, solo stdlib). Pruebas: `python3 packages/worker/tests/test_persistir.py` (servidor falso, no toca ninguna BD).

- Los JSON de `data/raw/ingest/` siguen siendo la fuente y el fallback: si la BD falla no se borran y el comando termina con exit 1; se reintenta con `--bd`.
- Cada corrida entra a `ingest_run` con `ok=false` y pasa a `ok=true` solo cuando sus filas hijas quedaron completas, así `v_lluvia_zona_actual` nunca lee una corrida a medias.
- `incidente_potencial`: cada corrida de lluvia da por superadas las alertas vigentes anteriores (`vigente=false`) y crea una por zona en `vigilancia` o `sobre_umbral` (el título dice cuántas horas de retraso trae el dato). Los eventos UNGRD solo generan incidente si son de los últimos 30 días; los históricos quedan en `ungrd_evento`.
- **Avisos push (#68):** con `PUSH_DESPACHO_URL` y `PUSH_DESPACHO_SECRETO` en el entorno, al terminar de guardar la lluvia el worker llama a `POST /api/push/despachar` de la web, que avisa a las suscripciones de las zonas en alerta (`avisos.py`, [`docs/PUSH.md`](../../docs/PUSH.md)). Sin esas variables no hace nada; si el despacho falla la lluvia ya quedó guardada y el comando termina con exit 1.
- La hora de IDEAM llega sin zona horaria; se guarda como hora de Colombia (`-05:00`), la misma con la que el worker calcula `retraso_horas`.

## Lo que hay que saber de las fuentes

- **IDEAM lluvia (`s54a-sgyg`) no es tiempo real.** Mide cada 10 min, pero el portal lo publica en lote diario y con ~1 día de retraso (frecuencia declarada: *Diaria*). El worker ancla la ventana a la última observación del dataset (no al reloj) y reporta `retraso_horas`; `tiempo_real` es `true` solo si el retraso es ≤ 3 h. Consultarlo cada 15–60 min no trae datos nuevos. Para la demo de alerta por lluvia se usa `lluvia_horaria_sep2026.csv` del sample.
- **UNGRD no se actualiza a diario.** Hay un dataset por periodo: `4fd8-ptcr` (el del doc) es solo 2019 y `2343-nuqp` (*Emergencias UNGRD V2*) es 2025 (cargado en nov-2026, frecuencia Anual). El worker lee los dos y normaliza sus columnas (`muertos`/`fallecidos`, `viv_destru`/`viviendas_destruidas`, …). Corriéndolo a diario, un dataset 2026 nuevo se detecta con solo agregarlo a `UNGRD_DATASETS`.
- **Capas GIS de Barranquilla (#6–#10):** no entran al worker (son capas lentas y Cloudflare puede bloquear el cron). Se cachean aparte.

## Cruce con umbrales y zonas (`lluvia_zonas.json`)

1. Cada zona de `zonas_amenaza.geojson` tiene un centroide (promedio de los vértices de su polígono) y un `umbral_lluvia_mm_h`.
2. Se asigna la estación IDEAM más cercana al centroide (distancia haversine, `distancia_km`).
3. `estado` compara el **máximo de 1 h móvil** de esa estación con el umbral:

| `estado` | Regla |
|---|---|
| `sobre_umbral` | mm/h ≥ umbral |
| `vigilancia` | mm/h ≥ 70 % del umbral |
| `normal` | por debajo |
| `sin_umbral` | zonas de incendio (ZF-01, ZF-02): no tienen umbral de lluvia |
| `sin_dato` | no hay estación |

**Es un stub:** las zonas del sample son sintéticas (no representan un mapa oficial) y el sample trae sus propias estaciones (`EST-01…04`, con `estaciones_zonas.csv`), así que la asignación por cercanía a estaciones reales es solo de demostración. El factor de lluvia **no entra todavía** al puntaje de `score.py`: el ranking sigue siendo `ponderado-v1`.

## Cómo lo consume QVAC

`/api/qvac` arma el `context` con score + plan (`data/derived/`) y puede sumar estos JSON como señal fresca: `lluvia_zonas.json` para la zona consultada y `ungrd_atlantico.json` (`agregados`) para el costo de oportunidad. Siempre con `retraso_horas` a la vista para no presentar un dato de ayer como actual.
