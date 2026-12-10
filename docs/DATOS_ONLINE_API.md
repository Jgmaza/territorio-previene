# Limpieza: qué datos se pueden conseguir en línea (API / descarga)

**Owner:** @Jgmaza (+ research técnica @danelmott)  
**Fecha sonda:** 2026-12-09  
**Objetivo:** separar lo **usable en cron/MVP** de lo que es **pitch / convenio**.

> **Tabla lista para ciencia de datos (links + cadencia):** [`APIS_CIENCIA_DATOS.md`](APIS_CIENCIA_DATOS.md)

Leyenda de viabilidad:

| Tag | Significado |
|-----|-------------|
| **P0 API** | Probado o muy probable vía HTTP/JSON/GeoJSON para el hack |
| **P1 GIS** | ArcGIS REST existe; puede fallar por Cloudflare/VPN; útil overlay |
| **P2 descarga** | CSV/GDB/portal; no “tiempo real”, sí histórico / pitch |
| **P3 no API** | Operativo / PDF / convenio; no contar para cron MVP |

---

## Resumen ejecutivo (qué usar de verdad)

| Prioridad | Fuente | Para qué en el MVP | Cómo |
|-----------|--------|--------------------|------|
| **P0** | Sample del reto | Score, plan, costos, demo | Local `data/raw/` |
| **P0** | **IDEAM precipitación** (datos.gov.co) | Señal “casi tiempo real” lluvia → alerta / rescore amenaza inundación-deslizamiento | SODA API JSON |
| **P0** | **UNGRD / FNGRD eventos** (datos.gov.co `4fd8-ptcr`) | Familias/personas afectadas, tipo evento, plata/asistencia → pitch costo oportunidad | SODA / CSV |
| **P1** | **Amenazas BQ** (Mi Ciudad GIS) | Polígonos oficiales inundación / remoción | ArcGIS REST GeoJSON (`outSR=4326`) — *Cloudflare puede bloquear bots* |
| **P1** | **Catastro BQ** (FeatureServer) | Exposición real de predios | ArcGIS REST — mismo riesgo Cloudflare |
| **P1** | **INVEMAR manglares** | Cobertura vegetal / costa (contexto incendio-ecosistema) | ArcGIS REST (probado: Caribe ~2810 features) |
| **P2** | IGAC catastro nacional | Predios donde IGAC es gestor | FeatureServer / GDB — pesado para 2 días |
| **P3** | Bomberos drones, Cruz Roja, C5-like, ANLA, Restitución, DIMAR, Corpomag | Canales / protocolos / pitch | Sin API útil ahora |

**Regla:** el MVP **debe** funcionar solo con sample.

**Worker/cron en vivo (círculos «Entidad» del dibujo José):** solo fuentes que **necesitan actualizarse en tiempo casi real**. Hoy eso es **IDEAM lluvia**.  

UNGRD = batch/pitch (familias/costos), no streaming. GIS BQ / INVEMAR / POT / catastro = **capas estáticas** (cache/overlay), **no** entradas del worker vivo.

---

## 1. P0 — APIs listas (sondadas 2026-12-09)

### 1.1 IDEAM — precipitación

| | |
|--|--|
| Portal | https://www.datos.gov.co/d/s54a-sgyg |
| API | `https://www.datos.gov.co/resource/s54a-sgyg.json` |
| Auth | Ninguna obligatoria (app_token Socrata recomendable por rate limit) |
| Frecuencia útil cron | 1× día: mide cada 10 min pero el portal publica en lote diario con ~1 día de retraso |
| Campos | `fechaobservacion`, `valorobservado` (mm), `nombreestacion`, `municipio`, `latitud`, `longitud`, `codigoestacion` |

**Ejemplo (probado — Barranquilla, datos al 2026-12-08):**

```bash
curl "https://www.datos.gov.co/resource/s54a-sgyg.json?\$where=upper(municipio)%20like%20%27%25BARRANQUILLA%25%27&\$limit=5&\$order=fechaobservacion%20DESC"
```

Estaciones vistas: `UNIREFORMADA - AUT`, `UNIAUTONOMA - AUT`, etc.

**Uso MVP:** comparar mm recientes vs `umbral_lluvia_mm_h` del sample / zona → flag alerta → QVAC “qué prevenir”.

Catálogo estaciones: `https://www.datos.gov.co/resource/hp9r-jxuu.json`

Otros IDEAM en datos.gov (misma familia SODA): temperatura `sbwg-7ju4`, humedad `uext-mhny`.

### 1.2 UNGRD / reportes de desastres (familias + costos asistencia)

| | |
|--|--|
| Dataset | `4fd8-ptcr` en datos.gov.co |
| API | `https://www.datos.gov.co/resource/4fd8-ptcr.json` |
| CSV | `https://www.datos.gov.co/api/views/4fd8-ptcr/rows.csv?accessType=DOWNLOAD` |
| Campos oro | `evento`, `departamento`, `municipio`, `personas`, `familias`, `viviendas_*`, `hectareas`, valores de asistencia / `valor_total_*` |

**Ejemplo Atlántico (probado):**

```bash
curl "https://www.datos.gov.co/resource/4fd8-ptcr.json?\$where=upper(departamento)%20like%20%27%25ATLANT%25%27&\$limit=5"
```

Incluye p. ej. `INCENDIO DE COBERTURA VEGETAL`, inundaciones, etc.

**Uso MVP/pitch:** “X familias afectadas históricamente → costo de no prevenir”; alimentar narrativa de oportunidad. **No** es streaming en vivo; es histórico/consolidado y `4fd8-ptcr` solo cubre 2019. El de 2025 es `2343-nuqp` (Emergencias UNGRD V2). Cron diario basta.

