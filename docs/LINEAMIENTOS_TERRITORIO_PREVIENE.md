# Hackatón Territorios Inteligentes — Reto Prevención del Riesgo en el Territorio

> Fuente original: `Hackaton Territorios Inteligentes - Reto Prevencion del Riesgo v3 (1).docx`  
> Convertido a Markdown para trabajo en el repo.

## Contexto y problemática

La gestión del riesgo moderna trabaja con un enfoque de prevención basada en el territorio: saber qué inmuebles y qué familias están en zonas de amenaza **antes** de que ocurra el desastre, no después.

El reto se concentra en tres amenazas que afectan viviendas en zonas urbanas:

- **Inundación por desbordamiento:** en temporada de lluvias los cauces y cuerpos de agua se desbordan en minutos y afectan las viviendas más cercanas, sobre todo en el suroccidente, el suroriente y la ribera del río.
- **Deslizamiento (remoción en masa):** en las laderas del suroccidente hay viviendas construidas sobre terrenos inestables, con pendientes altas y, en muchos casos, ocupación informal.
- **Incendio de cobertura vegetal:** en temporada seca, los lotes con vegetación y las zonas verdes cercanas a viviendas pueden incendiarse y alcanzar las construcciones vecinas.

Hoy la información para decidir dónde intervenir está dispersa: fichas de visita, bases de predios, reportes de eventos y mapas de amenaza en formatos distintos. Eso hace difícil responder las preguntas que necesita un plan de prevención: ¿dónde intervenir, con qué medida y en qué orden?

En el marco de la **Ley 1523 de 2012**, el riesgo se entiende como la combinación de:

- **Amenaza** — qué tan probable e intenso es el fenómeno
- **Exposición** — cuántas personas y bienes hay en el lugar
- **Vulnerabilidad** — qué tan frágiles son esas personas y esas construcciones

El reto pide llevar esa idea a una herramienta concreta de planeación de la prevención.

## El reto: "Territorio Previene"

> **Producto en este repo:** **Ceiba** (marca del equipo). El nombre oficial del reto del hackatón sigue siendo *Territorio Previene*.

> ¿Cómo podemos usar los datos de amenaza, inmuebles y hogares de un territorio para que el equipo responsable de la prevención del riesgo construya un **plan de prevención por zona**, que defina qué inmuebles intervenir, con qué medida (**mitigar, reubicar, vigilar o comunicar**) y en qué orden, **antes** de que ocurra un desastre?

Cada equipo construye, en dos días, una herramienta web que:

1. Reúna en un mapa los inmuebles en zona de amenaza
2. Les asigne un nivel de riesgo con un **modelo explicable**
3. Proponga un plan de prevención por zona: medida recomendada, orden de intervención y cuánto bajaría el riesgo si el plan se ejecuta

Para que el reto quepa en dos días, el plan **no exige** diseños de ingeniería ni presupuestos detallados: basta con reglas claras y justificadas que asignen una medida a cada zona o grupo de inmuebles según su riesgo, y una estimación de su efecto.

La herramienta debe responder en pocos minutos:

- ¿Qué zonas atiendo primero, con qué medida y por qué?
- ¿Cuántos inmuebles críticos bajarían de nivel si se ejecuta el plan?

## Alcance

| Nivel | Qué incluye |
|-------|-------------|
| **Obligatorio** | Cargar el sample de datos, ver inmuebles y zonas de amenaza en un mapa, calcular y explicar un puntaje y nivel de riesgo por inmueble, y generar un plan de prevención por zona con la medida recomendada, el orden de intervención y la meta de reducción del riesgo. |
| **Opcional (bonus)** | Notificaciones a familias y alertas por zona por cualquier canal (SMS, WhatsApp, correo, push o llamadas), reales con números de prueba o simuladas; ficha imprimible para la familia; alerta cuando la lluvia supere el umbral; costeo del plan y comparación mitigar vs. reubicar; registro de visitas de campo desde el celular; interfaz estética y fácil de entender. |
| **Fuera de alcance** | Procesamiento de imágenes satelitales o de drones, integración real con sistemas institucionales y uso de datos personales o números de teléfono reales. |

El alcance obligatorio es clasificar el riesgo y convertirlo en un plan de prevención sobre los datos entregados; lo demás suma puntos, pero no es requisito.

