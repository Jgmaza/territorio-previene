# Reporte de limpieza — sample del reto

> Generado por `packages/risk-engine/clean_sample.py`. No editar a mano.

## Errores intencionales tratados (docs/SAMPLE.md)

| Error | Esperado | Encontrado | Tratamiento |
|---|---|---|---|
| Filas duplicadas en inmuebles | 5 | 5 | Eliminadas (duplicados exactos) |
| Latitud/longitud invertidas | 3 | 3 | Intercambiadas; flag `coord_corregida` (INM-00067, INM-00142, INM-00259) |
| Barrios en MAYÚSCULAS | 6 | 6 | Grafía canónica: ALTO BONITO -> Alto Bonito; LA ESPERANZA -> La Esperanza; LOMA VERDE -> Loma Verde; VILLA DEL SOL -> Villa del Sol; VILLA PARAÍSO -> Villa Paraíso |
| Vacíos `estado_estructural` | 22 | 22 | `"Sin dato"` + flag `estado_estructural_faltante` |
| Vacíos `material_predominante` | 15 | 15 | `"Sin dato"` + flag `material_faltante` |
| Construcciones `anio_construccion_aprox = 2026` | 41 | 41 (30 sin visita) | Se conservan; flags `construccion_nueva`, `nueva_sin_visita` |

## Resultado

| Archivo | Filas raw | Filas clean |
|---|---|---|
| inmuebles.csv | 915 | 910 |
| hogares.csv | 1220 | 1220 |
| zonas_amenaza.geojson | 35 features | 35 features (14 zonas) |

## Validaciones (todas pasan o el script falla)

- `id_inmueble` e `id_hogar` únicos
- Todas las coordenadas dentro del bbox de Barranquilla (lat 10.8–11.2, lon -75.0–-74.6)
- Sin barrios en MAYÚSCULAS; sin vacíos en `estado_estructural` / `material_predominante`
- Hogares huérfanos: 0
- Totales de inmuebles vs suma de hogares (hogares, personas, menores, mayores, discapacidad): 0 inconsistencias (23 inmuebles con `num_hogares = 0` son coherentes)
- GeoJSON: cada feature tiene `id_zona` + `elemento`; zonas = Polygon cerrado, cauces = LineString; todos los `id_zona` de inmuebles tienen polígono

## Chequeo espacial (informativo)

- Inmuebles dentro de un polígono de su `id_zona`: 757 / 910
- De las coordenadas corregidas, dentro de su zona: 3 / 3
- Fuera del polígono, por `nivel_amenaza`: {'baja': 151, 'media': 2} (los polígonos solo cubren alta/media, así que `baja` queda fuera por diseño; los alta/media fuera del polígono quedan para revisión, no se modifican)

## Vacíos que NO son errores (se dejan como NA)

| Columna | Vacíos | Por qué |
|---|---|---|
| `codigo_predial` | 380 | Ocupación informal (sin predio legalizado) |
| `distancia_cauce_m` | 430 | Solo aplica a zonas de inundación |
| `distancia_vegetacion_m` | 820 | Solo aplica a zonas de incendio forestal |
| `tiene_muro_contencion` | 570 | Solo aplica a zonas de deslizamiento |
| `fecha_ultimo_evento` | 273 | Inmueble sin eventos previos |
| `avaluo_catastral_cop` | 380 | Ocupación informal |
| `fecha_ultima_visita` | 290 | Nunca visitado (flag `nunca_visitado`) |

## Columnas nuevas en inmuebles.csv

`coord_corregida`, `estado_estructural_faltante`, `material_faltante`, `nunca_visitado`, `construccion_nueva`, `nueva_sin_visita` (booleanas).

## Notas

- `codigo_predial` se trata como texto (como número pierde dígitos).
- Enteros y booleanos con vacíos usan tipos nullable; en el CSV el vacío queda como celda vacía.
- `data/raw/` es inmutable: rerun = misma salida.
