---
pdf_options:
  format: A4
  margin: 18mm 16mm 18mm 16mm
  printBackground: true
---

<div style="text-align:center;margin:2rem 0 2.5rem">

# Ceiba

## Plan integral de interoperabilidad

**Prevención de riesgo · Barranquilla / Caribe**

Documento de plan (no catálogo de apps) · Ley 1523 arts. 45–46

</div>

---

Documento vivo del **plan de interoperabilidad** para prevención de riesgos: entidades → fórmula ponderada explicable → un plan por zona → tres actores. La PWA / worker / pipeline son el **vehículo**, no el producto que se vende.

**Owner:** José (@Jgmaza)  
**Inputs data/QVAC:** @Drave18, @danelmott  
**UX:** @turriago  

**MVP ejecutable ahora:** [`MVP_L1.md`](../MVP_L1.md) (PWA). Capa 2 = app nativa (después).  
**Pitch / diapositivas:** [`PITCH_PROMESA.md`](../PITCH_PROMESA.md) · [`GUION_DEMO.md`](../GUION_DEMO.md) · [`pitch/PITCH_SLIDES.md`](PITCH_SLIDES.md).

---

## 1. Visión

Ceiba es un **plan integral de interoperabilidad** para la gestión del riesgo de desastres (Barranquilla / Caribe). Conecta, por etapas, la información que hoy está repartida entre entidades (IDEAM, POT y Planeación, catastro, SISBÉN, UNGRD, organismos de socorro) y la convierte en un solo plan por zona: qué inmueble intervenir, con qué medida (mitigar, reubicar, vigilar o comunicar) y en qué orden. El plan se calcula con una fórmula ponderada y explicable (riesgo = amenaza × vulnerabilidad × exposición, Ley 1523) que se **recalcula** cada vez que una entidad aporta un dato nuevo. Ese mismo plan llega a tres actores: gestión del riesgo decide qué prevenir y cuánto cuesta no hacerlo; el funcionario de campo sabe qué hacer en cada visita; la familia entiende su nivel y a qué canal oficial acudir. La IA local (QVAC) **traduce** el plan a cada actor; no decide el ranking ni saca datos de los hogares fuera de la entidad. La aplicación es el vehículo; el producto es el plan. Cada entidad que se suma mejora la fórmula, y con reportes reales de daño puede calibrarse hasta ser el modelo de prevención que el Distrito adopte — en línea con el sistema de información interoperable que exige el **artículo 46 de la Ley 1523**.

En minutos el plan responde:

1. **¿Dónde** está el riesgo crítico (y con qué prioridad)?
2. **Qué medida** por zona (mitigar / reubicar / vigilar / comunicar)
3. **En qué orden** intervenir
4. **Cuánto** bajaría el riesgo / cuánto cuesta no actuar (referencia)
5. **Cómo** lo ejecuta campo y **cómo** se orienta a la familia

**Persistencia:** dataset de referencia + corridas del worker en BD — [`SCHEMA_BD.md`](../SCHEMA_BD.md), [`db/schema.sql`](../../db/schema.sql). CSV/JSON = fallback L1.

### 1.1 Gancho: historia de dolor — La Manga (verificado)

**Fecha del evento:** noche del **miércoles 14 de septiembre de 2022**; coberturas 15–16 sep 2022 (El Tiempo, El Heraldo, El Espectador). Localidad Suroccidente, barrio **La Manga** / Loma de La Manga, ladera de Miramar.