Los equipos pueden mencionar en su documentación cómo crecería la solución hacia imágenes satelitales o de drones, pero **no se evalúa** que lo construyan.

## Usuarios y requerimientos mínimos

**Usuario principal:** el equipo responsable de la prevención del riesgo (planear zonas, medidas y orden).  
También: el funcionario de campo (visitas) y la familia (entender su nivel de riesgo y qué hacer).

El prototipo debe cumplir como mínimo:

1. **Cargar y limpiar** los datos del sample (duplicados, coordenadas invertidas, vacíos, nombres de barrio inconsistentes).
2. **Mapa interactivo** con zonas de amenaza (polígonos y cauces) e inmuebles coloreados por nivel de riesgo.
3. **Modelo de clasificación** que combine amenaza, vulnerabilidad física y vulnerabilidad social → puntaje (0–100) y nivel (crítico, alto, medio, bajo).
4. **Lista priorizada** de inmuebles, con filtros por localidad, barrio, zona y tipo de amenaza.
5. **Explicación por inmueble:** qué variables subieron su puntaje.
6. **Plan de prevención por zona:** medida (mitigar, reubicar, vigilar y controlar la ocupación, o comunicar), inmuebles y personas que cubre, orden de intervención y regla que justifica cada decisión.
7. **Indicadores y metas:** inmuebles y personas por nivel; menores de 5 años, adultos mayores y personas con discapacidad en riesgo crítico; meta de reducción (cuántos críticos bajarían de nivel si se ejecuta el plan).

Tecnología libre: cualquier lenguaje, framework o servicio. Se valora explorar herramientas nuevas.

El modelo puede ser una fórmula ponderada o ML; lo que se exige es que sea **explicable**. Base posible:

```text
Riesgo = Amenaza × (w1 · Vulnerabilidad física + w2 · Vulnerabilidad social) × Exposición
```

Para la meta de reducción: recalcular el puntaje suponiendo aplicada cada medida (p. ej. muro baja amenaza, mejoramiento baja vulnerabilidad física, reubicación lleva exposición a cero).

## Entregables

Cada equipo entrega cinco cosas al cierre del día 2, en un repositorio público o un ZIP:

| # | Entregable | Qué debe contener |
|---|------------|-------------------|
| 1 | Prototipo funcional | Tablero o mapa interactivo desplegado (URL) o ejecutable en local con instrucciones claras. |
| 2 | Modelo de clasificación de riesgo | Variables, ponderaciones o algoritmo, rangos de cada nivel y justificación. Archivo de resultados: `id_inmueble`, puntaje, nivel y posición en la priorización. |
| 3 | Plan de prevención por zona | Tabla/vista con zona, medida, cobertura, orden y justificación. Meta de reducción: cuántos críticos y personas bajarían de nivel. |
| 4 | Documento de integración | Máx. 3 páginas: conexión con sistemas institucionales (catastro, SISBÉN, POT, emergencias), estándares (GeoJSON, API REST), actualización de datos, canales de notificación y protección de datos personales. |
| 5 | Pitch | 5 min presentación con demo en vivo + 5 min preguntas del jurado. |

## Criterios de evaluación

Cada jurado califica de 1 a 5 cada criterio; el puntaje final es el promedio ponderado sobre 100, más hasta 5 puntos de bonus.

| Criterio | Peso | Qué mira el jurado | 5 puntos = |
|----------|------|--------------------|------------|
| Impacto en la prevención y en poblaciones vulnerables | 25 % | Si el plan reduce el riesgo donde más importa y tiene en cuenta niños, adultos mayores y personas con discapacidad. | Priorización creíble y meta de reducción con efecto claro sobre la población más vulnerable. |
| Uso de datos y calidad técnica | 25 % | Limpieza de datos, solidez y explicabilidad del modelo, calidad del código. | Detectó y trató los errores del sample; modelo justificado y cada puntaje se explica. |
| Calidad del plan de prevención | 15 % | Medida coherente por zona, orden justificado y meta medible. | El equipo responsable podría tomar el plan como punto de partida. |
| Viabilidad de implementación por una entidad pública | 15 % | Costos, mantenimiento, actualización de datos y facilidad de uso. | Operable con equipo técnico pequeño, costo razonable, sin capacitación extensa. |
| Interoperabilidad y escalabilidad | 10 % | Estándares abiertos, API, crecimiento a todo el territorio y otras amenazas. | GeoJSON o API documentada; explica integración con catastro, SISBÉN y POT. |
| Privacidad y protección de datos personales | 10 % | Cumplimiento Ley 1581 de 2012: minimización, roles, anonimización. | Separa datos de hogares, limita accesos por rol, no expone sensibles en mapa público. |
| **Bonus** | +5 | Notificaciones/alertas, ficha familia, alerta lluvia, costeo, detección construcciones nuevas, UI estética. | Al menos un bonus funcionando en la demo. |

