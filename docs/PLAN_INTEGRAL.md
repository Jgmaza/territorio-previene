# Plan integral — Territorio Previene

Documento vivo del producto: cómo las apps (web prevención, PWA campo, PWA familias) se amarran a un **plan de acción de prevención** y a las **conexiones estatales** necesarias para que una entidad pública lo opere después del hackathon.

**Owner:** José (@Jgmaza)  
**Inputs data/QVAC:** @drave18, @danelmott  
**UX:** @turriago

---

## 1. Visión

Una sola plataforma que responde, en minutos:

1. **¿Dónde** está el riesgo crítico ahora (y con qué prioridad)?
2. **Qué medida** aplicar por zona (mitigar / reubicar / vigilar / comunicar)
3. **En qué orden** intervenir
4. **Cuánto bajaría** el riesgo si se ejecuta el plan
5. **Cómo** lo ejecuta campo y **cómo** lo entiende la familia

QVAC (IA local) traduce el plan y el score a lenguaje operativo; **no** inventa el ranking.

---

## 2. Arquitectura de producto (3 apps, 1 núcleo)

```mermaid
flowchart TB
  subgraph nucleo [Nucleo]
    clean[Data_clean]
    risk[Risk_engine]
    plan[Plan_por_zona]
    qvac[QVAC_local]
  end
  subgraph apps [Aplicaciones]
    web[Web_Prevencion]
    campo[PWA_Campo]
    fam[PWA_Familias]
  end
  subgraph estado [Conexiones_estatales]
    cat[Catastro_IGAC_BQ]
    pot[POT_Planeacion]
    sis[SISBEN_DNP]
    ung[UNGRD_SIRE]
    ideam[IDEAM_lluvia]
    alert[Canales_alerta]
  end
  clean --> risk --> plan
  plan --> web
  plan --> campo
  plan --> fam
  risk --> web
  risk --> campo
  risk --> fam
  qvac --> campo
  qvac --> web
  qvac --> fam
  cat -.-> clean
  pot -.-> plan
  sis -.-> risk
  ung -.-> risk
  ideam -.-> plan
  alert -.-> fam
```

| Superficie | Usuario | Función en el plan integral |
|------------|---------|------------------------------|
| Web prevención | Equipo gestión del riesgo | Priorizar zonas, aprobar plan, ver metas e indicadores |
| PWA campo | Funcionario | Ejecutar visitas según orden; asistente QVAC “qué mirar / cómo atender” |
| PWA familias | Ciudadanía | Consultar nivel, entender por qué, qué hacer; (bonus) alertas con habeas data |

Todas leen el mismo `plan_zonas` + `riesgo_inmuebles`. Una decisión en web se refleja en campo y en la ficha familiar.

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

## 4. Capas de entrega (MVP 2 días → escala)

| Capa | Apps | Datos | Estado / conexiones |
|------|------|-------|---------------------|
| L0 | — | Sample limpio + score + plan | Contrato listo para APIs institucionales |
| L1 | Web | Derived | Mock roles funcionario |
| L2 | PWA campo | Fichas + QVAC | Checklist alineado a visita técnica municipal |
| L3 | PWA familias | Agregados + ficha | Cumple minimización Ley 1581 |
| L4 | Bonus | Lluvia, costos | IDEAM / costos de referencia municipales |
| L5 | Nativa + overlays | GIS BQ real | Catastro, POT, SISBÉN, UNGRD |

Detalle de artefactos: [`CAPAS_DATOS.md`](CAPAS_DATOS.md).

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

Fuentes concretas y URLs: [`INVESTIGACION_DATOS.md`](INVESTIGACION_DATOS.md).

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
- Documento de integración explica el puente a catastro, SISBÉN, POT y emergencias (entregable ≤3 pág → [`INTEGRACION.md`](INTEGRACION.md)).
- Cero inferencia cloud; QVAC verificable en demo.

---

## 8. Próximos refinamientos (José + equipo)

- [ ] Cerrar pesos del modelo con mentor de riesgo (día 1)
- [ ] Tabla de equivalencias sample ↔ capas oficiales BQ
- [ ] Contrato OpenAPI mínimo (`/plan`, `/riesgo`, `/zonas`)
- [ ] Guion de pitch: dato → mapa → plan → campo+QVAC → familia → escala estatal