**Qué pasó (hechos de prensa + Distrito):**
- Deslizamiento por lluvias e inestabilidad del terreno: cerca de **30 familias** sin vivienda; **más de 50** viviendas en riesgo de colapsar ([El Tiempo 15–16 sep 2022](https://www.eltiempo.com/colombia/barranquilla/deslizamiento-de-tierra-en-barranquilla-destruyo-cerca-de-30-viviendas-702744)).
- El Heraldo reportó el desplome de **al menos 11 viviendas** y declaratoria de calamidad que cobijó La Manga, Loma Roja y Carlos Meisel (~300 familias afectadas por lluvias en el censo distrital en curso).
- Gestión del Riesgo (cita contemporánea): situación “bastante grave”; de las >50 en riesgo, **15 son de tablas** y **ya habían sido reubicadas años antes** por el mismo riesgo — y volvieron a estar ahí.
- Familias **durmieron a la intemperie** la noche del colapso; cierre total de la loma; Bomberos y Policía en zona.
- El líder comunitario Armando Redondo lo llamó **“crónica de una muerte anunciada”**: grietas y colapsos anunciados “desde hace días”; estudio distrital de zonificación de la ladera occidental **2011** ya marcaba riesgo de deslizamiento en Miramar/La Manga ([El Heraldo 15 sep 2022](https://www.elheraldo.co/barranquilla/2022/09/15/barrio-la-manga-barranquilla-se-desploman-casas-a-raiz-de-las-fuertes-lluvias-938687/)).
- Voces de dolor (El Heraldo, calamidad): *“aunque no hay pérdidas humanas sí se nos fueron todas las cosas por las que hemos trabajado tanto… vemos soluciones temporales, pero después qué va a pasar”* (Alexander De la Hoz). Josefa Díaz: no incluida en el censo que pasaba por la zona.

**Lo que sigue doliendo (abr 2025):** El Tiempo documenta que **dos años después** el temor en La Loma de La Manga no se detuvo; la Defensoría/SGC reiteran movimientos en masa por **arcillas marinas sensitivas** (estudios geológicos **1996–2011**). La comunidad pide el primer proyecto de **reubicación/reasentamiento**. Afirmaciones de líderes sobre “15 estudios / $68 mil millones” o gasto en colchonetas: **cita comunitaria**, no documento oficial — no usar como cifra dura en pitch ([El Tiempo 21 abr 2025](https://www.eltiempo.com/colombia/barranquilla/vivir-en-zona-de-alto-riesgo-en-barranquilla-mas-de-una-decena-de-estudios-tecnicos-sin-una-solucion-de-fondo-3446294)).

**Frase puente al plan (no a la app):** el riesgo estaba en un estudio (2011), en un desalojo previo, en grietas visibles y en un censo de emergencia. Lo que faltó — y sigue faltando — es un **plan vivo e interoperable** que una esa información y le diga a la Alcaldía qué hacer primero, al funcionario a qué casa ir, y a la familia que no puede quedarse ahí. En demo L1 el patrón se muestra con datos sintéticos del reto (**INM-00510**), con etiqueta explícita.

### 1.2 Argumento económico (pitch)

| Afirmación | Etiqueta | Nota |
|------------|----------|------|
| La Niña 2010–2011 ≈ **$11,2 billones** (~2 % PIB 2011) | fuente | CEPAL/BID |
| Registros “heterogéneos y dispersos” dilataron la ayuda | fuente | Banco de la República DTSER 206 — ancla de interoperabilidad |
| Pérdidas en vivienda por desastres pequeños/intermedios ≈ **2,5×** las de grandes (1970–2010) | fuente | Banco Mundial / GFDRR |
| Barranquilla: **>$1,2 billones** y **>70 km** de arroyos canalizados; >100 muertes históricas | fuente (prensa/Distrito) | Credencial: la ciudad ya invierte en prevenir |
| UNDRR: prevención puede ahorrar **hasta** 15×; alerta temprana ~10:1 | fuente | Siempre con “hasta”; **no** usar el mito “1:7 BM” |
| Demo L1: plan ~$7,2 mil M vs techo no actuar ~$29,3 mil M; 443 fuera de crítico | **demo / sintético** | Costos del reto; techo, no predicción de ahorro real |

El marco normativo basta para el “por qué ahora”: **Ley 1523 arts. 45–46** (sistema de información e interoperabilidad). No se requiere “mentor de riesgo” como paso del plan.

---

## 2. Arquitectura (1 PWA, 1 núcleo, ingesta periódica)

**Flujo (imprimible):**

`Ingesta (sample + cron)` → `Limpieza` → `Risk engine` → `Plan por zona` → `PWA (prevención / campo / familias)` + `QVAC por actor`

Entidades (POT, catastro, IDEAM, UNGRD, SISBÉN, canales) alimentan el cron/risk; no reescriben la app.


| Superficie (PWA) | Usuario | Función |
|------------------|---------|---------|
| Modo prevención | Gestión del riesgo | Mapa, plan, qué **prevenir** (QVAC) |
| Modo campo | Funcionario | Ficha + qué **actuar** (QVAC) |
| Modo familias | Ciudadanía | Alerta + **canales** a los que conectarse (QVAC) |

Capa 2 (post-MVP): app nativa offline-first para campo.

---

## 3. Flujo del plan de acción (de dato a intervención)

```text
1. Ingesta (sample hoy → catastro/amenazas oficiales mañana)
2. Limpieza y calidad
3. Score explicable por inmueble
4. Reglas → medida + orden por zona
5. Meta de reducción (recalcular score “si se aplica”)
6. Publicación del plan (web)
7. Asignación operativa (campo / visitas)
8. Comunicación a familias (consulta + opcional notificación)
9. Seguimiento: visitas, obras, actualización de atributos → nuevo score
```

Medidas del enunciado y efecto típico en el modelo:

| Medida | Cuándo | Efecto al recalcular meta |
|--------|--------|---------------------------|
| Mitigar | Riesgo alto/crítico con obra viable | Baja amenaza o vul física (muro, drenaje, mejoramiento) |
| Reubicar | Crítico + amenaza muy alta / informal no mitigable | Exposición → 0 en ese sitio |
| Vigilar | Medio/alto, ocupación informal | No baja score de inmediato; prioriza control y visitas |
| Comunicar | Medio/bajo o masivo | Reduce daño potencial vía preparación; bonus canales |

---

## 4. Capas de entrega

| Capa | Qué | Notas |
|------|-----|-------|
| **MVP L1** | PWA: limpieza + mapa polígonos + QVAC×3 actores + cron/rescore | Ver [`MVP_L1.md`](../MVP_L1.md) |
| **L2 producto** | App nativa | Después de L1 demoable |
| **Escala** | Overlays GIS reales, SISBÉN agregado, UNGRD | Pitch + post-hack |

Detalle de artefactos: [`CAPAS_DATOS.md`](../CAPAS_DATOS.md).

### 4.1 Loop de prevención continua (plan integral)

```text
Cron/job consulta fuentes → raw → limpieza → rescore/retrain → plan_zonas → PWA + QVAC
```

Sin este loop, el mapa es estático. Con él, la entidad puede **incorporar datos reales** y volver a publicar el plan sin reescribir la app.

---

## 5. Conexiones estatales (mapa de integración)

### 5.1 Matriz

| Sistema / entidad | Dato que aporta | App que lo consume | Protocolo / formato | Fase |
|-------------------|-----------------|--------------------|---------------------|------|
| Secretaría de Planeación / POT | Zonas de amenaza, usos del suelo | Web, plan | GeoJSON / ArcGIS REST | L5 / doc |
| Gestión del Riesgo Distrital | Eventos, visitas, umbrales | Web, campo | API REST + CSV | L5 |
| Catastro Distrital / IGAC | Predios, construcciones | Risk engine | GeoJSON / LADM-COL | L5 |
| SISBÉN (DNP) | Vulnerabilidad social | Risk engine (agregado) | Cruce institucional seguro | L5 |
| IDEAM | Lluvia observada | Bonus alerta / plan | DHIME / datos.gov.co | L4–L5 |
| UNGRD / SIRE | Emergencias históricas | Modelo / validación | API o datasets abiertos | L5 |
| Defensa Civil / Bomberos | Atención en campo | PWA campo | Procedimientos + (bonus) alertas | L4–L5 |
| Alcaldía — canales ciudadanos | SMS / WhatsApp / app | Familias | Solo con habeas data | L4–L5 |
| QVAC Fabric (Tether) | Inferencia local | Campo, chat mapa, textos familia | OpenAI-compatible local | L2–L3 |

Fuentes concretas y URLs: [`INVESTIGACION_DATOS.md`](../INVESTIGACION_DATOS.md).

### 5.2 Principios de conexión

1. **Sample-first:** el MVP no depende de que un servicio municipal esté arriba.
2. **Misma semántica:** `id_zona`, niveles de amenaza y medidas se mapean a vocabularios POT/UNGRD en una tabla de equivalencias (`docs` → futuro `packages/risk-engine/mappings`).
3. **API hacia afuera:** exponer lectura de `plan_zonas` y scores (GeoJSON/REST) para que catastro o el tablero municipal consuman.
4. **API hacia adentro:** jobs ETL nocturnos (amenazas, lluvia) → `data/clean`.
5. **Privacidad por diseño:** hogares y teléfonos nunca en capa pública; roles en gateway.

### 5.3 Secuencia sugerida post-hack (para el pitch)

1. Sustituir polígonos sintéticos por amenazas oficiales BQ (overlay).
2. Cruzar construcciones catastrales ∩ amenaza alta → lista real de exposición.
3. Conectar lluvia IDEAM a umbrales de zona.
4. Convenio SISBÉN: solo indicadores agregados o cruce en ambiente seguro de la entidad.
5. Publicar API del plan para el sistema de atención de emergencias.
6. Llevar QVAC on-device al teléfono del funcionario (offline).

---

## 6. Roles y permisos

| Rol | Ve mapa detallado | Ve hogares | Edita plan | Usa QVAC operativo | Recibe notificaciones |
|-----|-------------------|------------|------------|--------------------|------------------------|
| Prevención (funcionario) | Sí | Sí (necesario) | Sí | Sí | N/A |
| Campo | Sí (su zona) | Limitado a ficha visita | No | Sí | N/A |
| Consulta pública / familia | Agregado o su ficha | No listados | No | Solo explicación | Si autorizó |

---

## 7. Criterios de éxito del plan integral

- El equipo de prevención puede **exportar** un plan por zona justificable en < 5 minutos (demo).
- Campo ve el **mismo orden** de intervención que el tablero.
- Familia entiende **nivel + qué hacer** sin jerga técnica.
- Documento de integración explica el puente a catastro, SISBÉN, POT y emergencias (entregable ≤3 pág → [`INTEGRACION.md`](../INTEGRACION.md)).
- Cero inferencia cloud; QVAC verificable en demo.

---

## 8. Próximos refinamientos (José + equipo)

- [x] Guion + slides de pitch (plan interoperable, caso La Manga, ask 90 días) — [`PITCH_PROMESA.md`](../PITCH_PROMESA.md), [`pitch/PITCH_SLIDES.md`](PITCH_SLIDES.md)
- [x] Verificar La Manga (noche 14 sep 2022; ~30 familias / >50 en riesgo / reubicaciones previas) — §1.1
- [ ] Ensayar pitch 5+5 con tres pestañas preabiertas ([`GUION_DEMO.md`](../GUION_DEMO.md))
- [ ] Tabla de equivalencias sample ↔ capas oficiales BQ (POT/catastro)
- [ ] Contrato OpenAPI mínimo (`/plan`, `/riesgo`, `/zonas`)
- [x] PDF entregable del plan integral — [`pitch/PLAN_INTEGRAL.pdf`](PLAN_INTEGRAL.pdf)