**Desempate:** mayor puntaje en Impacto; si persiste, Calidad técnica.

## Insumo de apoyo: sample de datos

Archivo: `sample_datos_reto_prevencion.zip`

- **910** inmuebles, **1.220** hogares y **4.560** personas
- **14** zonas de amenaza (7 inundación, 5 deslizamiento, 2 incendio de cobertura vegetal)
- Datos **sintéticos** — no representan ningún mapa oficial de amenaza

Uniones: inmuebles ↔ hogares por `id_inmueble`; a zonas y eventos por `id_zona`.  
`nivel_amenaza` describe el sitio, **no** es el riesgo: el riesgo lo calcula cada equipo.

### Errores intencionales (parte de la evaluación)

- 5 inmuebles duplicados
- 3 con latitud y longitud invertidas
- 6 barrios en mayúsculas
- 37 vacíos en material o estado estructural
- 41 construcciones de 2026 en zona de amenaza (mayoría sin visita técnica)

### Contenido del sample

| Archivo | Filas | Contenido |
|---------|-------|-----------|
| `inmuebles.csv` | 915 (910 + 5 duplicados) | Ubicación, nivel de amenaza, distancia al cauce, pendiente, material, estado estructural, ocupación, eventos previos y población. |
| `hogares.csv` | 1.220 | Composición del hogar, grupo SISBÉN, tenencia, canal de contacto y teléfono enmascarado. Sin nombres ni documentos. |
| `zonas_amenaza.geojson` | 35 elementos | Polígonos de amenaza alta/media, cauces y umbral de lluvia por zona. |
| `eventos_historicos.csv` | 140 | Emergencias 2015–2026 con lluvia del día, viviendas y personas afectadas. |
| `estaciones_lluvia.csv` / `lluvia_horaria_sep2026.csv` | 4 / 2.880 | Lluvia hora a hora (bonus alerta temprana). |
| `costos_referencia.csv` | 8 | Costos ficticios (bonus costeo del plan). |
| `diccionario_de_datos.csv` / `README.md` | — | Campos, relaciones y ejemplos de carga. |
| `sample_datos_reto_prevencion.xlsx` | — | Todas las tablas en un Excel. |

En este repo el sample está en: `data/raw/sample_datos_reto_prevencion/` — ver también [`SAMPLE.md`](SAMPLE.md).

## Reglas de datos y privacidad

- Solo sample entregado o datos abiertos publicados (p. ej. datos.gov.co).
- **No** datos personales ni teléfonos reales. Notificaciones con números de prueba o simuladas.
- Citar cualquier dato externo en la documentación.

Se espera que cada solución:

1. Muestre en vistas públicas solo información **agregada** por zona o barrio, nunca datos de hogares.
2. Defina al menos **dos roles** (funcionario y consulta pública) con accesos distintos.
3. Use solo hogares con `acepta_notificaciones = True` en mensajes dirigidos a un hogar (Ley **1581 de 2012**). Las alertas generales por zona no tienen esa restricción.

## Agenda sugerida

| Momento | Actividad |
|---------|-----------|
| Día 1, mañana | Presentación del reto, entrega del sample y preguntas. Exploración y limpieza. |
| Día 1, tarde | Diseño del modelo y primera versión del mapa. Mentoría 1: validación del modelo. |
| Día 2, mañana | Plan por zona, metas, indicadores y bonus. Mentoría 2: calidad del plan y viabilidad. |
| Día 2, mediodía | Cierre de código y entrega (repo, modelo, plan, doc integración). |
| Día 2, tarde | Pitches (5 + 5), deliberación y premiación. |
