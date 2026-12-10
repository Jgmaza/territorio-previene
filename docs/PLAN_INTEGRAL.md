# Plan integral — Territorio Previene

Documento vivo del producto: cómo la **PWA multi-rol**, el **pipeline de datos** y las **conexiones estatales** forman un sistema de prevención continua (dato fresco → modelo actualizable → plan → recomendaciones por actor).

**Owner:** José (@Jgmaza)  
**Inputs data/QVAC:** @Drave18, @danelmott  
**UX:** @turriago  

**MVP ejecutable ahora:** [`MVP_L1.md`](MVP_L1.md) (PWA). Capa 2 = app nativa (después).

---

## 1. Visión

Una sola plataforma que responde, en minutos:

1. **¿Dónde** está el riesgo crítico ahora (y con qué prioridad)?
2. **Qué medida** aplicar por zona (mitigar / reubicar / vigilar / comunicar)
3. **En qué orden** intervenir
4. **Cuánto bajaría** el riesgo si se ejecuta el plan
5. **Cómo** lo ejecuta campo y **cómo** se alerta a la familia (canales que las entidades quieren promover)

QVAC (Fabric hoy; SDK en campo/familias) **interpreta** el score del risk-engine + la señal del worker; **no** inventa el ranking ni exige un JSON-contrato aparte.  
El plan integral se sostiene porque el **modelo se puede recalcular/reentrenar** cuando llegan datos nuevos (sample hoy, fuentes reales vía cron mañana).

**Persistencia (plan de acción):** dataset de referencia del mapa + corridas del worker en BD — ver [`SCHEMA_BD.md`](SCHEMA_BD.md) y [`db/schema.sql`](../db/schema.sql). Archivos CSV/JSON siguen como fallback L1.

---

## 2. Arquitectura (1 PWA, 1 núcleo, ingesta periódica)

```mermaid
flowchart TB
  subgraph ingest [Ingesta]
    sample[Sample_ETL]
    cron[Cron_fuentes_abiertas]
  end
  subgraph nucleo [Nucleo]
    clean[Data_clean]
    risk[Risk_engine]
    retrain[Rescore_o_retrain]
    plan[Plan_por_zona]
    qvac[QVAC_por_actor]
  end
  subgraph pwa [PWA_unica]
    map[Mapa_poligonos]
    riskUI[Modo_prevencion]
    fieldUI[Modo_campo]
    famUI[Modo_familias]
  end
  subgraph estado [Conexiones_estatales]
    cat[Catastro_IGAC_BQ]
    pot[POT_Planeacion]
    sis[SISBEN_DNP]
    ung[UNGRD_SIRE]
    ideam[IDEAM_lluvia]
    alert[Canales_alerta_oficiales]
  end
  sample --> clean
  cron --> clean
  clean --> risk --> plan
  cron --> retrain --> risk
  plan --> map
  risk --> map
  map --> riskUI
  map --> fieldUI
  map --> famUI
  qvac --> riskUI
  qvac --> fieldUI
  qvac --> famUI
  cat -.-> cron
  pot -.-> cron
  ideam -.-> cron
  ung -.-> cron
  sis -.-> risk
  alert --> famUI
```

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
| **MVP L1** | PWA: limpieza + mapa polígonos + QVAC×3 actores + cron/rescore | Ver [`MVP_L1.md`](MVP_L1.md) |
| **L2 producto** | App nativa | Después de L1 demoable |
| **Escala** | Overlays GIS reales, SISBÉN agregado, UNGRD | Pitch + post-hack |

Detalle de artefactos: [`CAPAS_DATOS.md`](CAPAS_DATOS.md).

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
