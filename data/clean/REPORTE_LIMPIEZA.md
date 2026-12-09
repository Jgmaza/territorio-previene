# Reporte de limpieza — sample del reto

> Generado por `packages/risk-engine/clean_sample.py`. No editar a mano.

## Errores intencionales tratados (según `data/raw/sample_datos_reto_prevencion/README.md`)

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
| eventos_historicos.csv | 140 | 140 |
| estaciones_lluvia.csv | 4 | 4 (+ `estaciones_zonas.csv`, 14 pares estación–zona) |
| lluvia_horaria_sep2026.csv | 2880 | 2880 |
| costos_referencia.csv | 8 | 8 |

## Inconsistencias no declaradas en el sample (se marcan, no se corrigen)

El README del sample (`data/raw/sample_datos_reto_prevencion/README.md`) no las lista como errores intencionales. Se conservan los valores originales y se agregan flags para que el modelo y el mapa decidan cómo usarlas.

| Hallazgo | Cantidad | Flag |
|---|---|---|
| Último evento del inmueble anterior a su año de construcción | 85 (28 construidos en 2026) | `inmuebles.evento_antes_construccion` |
| Última visita técnica anterior al año de construcción | 27 | `inmuebles.visita_antes_construccion` |
| Evento con fecha posterior a la fecha de corte (2026-12-09) | 1 (EVT-0133) | `eventos_historicos.fecha_futura` |
| Evento fuera del polígono de su `id_zona` | 23 | `eventos_historicos.fuera_de_zona` |

Además, `inmuebles.eventos_previos` / `fecha_ultimo_evento` y `eventos_historicos.csv` no salen de la misma fuente: en varias zonas el último evento de un inmueble es más reciente que el último evento registrado para la zona. No combinarlos como si fueran el mismo conteo.

## Validaciones (todas pasan o el script falla)

- `id_inmueble` e `id_hogar` únicos
- Todas las coordenadas dentro del bbox de Barranquilla (lat 10.8–11.2, lon -75.0–-74.6)
- Sin barrios en MAYÚSCULAS; sin vacíos en `estado_estructural` / `material_predominante`
- Hogares huérfanos: 0
- Totales de inmuebles vs suma de hogares (hogares, personas, menores, mayores, discapacidad): 0 inconsistencias (23 inmuebles con `num_hogares = 0` son coherentes)
- GeoJSON: cada feature tiene `id_zona` + `elemento`; zonas = Polygon cerrado, cauces = LineString; todos los `id_zona` de inmuebles tienen polígono
- Eventos: `id_evento` único, coordenadas en bbox (0 invertidas), `id_zona` existentes; impacto incoherente (destruidas > afectadas o heridas > afectadas): 0
- Estaciones: en bbox, zonas cubiertas existentes; zonas sin estación: ninguna
- Lluvia: 2026-09-01 00:00 a 2026-09-30 23:00, sin negativos ni vacíos, 0 duplicados, 0 horas faltantes; máximo 47.0 mm/h
- Costos: todos positivos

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

## Columnas nuevas

- `inmuebles.csv`: `coord_corregida`, `estado_estructural_faltante`, `material_faltante`, `nunca_visitado`, `construccion_nueva`, `nueva_sin_visita`, `evento_antes_construccion`, `visita_antes_construccion` (booleanas).
- `eventos_historicos.csv`: `fecha_futura`, `fuera_de_zona` (booleanas).
- `estaciones_zonas.csv` (nuevo): una fila por estación–zona con el `umbral_lluvia_mm_h` de la zona (vacío en zonas de incendio). Sirve para la alerta de lluvia.

## Notas

- `codigo_predial` se trata como texto (como número pierde dígitos).
- Enteros y booleanos con vacíos usan tipos nullable; en el CSV el vacío queda como celda vacía.
- `data/raw/` es inmutable: rerun con la misma fecha de corte = misma salida.
- Ubicaciones, barrios y localidades son sintéticos por diseño (README del sample): no se corrigen contra la cartografía real de Barranquilla.
