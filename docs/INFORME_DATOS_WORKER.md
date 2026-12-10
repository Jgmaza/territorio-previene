# Informe: datos que consulta el worker (cierre #29)

**Fecha:** 2026-12-10  
**Owner issue:** @Jgmaza  
**Código:** `packages/worker/ingest.py` + `packages/worker/worker.py`  
**Catálogo de APIs:** [`APIS_CIENCIA_DATOS.md`](./APIS_CIENCIA_DATOS.md)  
**Validación gestores (hipótesis):** [`VALIDACION_GESTORES.md`](./VALIDACION_GESTORES.md)

## Resumen

El worker vivo **solo consulta dos familias de fuentes abiertas** en [datos.gov.co](https://www.datos.gov.co) (SODA). No llama POT, IGAC, INVEMAR, bomberos ni capas GIS de Barranquilla en el loop: esas quedan fuera del cron (cache / pitch / L5).

| Prioridad | Fuente | Dataset | Cadencia útil | Salida |
|-----------|--------|---------|---------------|--------|
| **P0** | IDEAM precipitación | `s54a-sgyg` | 1× día (portal con ~1 d de retraso) | `data/raw/ingest/lluvia_ideam.json` → `lluvia_zonas.json` |
| **P0** | UNGRD emergencias | `2343-nuqp` (2025) + `4fd8-ptcr` (2019) | 1× día (dato cambia ~anual) | `data/raw/ingest/ungrd_atlantico.json` |

Opcional ops: `SODA_APP_TOKEN` (`X-App-Token`) para subir el rate limit. Escritura atómica: si una fuente falla, se conserva el JSON anterior.

## 1. IDEAM lluvia (`s54a-sgyg`)

**Qué pide:** observaciones de precipitación con `$where=upper(municipio) like '%BARRANQUILLA%'`, ventana anclada a la **última observación publicada** (no al reloj del servidor).

**Qué produce:**

- `lluvia_ideam.json` — 3 estaciones en Barranquilla (p. ej. Escuela Naval, Unireformada, Uniautónoma): mm 1 h / 3 h / 24 h, máximo de 1 h móvil, serie de 10 min, `retraso_horas`, `tiempo_real`.
- `lluvia_zonas.json` — cruce stub con las 14 zonas del sample: estación más cercana al centroide, umbral `umbral_lluvia_mm_h`, `estado` ∈ `sobre_umbral` | `vigilancia` | `normal` | `sin_umbral` | `sin_dato`.

**Límite honesto:** el portal declara frecuencia **Diaria**; medir cada 10 min ≠ tiempo real. `tiempo_real=true` solo si el retraso ≤ 3 h. Consultar cada 15–60 min **no trae datos nuevos**.

**Estado observado en el repo (corrida local):** `retraso_horas ≈ 23`, `tiempo_real=false`; zonas en `normal` / `sin_umbral` (ZF incendio sin umbral de lluvia).

## 2. UNGRD Atlántico (`2343-nuqp` + `4fd8-ptcr`)

**Qué pide:** emergencias del departamento Atlántico en ambos datasets (columnas normalizadas: fallecidos/muertos, viviendas, etc.). Descarta texto libre (`comentarios`) → sin PII.

**Qué produce:** `ungrd_atlantico.json` con eventos normalizados + agregados (`total`, por evento, por amenaza del reto, por año, Barranquilla).

**Límite honesto:** ningún dataset UNGRD en datos.gov se refresca a diario; sirve como **histórico de impacto / costo de oportunidad**, no como señal en vivo. Incidentes en BD solo si el evento es de los últimos 30 días (`persistir.py` + `--bd`).

**Agregados actuales (ingest del repo):** 128 eventos · 7.497 personas · 2.343 viviendas averiadas — alimentan KPIs de la landing / pitch.

## 3. Qué más hace el worker (sin APIs externas de riesgo)

`worker.py ciclo` además:

1. **Encola** planes por inmueble (score `ponderado-v1` + CSV limpios).
2. Prioriza críticos/altos y sube prioridad si la zona está en `vigilancia` / `sobre_umbral`.
3. Genera `planes_inmueble.json` (plan determinista + narrativa QVAC Fabric para críticos/altos).
4. Con `--bd`, persiste lluvia / UNGRD / incidentes en Supabase.

Eso **no** es “consulta a gestores”; es el loop producto sobre datos ya limpios + las dos APIs de arriba.

## 4. Lista priorizada: dato → por qué importa → actor

| Dato | Por qué importa (gestión del riesgo) | Quién lo usa en la PWA |
|------|--------------------------------------|-------------------------|
| Lluvia mm/h vs umbral por zona | “¿Hay que vigilar o alertar hoy?” (con aviso de retraso) | **Monitoreo** (tabla/señales/badge) · **Campo** (prioridad de cola) · QVAC `prevencion`/`campo` |
| `retraso_horas` / `tiempo_real` | No vender dato de ayer como ahora | Todas las superficies + docs pitch |
| Histórico UNGRD (personas, viviendas, tipo amenaza) | “¿Sale mejor prevenir?” — costo de oportunidad | **Landing** / pitch · QVAC `familias` / `prevencion` (agregados) |
| Score + plan + costos (`ponderado-v1`, sample) | Ranking explicable y medida por zona | **Monitoreo** · **Campo** · **Familias** (nivel zona, sin costos en vista ciudadana) |
| Canales oficiales (Cruz Roja, bomberos, etc.) | Actuar / evacuación / asistencia | **Familias** (QVAC canales) — **no** vienen del worker API |

## 5. Fuera del worker (consciente)

No entran al cron vivo (ver `APIS_CIENCIA_DATOS.md`):

- Capas GIS Barranquilla / GeoOpenData (Cloudflare / lentas) → cache manual si hace falta.
- IDEAM temperatura / humedad → P1 opcional (contexto incendio); **no implementado**.
- Bomberos, Cruz Roja, C5, POT, IGAC → pitch, canales QVAC o L5; sin API usable en el MVP.

## 6. Conclusión para el equipo

1. Los datos que **sí importan y ya corren** en el loop son: **lluvia IDEAM (con retraso declarado)** + **histórico UNGRD** + **score/plan local**.
2. Eso alinea con lo que los gestores quieren oír ([`VALIDACION_GESTORES.md`](./VALIDACION_GESTORES.md)): prevenir vs no actuar, impacto social, señal de lluvia con honestidad temporal.
3. Mentoría formal con entidad sigue siendo deseable post-demo; **no bloquea** el MVP: el worker ya fija el contrato de fuentes P0.

## Comandos de verificación

```bash
python3 packages/worker/ingest.py all
# salidas: data/raw/ingest/lluvia_ideam.json · lluvia_zonas.json · ungrd_atlantico.json

python3 packages/worker/worker.py ciclo --sin-fetch --sin-llm   # planes sin red
python3 packages/worker/worker.py ciclo --bd                   # fetch + cola + Supabase
```
