# Capas GIS Barranquilla para el popup del polígono (Issue #18)

Fecha de verificación: **2026-12-09** (curl `-m 40`, desde el entorno de desarrollo).
Regla: solo se documenta lo visto en vivo. Lo que no fue accesible se marca "no accesible" y no se inventa nada.

## 1. Estado de accesibilidad

| Capa | Resultado 2026-12-09 | Estado |
|---|---|---|
| Amenaza inundación BQ (`riesgos/amenazas/MapServer/1`) | `curl`: HTTP 403 Cloudflare. **Navegador: JSON completo** | **verificado en vivo (navegador, 2026-12-09)** |
| Remoción en masa BQ (`.../MapServer/2`) | `curl`: 403. **Navegador: OK** | **verificado en vivo (navegador)** |
| POT inundación urbano (`geopendata.../POT_Componente_Urbano/MapServer/75`) | `curl`: 403. **Navegador: OK** | **verificado en vivo (navegador)** |
| Catastro abierto (`catastro/datosabiertos/FeatureServer`) | `curl`: 403. **Navegador: OK** | **verificado en vivo (navegador)** |
| Manglares INVEMAR (`FeatureServer/0`) | `curl`: HTTP 200 | **verificado en vivo** |

**Cloudflare bloquea `curl` y cron, no a un navegador normal.** Consecuencia para el worker: las capas de Barranquilla se cachean abriéndolas desde un navegador o una red permitida (ver `docs/APIS_CIENCIA_DATOS.md`), no con un job automático. No se intentó eludir el bloqueo.

## 1b. Capas oficiales de Barranquilla (verificado en vivo en navegador, 2026-12-09)

Las tres de amenaza son polígonos, nativas en **wkid 9377**, con `maxRecordCount` **2000** y **`supportsPagination: true`**. Con `outSR=4326&f=geojson` devuelven `[lon, lat]` (ej. `[-74.82416, 11.04285]`).

### Capa 1: "Amenaza por inundación" (2.301 registros)

Fuente declarada: Alcaldía de Barranquilla, Secretaría de Planeación; conforme al POT vigente (Decreto 0212 de 2014).

| Campo | Alias | Dominio | Ejemplo |
|---|---|---|---|
| `niveldeamenaza` | Nivel de amenaza | Bajo, Medio, Alto, Muy alto | `Medio` |
| `profundidad` | Profundidad estimada | `0 - 1,5 metros`, `1,5 - 3 metros`, `Mayor a 3 metros` | `1,5 - 3 metros` |
| `clase_suelo` | Clase de suelo | `00`→Rural, `01`→Urbano, `02`→Expansión urbana | `01` (Urbano) |
| `st_area(shape)` | Área en metros cuadrados | libre | 99.9 |

### Capa 2: "Amenaza por remoción en masa" (10.474 registros)

| Campo | Alias | Dominio |
|---|---|---|
| `niveldeamenaza` | Nivel de amenaza | Baja, Media, Alta, Muy Alta (alias "Muy alta"), Licuefacción |
| `clase_suelo` | Clase de suelo | `00`→Rural, `01`→Urbano, `02`→Expansión urbana |
| `st_area(shape)` | Área en metros cuadrados | libre |

Ojo: el dominio de esta capa usa género femenino ("Baja/Media/Alta") y la capa 1 masculino ("Bajo/Medio/Alto"), y la capa 2 incluye **Licuefacción** como categoría de amenaza.

### POT, capa 75 "AMENAZA INUNDACION" (2.306 registros)

Campos: `id`, `gridcode`, `profundida` (nota: truncado a 10 letras), `nivel`, `shape_Length`, `shape_Area`. Ejemplo: `gridcode 3`, `profundida "1,5 - 3 metros"`, `nivel "Media"`. Es la versión del POT de la capa 1: mismos conceptos, **otros nombres de campo y sin dominios**. Usar la capa 1 como fuente principal.

### Catastro abierto (FeatureServer)

Capas vistas (registros): 105 Dirección (504.762, puntos), 110 Nomenclatura vial (18.837), 305 Unidad de Construcción (598.170, polígonos, con `estado_unidad_construccion`, `altura`, `tipo_planta`), 310 Construcción (298.817, polígonos). Hay capas de gran tamaño (TerrenoL: 1,5 M): **no consultarlas completas**. Para el popup no aporta; sirve para exposición por predio.

## 2. INVEMAR manglares (verificado en vivo 2026-12-09)

- Nombre de capa: **MANGLARES DE COLOMBIA** (Feature Layer, ArcGIS Server 11.4)
- Geometría: `esriGeometryPolygon`
- SR nativo: **wkid 102100 / 3857 (Web Mercator)**, no 9377. Ejemplo primer vértice nativo: `[-8406190.28, 1160673.79]`
- `maxRecordCount`: **1000**; formatos: JSON, geoJSON, PBF; campo OID `FID`; displayField `COBERTURA`
- Total Caribe (`Region='Caribe'`): **2810**; Atlántico (`DeNombre='Atlántico'`): **145**
- Dominios codificados: **ninguno** (todos `domain: null`); los valores son texto libre.

