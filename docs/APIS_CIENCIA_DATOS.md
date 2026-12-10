# APIs para ciencia de datos / worker

**Para:** @Drave18, @danelmott (y quien implemente ingest)  
**Fuente viva del inventario:** [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md)  
**Regla:** el worker solo debe consultar fuentes que **sí se refrescan** con periodicidad útil. Capas GIS “congeladas” se cachean una vez; no van en el loop vivo.

Amenazas del reto Territorio Previene (producto **Ceiba**): **inundación**, **deslizamiento / remoción en masa**, **incendio de cobertura vegetal**.  
Columna **Riesgo que previene / colabora** = a cuál de esas (u otras) aporta cada API.

## Tabla maestra (links + riesgo)

| # | Entidad / dataset | Riesgo que previene / colabora | Rol en prevención | ¿Se actualiza? | Cadencia worker | Portal | Endpoint API |
|---|-------------------|--------------------------------|-------------------|----------------|-----------------|--------|--------------|
| 1 | **IDEAM** precipitación horaria | **Inundación** · **Deslizamiento** | Lluvia vs umbral de la zona → alerta y factor de amenaza temporal. Mide cada 10 min, pero el portal **publica en lote diario con ~1 día de retraso** (frecuencia declarada: Diaria): sirve para el último día publicado, no para alerta en tiempo real | **Sí, diario** (con retraso) | **1× día** (consultar más seguido no trae datos nuevos) | [s54a-sgyg](https://www.datos.gov.co/d/s54a-sgyg) | `https://www.datos.gov.co/resource/s54a-sgyg.json` |
| 2 | **IDEAM** catálogo estaciones | **Inundación** · **Deslizamiento** (soporte) | Ubica estaciones para unir lluvia al territorio / zonas del plan | Lento / referencia | 1× día o manual | [hp9r-jxuu](https://www.datos.gov.co/d/hp9r-jxuu) | `https://www.datos.gov.co/resource/hp9r-jxuu.json` |
| 3 | **IDEAM** temperatura | **Incendio cobertura vegetal** (contexto) · clima general | Sequía / calor como contexto de temporada de incendio (no dispara el score solo) | **Sí** | 1–6 h (opcional) | [sbwg-7ju4](https://www.datos.gov.co/d/sbwg-7ju4) | `https://www.datos.gov.co/resource/sbwg-7ju4.json` |
| 4 | **IDEAM** humedad | **Incendio cobertura vegetal** (contexto) · **Deslizamiento** (débil) | Aire seco → incendio; humedad alta + lluvia → saturación (apoyo narrativo) | **Sí** | 1–6 h (opcional) | [uext-mhny](https://www.datos.gov.co/d/uext-mhny) | `https://www.datos.gov.co/resource/uext-mhny.json` |
| 5 | **UNGRD / FNGRD** eventos + asistencia | **Inundación** · **Deslizamiento** · **Incendio** · otros eventos | Histórico de impacto (familias, viviendas) → priorizar prevención por **costo de oportunidad** y tipos de evento que ya golpearon Atlántico/BQ. **Un dataset por año**: `4fd8-ptcr` es solo 2019 (cargado jul-2020) y **`2343-nuqp` (Emergencias UNGRD V2) es 2025** (cargado nov-2026, frecuencia Anual). El worker lee los dos | **No** (anual / por periodo) | **1× día** (barato; detecta carga nueva) | [2343-nuqp](https://www.datos.gov.co/d/2343-nuqp) · [4fd8-ptcr](https://www.datos.gov.co/d/4fd8-ptcr) | JSON `https://www.datos.gov.co/resource/2343-nuqp.json` · `https://www.datos.gov.co/resource/4fd8-ptcr.json` |
| 6 | **Alcaldía BQ** amenazas inundación | **Inundación** | Polígonos oficiales de amenaza (dónde prevenir desbordamiento / encharcamiento) + nivel/profundidad | Capa lenta | Cache / semanal | [MapServer/1](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/1) | `.../1/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 7 | **Alcaldía BQ** remoción en masa | **Deslizamiento** | Polígonos oficiales de remoción → priorizar visitas / mitigar / reubicar en ladera | Capa lenta | Cache / semanal | [MapServer/2](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/2) | `.../2/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 8 | **Alcaldía BQ** catastro abierto | **Inundación** · **Deslizamiento** · **Incendio** (exposición) | Predios reales expuestos: sin exposición no hay “a quién” proteger | Institucional | Cache (no vivo) | [FeatureServer](https://miciudad.barranquilla.gov.co/gis/rest/services/catastro/datosabiertos/FeatureServer) | `/FeatureServer/{id}/query?...&f=geojson` |
| 9 | **POT BQ** amenaza inundación (urbano) | **Inundación** | Ordenamiento / amenaza en componente urbano → alinear plan de zona con Planeación | Lento | Cache | [layer 75](https://geopendata.barranquilla.gov.co/arcgis/rest/services/SDP_Plan_Ordenamiento_Territorial/POT_Componente_Urbano/MapServer/75) | `.../75/query?where=1=1&outFields=*&outSR=4326&f=geojson` |
| 10 | **INVEMAR** manglares Caribe | **Incendio cobertura vegetal** · costa / ecosistema | Cobertura vegetal y manglar: dónde hay combustible / ecosistema a proteger (contexto incendio y costa) | No minutal | Cache / semanal | [FS/0](https://gis.invemar.org.co/arcgis/rest/services/SIGMA/MANGLARES_COLOMBIA/FeatureServer/0) | `.../0/query?where=Region%3D%27Caribe%27&outFields=*&f=geojson` |
| 11 | **IDEAM** precipitación (visor GIS) | **Inundación** · **Deslizamiento** | Backup espacial si falla SODA datos.gov | Alternativa GIS | Solo fallback | [Clima_Precipitacion](https://visualizador.ideam.gov.co/gisserver/rest/services/Clima_Precipitacion/FeatureServer) | Query FeatureServer |
| — | Sample del reto | **Las tres** (baseline) | Score `ponderado-v1` + plan sin depender de red | Fijo | N/A | Local | `data/raw/sample_datos_reto_prevencion/` |

## Matriz rápida: amenaza → APIs

| Amenaza del reto | Previene / colabora con (API #) | Señal típica |
|------------------|----------------------------------|--------------|
| **Inundación** | `#1` `#2` `#5` `#6` `#8` `#9` `#11` (+ sample) | Lluvia viva + polígono amenaza + exposición predios + histórico UNGRD |
| **Deslizamiento** | `#1` `#2` `#4` `#5` `#7` `#8` `#11` (+ sample) | Lluvia acumulada + remoción BQ + predios en ladera + eventos previos |
| **Incendio cobertura vegetal** | `#3` `#4` `#5` `#8` `#10` (+ sample) | Temperatura/humedad contexto + UNGRD “incendio…” + cobertura INVEMAR + predios expuestos |

## Cómo se usa en el producto

| Capa | Quién | Qué hace con el riesgo |
|------|-------|------------------------|
| Risk engine `ponderado-v1` | @Drave18 | Rankea inmuebles/zonas (amenaza × vul × exposición); las APIs vivas **ajustan** amenaza temporal o KPIs, no inventan el ranking |
| Worker | @danelmott | Trae lluvia/eventos frescos → ingest → QVAC + opcional rescore umbral |
| QVAC | Fabric | Interpreta score + ingest: qué **prevenir** / actuar / canales |

### Auth / ops

| Fuente | Auth | Nota ops |
|--------|------|----------|
| datos.gov.co (SODA) | Ninguna obligatoria; `X-App-Token` recomendable | Rate limit; filtrar con `$where` |
| Mi Ciudad / GeoOpenData BQ | Pública | **Cloudflare** puede bloquear bots/cron → cachear GeoJSON en `data/raw/ingest/` desde laptop |
| INVEMAR | Pública | Sonda OK (~2810 features Caribe) |

## Qué debe ir al worker vivo (prioridad)

| Prioridad | Dataset | Riesgo principal | Output sugerido |
|-----------|---------|------------------|-----------------|
| **P0** | IDEAM precipitación `#1` | Inundación + deslizamiento | `data/raw/ingest/lluvia_ideam.json` (+ agregados zona) |
| **P0** | UNGRD `#5` (1× día; el dato cambia ~1× año) | Las tres (histórico impacto) | `data/raw/ingest/ungrd_atlantico.json` + KPIs pitch |
| **P1 cache** | Amenazas BQ `#6–7` | Inundación / deslizamiento | `data/raw/ingest/amenazas_bq.geojson` |
| **P1 cache** | INVEMAR `#10` | Incendio / ecosistema | Overlay opcional |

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

| Entidad | Riesgo / rol | En MVP |
|---------|--------------|--------|
| Bomberos (+ drones) | **Incendio** — respuesta y canal | QVAC campo/familias |
| Cruz Roja | Asistencia post-evento (todas) | Canal recomendado |
| C5-like local | Monitoreo / comando | Pitch integración |
| ANLA / Corpomag / DIMAR | Ambiental / costa | Pitch; sin ingest |

Detalle en `DATOS_ONLINE_API.md` §4.
