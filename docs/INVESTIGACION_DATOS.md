> Inventario limpio de APIs (P0/P1/P2/P3): ver [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md).

# Investigación — datos más allá del sample

Owner: **@danelmott** (actualizar con hallazgos).  
Regla: todo dato externo se **cita** aquí y en el entregable de integración. No usar datos personales ni teléfonos reales.

## 1. Por qué el sample no basta para “producción”

El sample es sintético y suficiente para ganar el reto técnico. Para el **plan integral** y el pitch ante entidad pública necesitamos demostrar el puente a:

- Mapas oficiales de amenaza (POT / gestión del riesgo)
- Catastro (exposición real de predios)
- Lluvia observada (IDEAM)
- Sistemas sociales (SISBÉN) solo vía canales institucionales / agregados

## 2. Fuentes priorizadas (Barranquilla)

### 2.1 Amenazas oficiales — Mi Ciudad / Alcaldía

Servicio REST (soporta GeoJSON):

- Catálogo capas: [riesgos/amenazas MapServer](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/layers)
- Inundación (ID 1): [layer](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/1) — `niveldeamenaza`, `profundidad`, `clase_suelo`
- Remoción en masa (ID 2): [layer](https://miciudad.barranquilla.gov.co/gis/rest/services/riesgos/amenazas/MapServer/2) — niveles Baja→Muy Alta

**Query ejemplo (revisar paginación `maxRecordCount=2000`):**

```text
.../MapServer/1/query?where=1%3D1&outFields=*&f=geojson
```

**Nota CRS:** el servicio reporta spatial reference **9377** (origen nacional). Para el mapa web hay que **reproyectar a EPSG:4326** (o consumir ya transformado). Tarea data: script `scripts/fetch_bq_amenazas.py` (pendiente).

### 2.2 POT — GeoOpenData Barranquilla

- Amenaza inundación en componente urbano POT: [layer 75](https://geopendata.barranquilla.gov.co/arcgis/rest/services/SDP_Plan_Ordenamiento_Territorial/POT_Componente_Urbano/MapServer/75)

Útil para alinear el plan de prevención con el instrumento de ordenamiento.

### 2.3 Catastro abierto

- FeatureServer: [catastro/datosabiertos](https://miciudad.barranquilla.gov.co/gis/rest/services/catastro/datosabiertos/FeatureServer)
- Capas relevantes: Terreno, Construcción, Unidad de Construcción, Manzana, Predio (tablas)
- Export formats anunciados: geojson, shapefile, csv, filegdb, sqlite

Uso en L5: estimar exposición real (n° construcciones en polígono de amenaza alta).

### 2.4 Lluvia / clima — IDEAM

- Portal DHIME: [ideam.gov.co/dhime](https://www.ideam.gov.co/dhime)
- Datos abiertos precipitación (datos.gov.co / IDEAM)
- FeatureServer precipitación: [Clima_Precipitacion](https://visualizador.ideam.gov.co/gisserver/rest/services/Clima_Precipitacion/FeatureServer)
- Dataset académico Barranquilla 2000–2022 (semanal): [Harvard Dataverse](https://doi.org/10.7910/DVN/R6EX3W)

Uso: sustituir o validar umbrales del bonus de alerta temprana.

## 3. Fuentes nacionales / sectoriales (mención integración)

| Sistema | Para qué | Cómo conectar (alto nivel) |
|---------|----------|----------------------------|
| SISBÉN (DNP) | Vulnerabilidad social | Solo agregados o cruce institucional; no microdatos en demo pública |
| UNGRD / SIRE | Eventos y atención | Historial de emergencias; alinear taxonomía con `eventos_historicos` |
| IGAC catastro multipropósito | Predios | Estándares LADM-COL / GeoJSON |
| Datos.gov.co | Datasets abiertos | Citar URL + fecha de descarga |
| Defensa Civil / Bomberos | Operación | Canales de alerta (bonus notificaciones) |

## 4. Privacidad (Ley 1581 de 2012)

- Vista pública: solo agregados por zona/barrio
- Roles: al menos `funcionario` y `consulta_publica`
- Mensajes dirigidos: solo si `acepta_notificaciones` (sample) / habeas data real en producción
- Minimización: QVAC recibe contexto **resumido**, no bases completas de hogares

## 5. Checklist de investigación (Danel)

- [ ] Descargar muestra GeoJSON inundación + remoción; documentar CRS y campos
- [ ] Probar query catastro (límite 2000 features); anotar estrategia de tiles/bbox
- [ ] Listar 2–3 estaciones IDEAM cercanas a Barranquilla y disponibilidad horaria
- [ ] Redactar párrafo “cómo crecería a satélite/drones” (fuera de alcance construir)
- [ ] Actualizar [`PLAN_INTEGRAL.md`](PLAN_INTEGRAL.md) con URLs y fechas de consulta

## 6. Qué NO hacer en los 2 días del hack

- No depender de APIs oficiales para que el MVP arranque (pueden caer o paginar mal)
- No mezclar predios reales con hogares sintéticos como si fueran la misma verdad
- No publicar microdatos SISBÉN ni teléfonos reales