| Campo oficial | Alias | Tipo | Valores vistos | Verificación |
|---|---|---|---|---|
| `FID` | FID | OID | 0, 1, 2 | verificado en vivo (2026-12-09) |
| `COBERTURA` | COBERTURA | texto | `Manglar` (único valor distinto en Caribe) | verificado en vivo (2026-12-09) |
| `ESCALA` | ESCALA | texto | `1:25.000` | verificado en vivo (2026-12-09) |
| `PROYECTO` | PROYECTO | texto | `Proyecto Capa Nacional de Manglares` | verificado en vivo (2026-12-09) |
| `AREA_M2` / `AREA_HA` | igual | double | 26186.39 m² / 2.6186 ha; 16682.81 / 1.6683 | verificado en vivo (2026-12-09) |
| `COD_INCERT` | COD_INCERT | double | 1 (con `INCERTIDUM`=`Baja`) | verificado en vivo (2026-12-09) |
| `INCERTIDUM` | INCERTIDUM | texto | `Alta`, `Baja`, `Media` | verificado en vivo (2026-12-09) |
| `DeCodigo` / `DeNombre` | igual | texto | `13` / `Bolívar`; departamentos: Antioquia, Atlántico, Bolívar, Córdoba, La Guajira, Magdalena, Sucre | verificado en vivo (2026-12-09) |
| `Region` | Region | texto | `Caribe` | verificado en vivo (2026-12-09) |
| `FECHA_IMAG` | FECHA_IMAG | texto | `2020` | verificado en vivo (2026-12-09) |
| `IMAGEN` | IMAGEN | texto | `Mosaic_S1_S2_2020` | verificado en vivo (2026-12-09) |

Mapeo `COD_INCERT` → `INCERTIDUM`: solo se vio 1 → Baja; los códigos de Media/Alta no se consultaron, no asumir.

## 3. CRS 9377 → 4326 (verificado con INVEMAR; aplica igual a capas BQ si entregan 9377)

Prueba real con `FID=0` (mismo vértice):

| `outSR` | Primer vértice devuelto | Verificación |
|---|---|---|
| (omitido) | `[-8406190.28, 1160673.79]` (3857, metros) | verificado en vivo (2026-12-09) |
| `9377` | `[4724810.70, 2704937.10]` (MAGNA-SIRGAS Origen Nacional, metros, `spatialReference.wkid 9377`) | verificado en vivo (2026-12-09) |
| `4326` | `[-75.51409, 10.36944]` (lon, lat grados) | verificado en vivo (2026-12-09) |

Reglas para web:
1. Pedir siempre `outSR=4326` y `f=geojson`. El servidor reproyecta (9377 y 3857 funcionan); no hay que reproyectar en el cliente. El GeoJSON de INVEMAR salió en `[lon, lat]`.
2. Las capas de Barranquilla son nativas en 9377 (verificado) y devuelven bien con `outSR=4326`. Plan B si algún día el servidor lo ignorara: `pyproj` (`EPSG:9377 → EPSG:4326`, `always_xy=True`).
3. **Orden de ejes**: GeoJSON usa `[lon, lat]`; Leaflet usa `[lat, lon]`. `L.geoJSON(...)` lo invierte solo; si se arman `L.polygon`/`L.marker` a mano, invertir. Un polígono que cae en Somalia/océano = ejes invertidos.
4. Con `f=json` (no geojson) la geometría es `rings` con `x=lon, y=lat`.

## 4. Paginación ArcGIS REST (verificado con INVEMAR)

- `maxRecordCount=1000`. Sin `resultRecordCount`, una consulta devuelve máx. 1000 y `exceededTransferLimit: true` (visto).
- `resultRecordCount=3` funciona (devuelve 3).
- **Hallazgo**: la metadata NO declara `supportsPagination` y `resultOffset` fue **ignorado** (offset 500 y 2808 devolvieron los mismos registros que offset 0). No confiar en `resultOffset` en esta capa. Alternativa verificada: filtrar por OID, `where=Region='Caribe' AND FID>2000` (devuelve hasta 1000 + `exceededTransferLimit`), iterando por el último `FID`; o filtrar por `DeNombre='Atlántico'` (145 registros, cabe en una sola página).
- **Capas BQ (verificado):** `maxRecordCount=2000` y `supportsPagination: true`, así que `resultOffset` + `resultRecordCount=2000` **sí funciona**. Conteo previo con `returnCountOnly=true`: capa 1 = 2.301 registros (2 páginas), capa 2 = 10.474 (6 páginas), POT 75 = 2.306 (2 páginas). A diferencia de INVEMAR, no hay que paginar por OID.
- Query base reutilizable:
  `.../query?where=<filtro>&outFields=*&outSR=4326&resultRecordCount=1000&f=geojson`
- Para popup solo se necesitan atributos: `returnGeometry=false&f=json` reduce payload.

