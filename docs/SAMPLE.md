# Sample de datos — qué trae y cómo usarlo

> Datos **100 % sintéticos**. No son mapa oficial ni información real de personas.

Ruta en el repo: [`data/raw/sample_datos_reto_prevencion/`](../data/raw/sample_datos_reto_prevencion/)

## Relaciones

```text
zonas_amenaza.geojson (id_zona)
        │
        ├──< inmuebles.csv (id_inmueble) ──< hogares.csv
        ├──< eventos_historicos.csv
        └──< estaciones_lluvia.csv ──< lluvia_horaria_sep2026.csv
```

## Archivos

| Archivo | Filas / elementos | Contenido |
|---------|-------------------|-----------|
| `inmuebles.csv` | 915 (910 + 5 duplicados) | Ubicación, zona, amenaza, vulnerabilidad física, exposición |
| `hogares.csv` | 1.220 | Composición, SISBÉN sintético, tenencia, canal, `acepta_notificaciones` |
| `zonas_amenaza.geojson` | 35 features | 14 zonas (7 inundación, 5 deslizamiento, 2 incendio) alta/media + cauces |
| `eventos_historicos.csv` | 140 | Emergencias 2015–2026 por zona |
| `estaciones_lluvia.csv` | 4 | Estaciones y zonas cubiertas (bonus) |
| `lluvia_horaria_sep2026.csv` | 2.880 | mm/h septiembre 2026 (bonus alerta) |
| `costos_referencia.csv` | 8 | Costos ficticios mitigar/reubicar (bonus) |
| `diccionario_de_datos.csv` | — | Contrato de campos |

Coordenadas WGS84 (EPSG:4326). UTF-8. Separador coma.

## `nivel_amenaza` ≠ riesgo

`nivel_amenaza` describe el **sitio**. El **riesgo** lo calcula el equipo:

- **Amenaza:** nivel, distancia cauce/vegetación, pendiente, eventos de zona
- **Vulnerabilidad física:** material, estado estructural, ocupación, alcantarillado, muro, eventos previos
- **Vulnerabilidad social / exposición:** personas, menores 5, adultos mayores, discapacidad, SISBÉN, tenencia

Base sugerida del enunciado:

```text
Riesgo = Amenaza × (w1 · Vul_física + w2 · Vul_social) × Exposición
```

## Errores intencionales (L0 debe tratarlos)

| Error | Cantidad |
|-------|----------|
| Filas duplicadas en inmuebles | 5 |
| Latitud/longitud invertidas | 3 |
| Barrios en MAYÚSCULAS | 6 |
| Vacíos `estado_estructural` | 22 |
| Vacíos `material_predominante` | 15 |
| Construcciones `anio_construccion_aprox = 2026` | 41 (nuevas en amenaza; muchas sin visita) |

## Carga rápida

```python
import pandas as pd, geopandas as gpd
inm = pd.read_csv("data/raw/sample_datos_reto_prevencion/inmuebles.csv")
hog = pd.read_csv("data/raw/sample_datos_reto_prevencion/hogares.csv")
zonas = gpd.read_file("data/raw/sample_datos_reto_prevencion/zonas_amenaza.geojson")
```

## Artefactos esperados tras L0

| Salida | Path sugerido |
|--------|----------------|
| Inmuebles limpios | `data/clean/inmuebles.csv` |
| Hogares limpios | `data/clean/hogares.csv` |
| Zonas validadas | `data/clean/zonas_amenaza.geojson` |
| Scores | `data/derived/riesgo_inmuebles.csv` |
| Plan | `data/derived/plan_zonas.csv` |
| Doc pesos | `docs/MODELO_RIESGO.md` |