> Nota: el dataset `a4bc-a9tq` (otro reporte UNGRD) tiene esquema distinto / vacío en sonda; preferir `4fd8-ptcr` hasta validar el otro.

---

## 2. P1 — GIS / ArcGIS (existen; cuidado ops)

### 2.1 Alcaldía Barranquilla — amenazas (POT / gestión riesgo)

Base documentada:

```text
https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer
  /1  Amenaza por inundación   → profundidad, niveldeamenaza, clase_suelo
  /2  Amenaza por remoción en masa
```

Query tipo:

```text
.../MapServer/1/query?where=1=1&outFields=*&outSR=4326&f=geojson
```

**Sonda desde este entorno:** Cloudflare **bloqueó** el request automatizado. Probar desde laptop del equipo / browser. Si falla el cron en cloud, cachear GeoJSON en `data/raw/ingest/` generado manualmente una vez.

Catastro abierto BQ (mismo riesgo CF):

```text
https://miciudad.barranquilla.gov.co/gis/rest/services/catastro/datosabiertos/FeatureServer
```

POT GeoOpenData (amenaza inundación capa 75) — mismo ecosistema ArcGIS BQ.

### 2.2 INVEMAR — manglares / cobertura costera

| | |
|--|--|
| API | `https://gis.invemar.org.co/arcgis/rest/services/SIGMA/MANGLARES_COLOMBIA/FeatureServer/0/query` |
| Sonda | `Region='Caribe'` → **count 2810** (OK) |
| Campos | `COBERTURA`, `AREA_HA`, `DeNombre`, `Region`, `FECHA_IMAG` |

**Uso:** contexto de cobertura vegetal / ecosistema cerca de zonas de incendio o costa; no reemplaza el sample de viviendas.

---

## 3. P2 — Descargas / pesados (pitch o post-hack)

| Fuente | Acceso | Notas |
|--------|--------|-------|
| **IGAC** catastro público | FeatureServer / GDB en igac.gov.co datos abiertos | Cubre municipios donde IGAC es gestor; BQ puede ser gestor distrital → preferir catastro BQ |
| IDEAM DHIME | Portal con login / procesos | Más oficial que datos.gov crudos; más fricción |
| Harvard Dataverse lluvia BQ 2000–2022 | Descarga académica | Histórico semanal; no cron |

---

## 4. P3 — Mencionados por gestores, sin API usable ahora

| Entidad | Qué aporta en narrativa | Qué hacer en MVP |
|---------|-------------------------|------------------|
| Bomberos (+ drones) | Incendio cobertura vegetal, respuesta | Canal en QVAC familias/campo; no dato |
| “C5” (ref. Bogotá) | Centro comando | Buscar nombre local BQ en mentoría; integración futura |
| Cruz Roja | Albergues / ayuda | Canal recomendado |
| CRA | Ambiental Atlántico | Capas/PDF; pitch |
| Restitución de tierras | Predial sensible | Fuera de alcance |
| ANLA | Licencias | Pitch ambiental |
| Corpomag / DIMAR | Cuenca / mar | Solo si aparece capa abierta clara |
| Entidades que “pagan” post-desastre | Deficit | Usar columnas de asistencia UNGRD `4fd8-ptcr` como proxy de plata gastada |

---

## 5. Diseño de cron recomendado (técnico)

```text
cada 30–60 min:
  1) GET IDEAM s54a-sgyg (Barranquilla, últimas N horas)
  2) Agregar mm por estación / zona (join espacial o estaciones_lluvia sample)
  3) Comparar vs umbral → data/derived/alertas_lluvia.csv
  4) Opcional: disparar rescore amenaza temporal
  5) QVAC lee alertas + plan_zonas

cada 24 h:
  1) Pull UNGRD 4fd8-ptcr filtrado Atlántico/Barranquilla
  2) Actualizar KPIs pitch: familias afectadas, tipos de evento
```

Preferir **GitHub Actions cron** o script + `cron` local. No hace falta worker 24/7.

---

## 6. Matriz amenaza del reto × fuente online

| Amenaza del enunciado | Señal online viable | Fallback sample |
|-----------------------|---------------------|-----------------|
| Inundación desbordamiento | IDEAM lluvia + polígonos amenaza BQ | `lluvia_horaria` + zonas ZI-* |
| Deslizamiento | IDEAM lluvia acumulada + remoción BQ | pendiente + eventos_historicos |
| Incendio cobertura vegetal | UNGRD eventos “INCENDIO…”; INVEMAR cobertura | zonas ZF-* + costos |

---

## 7. Checklist equipo (sprint actual)

Issues: probar score · worker APIs vivas · funcionalidades por rol · UI con diseño Turriago.

- [ ] @danelmott: worker IDEAM + UNGRD según [`APIS_CIENCIA_DATOS.md`](APIS_CIENCIA_DATOS.md)
- [ ] @Drave18 (+ QA): probar `ponderado-v1` / `validar_score.py` y documentar hallazgos
- [ ] @Jgmaza / laptop: GeoJSON amenazas BQ (bypass CF) → cache si hace falta
- [ ] @Drave18: hook rescore “lluvia sobre umbral” cuando el worker escriba ingest
- [ ] @turriago + @Jgmaza: bajar `.pen` a pantallas PWA por rol

## 8. Citas / no inventar

Todo dato externo debe citarse en `INTEGRACION.md` con URL y fecha de consulta. Los datos IDEAM en datos.gov son **crudos no validados jurídicamente** (disclaimer IDEAM): OK para hack/demo; no como prueba legal.
