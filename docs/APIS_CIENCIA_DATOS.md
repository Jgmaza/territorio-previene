# APIs para ciencia de datos / worker

**Para:** @Drave18, @danelmott (y quien implemente ingest)  
**Fuente viva del inventario:** [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md)  
**Regla:** el worker solo debe consultar fuentes que **sí se refrescan** con periodicidad útil. Capas GIS “congeladas” se cachean una vez; no van en el loop vivo.

## Tabla maestra (links listos para pegar)

| # | Entidad / dataset | ¿Se actualiza? | Cadencia sugerida worker | Para qué en el modelo / producto | Portal | Endpoint API |
|---|-------------------|----------------|--------------------------|----------------------------------|--------|--------------|
| 1 | **IDEAM** precipitación horaria | **Sí** (~cada 10 min en estaciones auto) | **15–60 min** | Señal viva lluvia → alerta / factor amenaza inundación-deslizamiento | [datos.gov `s54a-sgyg`](https://www.datos.gov.co/d/s54a-sgyg) | `https://www.datos.gov.co/resource/s54a-sgyg.json` |
| 2 | **IDEAM** catálogo estaciones | Lento / referencia | 1× al día o manual | Join estación ↔ municipio / lat-lon | [datos.gov `hp9r-jxuu`](https://www.datos.gov.co/d/hp9r-jxuu) | `https://www.datos.gov.co/resource/hp9r-jxuu.json` |
| 3 | **IDEAM** temperatura | **Sí** (misma familia SODA) | 1–6 h (opcional) | Contexto clima / pitch | [datos.gov `sbwg-7ju4`](https://www.datos.gov.co/d/sbwg-7ju4) | `https://www.datos.gov.co/resource/sbwg-7ju4.json` |
| 4 | **IDEAM** humedad | **Sí** | 1–6 h (opcional) | Contexto clima | [datos.gov `uext-mhny`](https://www.datos.gov.co/d/uext-mhny) | `https://www.datos.gov.co/resource/uext-mhny.json` |
| 5 | **UNGRD / FNGRD** eventos + asistencia | **Sí** (consolidado, no streaming) | **1× día** | Familias/personas afectadas, costos asistencia → pitch costo oportunidad + KPIs | [datos.gov `4fd8-ptcr`](https://www.datos.gov.co/d/4fd8-ptcr) | JSON: `https://www.datos.gov.co/resource/4fd8-ptcr.json` · CSV: `https://www.datos.gov.co/api/views/4fd8-ptcr/rows.csv?accessType=DOWNLOAD` |
| 6 | **Alcaldía BQ** amenazas inundación | Capa oficial (poco frecuente) | Cache manual / semanal | Overlay polígonos + `niveldeamenaza`, profundidad | [MapServer layer 1](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/1) | `.../MapServer/1/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 7 | **Alcaldía BQ** remoción en masa | Idem | Cache manual / semanal | Overlay deslizamiento | [MapServer layer 2](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/2) | `.../MapServer/2/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 8 | **Alcaldía BQ** catastro abierto | Actualización institucional | Cache (no cron vivo) | Exposición predios reales | [FeatureServer](https://miciudad.barranquilla.gov.co/gis/rest/services/catastro/datosabiertos/FeatureServer) | Query por capa `/FeatureServer/{id}/query?...&f=geojson` |
| 9 | **POT BQ** amenaza inundación (urbano) | Lento | Cache | Overlay Planeación | [GeoOpenData layer 75](https://geopendata.barranquilla.gov.co/arcgis/rest/services/SDP_Plan_Ordenamiento_Territorial/POT_Componente_Urbano/MapServer/75) | `.../MapServer/75/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 10 | **INVEMAR** manglares Caribe | Imágenes / capa (no minutal) | Cache / semanal | Cobertura vegetal / costa (incendio-ecosistema) | [FeatureServer 0](https://gis.invemar.org.co/arcgis/rest/services/SIGMA/MANGLARES_COLOMBIA/FeatureServer/0) | `https://gis.invemar.org.co/arcgis/rest/services/SIGMA/MANGLARES_COLOMBIA/FeatureServer/0/query?where=Region%3D%27Caribe%27&outFields=*&f=geojson` |
| 11 | **IDEAM** precipitación (visor GIS) | Alternativa GIS | Solo si SODA falla | Backup espacial | [Clima_Precipitacion FS](https://visualizador.ideam.gov.co/gisserver/rest/services/Clima_Precipitacion/FeatureServer) | Query FeatureServer |
| — | Sample del reto | Fijo | N/A | Baseline score `ponderado-v1` | Local | `data/raw/sample_datos_reto_prevencion/` |

### Auth / ops

| Fuente | Auth | Nota ops |
|--------|------|----------|
| datos.gov.co (SODA) | Ninguna obligatoria; `X-App-Token` recomendable | Rate limit; filtrar con `$where` |
| Mi Ciudad / GeoOpenData BQ | Pública | **Cloudflare** puede bloquear bots/cron en cloud → cachear GeoJSON en `data/raw/ingest/` desde laptop |
| INVEMAR | Pública | Sonda OK (~2810 features Caribe) |

## Qué debe ir al worker vivo (prioridad)

| Prioridad | Dataset | Output sugerido |
|-----------|---------|-----------------|
| **P0** | IDEAM precipitación `#1` | `data/raw/ingest/lluvia_ideam.json` (+ agregados zona) |
| **P0** | UNGRD `#5` (diario) | `data/raw/ingest/ungrd_atlantico.json` + KPIs pitch |
| **P1 cache** | Amenazas BQ `#6–7` | `data/raw/ingest/amenazas_bq.geojson` (1 vez si CF bloquea) |
| **P1 cache** | INVEMAR `#10` | Opcional overlay |

## Snippets mínimos

**IDEAM lluvia Barranquilla (últimas observaciones):**

```bash
curl -sG "https://www.datos.gov.co/resource/s54a-sgyg.json" \
  --data-urlencode "\$where=upper(municipio) like '%BARRANQUILLA%'" \
  --data-urlencode "\$order=fechaobservacion DESC" \
  --data-urlencode "\$limit=20"
```

**UNGRD Atlántico:**

```bash
curl -sG "https://www.datos.gov.co/resource/4fd8-ptcr.json" \
  --data-urlencode "\$where=upper(departamento) like '%ATLANT%'" \
  --data-urlencode "\$limit=20"
```

## Fuera del worker (sin API usable ahora)

Bomberos/drones, Cruz Roja, C5-like local, ANLA, Restitución, DIMAR, Corpomag → canales QVAC / pitch, no ingest. Detalle en `DATOS_ONLINE_API.md` §4.
