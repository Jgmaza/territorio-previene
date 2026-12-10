# Documento de integración (≤3 páginas)

**Proyecto:** Ceiba — *«Raíz firme para prevenir antes de reconstruir.»*  
**Reto del hackatón:** Territorio Previene (Prevención del Riesgo)  

**Hackatón:** Tether Caribe Hack 2026 / Territorios Inteligentes  
**Versión:** 0.2 — borrador listo para pulir a entrega (owner pitch/integración: **@Jgmaza**, corte 2026-12-10)  
**Companion:** [`PLAN_INTEGRAL.md`](PLAN_INTEGRAL.md) · prototipo: `apps/web` · inferencia: QVAC Fabric (`ops/qvac-fabric`)

## Checklist entrega (mañana)

- [ ] Cabecera + 5 secciones caben en ≤3 páginas impresas / PDF
- [ ] Mencionar GeoJSON + REST + roles (monitoreo / campo / familias) + QVAC **sin** cloud de IA
- [ ] Loop: sample/ETL → clean → `ponderado-v1` → PWA; worker IDEAM/UNGRD → señales → QVAC
- [ ] Ley 1581: agregados en vista pública; context QVAC sin PII; notificaciones solo con consentimiento
- [ ] Visión (no demo): catastro, SISBÉN, POT, satélite/drones como *fuentes*, mismo pipeline de score

## 1. Cómo se conectaría con sistemas institucionales

| Sistema | Uso | Formato | Actualización |
|---------|-----|---------|---------------|
| Catastro distrital / IGAC | Exposición de predios y construcciones | GeoJSON / API REST FeatureServer | ETL periódico (nocturno) |
| SISBÉN (DNP) | Vulnerabilidad social | Cruce institucional; solo agregados en vistas públicas | Convenio + minimización |
| POT / Planeación | Zonas de amenaza y ordenamiento | ArcGIS REST → GeoJSON (EPSG:4326) | Cuando publique Planeación |
| Sistemas de emergencias (UNGRD / distrital) | Eventos y atención | API REST / CSV | Push de alertas + pull de históricos |
| IDEAM | Lluvia para umbrales | DHIME / datos.gov.co | Horario o diario |
| Canales de notificación | SMS / WhatsApp / push | APIs de mensajería con habeas data | Tiempo real tras umbral o plan |

Detalle y URLs: [`INVESTIGACION_DATOS.md`](INVESTIGACION_DATOS.md). Arquitectura completa: [`PLAN_INTEGRAL.md`](PLAN_INTEGRAL.md).

## 2. Estándares usados en el prototipo

- GeoJSON (zonas e inmuebles)
- CSV / Parquet para tablas de riesgo y plan
- API REST (lectura de plan y scores) — a documentar en OpenAPI
- QVAC Fabric / SDK para inferencia local (sin cloud de IA)
- Roles PWA: **Monitoreo** / **Campo** / **Familias** (`monitoreo` · `campo` · `ciudadania`)

## 3. Actualización de datos

1. Ingesta raw → validación → `data/clean`
2. Recálculo de scores y plan → `data/derived`
3. Publicación a apps (web / PWA)
4. En producción: jobs ETL + versionado de capas de amenaza

## 4. Notificaciones

- Alertas generales por zona: sin restricción de habeas data individual
- Mensajes a hogar: solo con autorización (`acepta_notificaciones` en sample; consentimiento real en producción)
- Prototipo: simulación o números de prueba

## 5. Protección de datos personales (Ley 1581 de 2012)

- Minimización: mapa público agregado
- Separación de bases de hogares
- Acceso por rol
- QVAC recibe contexto resumido, no dumps de PII
- Sin teléfonos ni documentos reales en el hackathon

## 6. Escalamiento (mención, fuera de alcance construir)

Imágenes satelitales o drones podrían alimentar detección de construcciones nuevas en amenaza; el pipeline de score y plan no cambia — solo la fuente de `inmuebles` / flags de novedad.