## 5. Qué trae hoy el popup (P0, sample)

Fuente: `data/raw/sample_datos_reto_prevencion/zonas_amenaza.geojson`, 35 features, CRS EPSG:4326 declarado. Ejemplo `ZI-01`. (verificado en el repo 2026-12-09). Los valores `nivel_amenaza` y `umbral_lluvia_mm_h` del sample son **sintéticos/proxy del reto**, no del mapa oficial.

## 6. Tabla para UX (@turriago) y web (@Jgmaza)

Columna "Fuente": `sample` = ya disponible (proxy del reto); `BQ` = capa oficial de Barranquilla; `INVEMAR` = manglares. Todas las filas P1 están verificadas en vivo.

| Campo (fuente) | Etiqueta en español | Ejemplo de valor | Prioridad | Verificación |
|---|---|---|---|---|
| `nombre_zona` (sample) | Zona | Inundación San Isidro - La Esperanza | P0 | verificado en repo (2026-12-09) |
| `tipo_amenaza` (sample) | Tipo de amenaza | inundacion | P0 | verificado en repo |
| `nivel_amenaza` (sample, proxy) | Nivel de amenaza (referencial) | media | P0 | verificado en repo; proxy |
| `fuente` (sample) | Origen del riesgo | Desbordamiento de cauce | P0 | verificado en repo |
| `localidad` (sample) | Localidad | Localidad Suroriente | P0 | verificado en repo |
| `barrios` (sample) | Barrios | San Isidro, La Esperanza, Villa del Sol | P0 | verificado en repo |
| `umbral_lluvia_mm_h` (sample, proxy) | Umbral de lluvia (mm/h) | 25 | P0 | verificado en repo; proxy |
| `id_zona` (sample) | Código de zona (no mostrar, usar como clave) | ZI-01 | P0 | verificado en repo |
| `niveldeamenaza` (BQ capa 1) | Nivel oficial de amenaza por inundación | Medio (Bajo, Medio, Alto, Muy alto) | P1 | verificado en vivo (navegador, 2026-12-09) |
| `profundidad` (BQ capa 1) | Profundidad estimada de inundación | 1,5 - 3 metros | P1 | verificado en vivo (navegador) |
| `clase_suelo` (BQ capas 1 y 2) | Clase de suelo | Urbano (código `01`; mostrar la etiqueta, no el código) | P1 | verificado en vivo (navegador) |
| `niveldeamenaza` (BQ capa 2) | Nivel oficial de amenaza por remoción en masa | Alta (Baja, Media, Alta, Muy alta, Licuefacción) | P1 | verificado en vivo (navegador) |
| `COBERTURA` (INVEMAR) | Cobertura | Manglar | P1 (contexto costa/incendio) | verificado en vivo (2026-12-09) |
| `AREA_HA` (INVEMAR) | Área (ha) | 2.62 | P1 | verificado en vivo (2026-12-09) |
| `INCERTIDUM` (INVEMAR) | Incertidumbre del mapeo | Baja | P1 | verificado en vivo (2026-12-09) |
| `FECHA_IMAG` (INVEMAR) | Año de la imagen | 2020 | P1 | verificado en vivo (2026-12-09) |
| `PROYECTO` (INVEMAR) | Fuente del dato | Proyecto Capa Nacional de Manglares | P1 (crédito) | verificado en vivo (2026-12-09) |
| `DeNombre` (INVEMAR) | Departamento | Atlántico | P1 (filtro) | verificado en vivo (2026-12-09) |

Reglas de UX sugeridas: mostrar siempre la etiqueta "Dato referencial (muestra del reto)" en P0 hasta contar con capas oficiales; no mostrar el nombre técnico del campo; en P1 citar fuente y año (`PROYECTO`, `FECHA_IMAG`).

## 7. Recomendación y pendiente

**Popup del polígono (para UX y web):**
1. **P0, hoy:** zona, tipo, origen del riesgo, localidad, barrios y, marcados como referenciales, nivel de amenaza y umbral de lluvia (el sample es sintético).
2. **P1, con la capa oficial en caché:** `niveldeamenaza` + `profundidad` (inundación) o `niveldeamenaza` (remoción en masa), y `clase_suelo` con su etiqueta. Mostrar siempre la fuente: "Alcaldía de Barranquilla · Secretaría de Planeación · POT (Decreto 0212 de 2014)".
3. Los códigos (`01`) nunca se muestran; usar la etiqueta del dominio.

**Pendiente:**
- El sample del reto no se alinea con estas capas (zonas sintéticas): cruzar polígonos oficiales con inmuebles solo tiene sentido con datos reales de Barranquilla.
- Cachear las capas 1 y 2 en `data/raw/ingest/` (descarga manual desde navegador, ~4.600 y ~10.500 polígonos en 2 y 6 páginas) si el equipo decide mostrar P1. Es la sub-tarea opcional que Jgmaza dejó en #51.
- Confirmar con la Alcaldía las condiciones de uso/licencia de las capas antes de redistribuirlas en el repo.
