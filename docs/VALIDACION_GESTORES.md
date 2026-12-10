# Validación con gestores / contexto Barranquilla

**Owner:** @Jgmaza (issue #29)  
**Fecha captura:** 2026-12-09  
**Estado:** hipótesis + hallazgos de conversación; **cierre operativo** con inventario del worker en [`INFORME_DATOS_WORKER.md`](./INFORME_DATOS_WORKER.md) (2026-12-10)

## 1. Cómo actúan hoy (lo que te dijeron)

Gestión del riesgo le cuenta a la Alcaldía **cómo abordar un riesgo ya planeado**.  
El pitch que les resuena no es “otro mapa”, sino:

> **¿Sale mejor prevenir?** ¿Qué problemas de aquí a 1–2 años (p. ej. 2027) podemos evitar y **cuánta plata / impacto social-ambiental** nos ahorramos?

Números que quieren ver:

- Familias afectadas (históricas y proyectadas)
- Costo de reubicar vs mitigar vs no hacer nada
- Impacto social y ambiental
- **Costo de oportunidad** de prevenir con la app

## 2. Entidades mencionadas (mapa de actores de dato)

| Entidad | Para qué en prevención | ¿Dato abierto / API probable en 2 días? | Capa |
|---------|------------------------|------------------------------------------|------|
| **POT** (Planeación BQ) | Amenazas, usos, ordenamiento | Parcial (GeoOpenData / ArcGIS) | L1 overlay / L5 |
| **IDEAM** | Lluvia, umbrales, clima | Parcial (DHIME / datos.gov / series) | **Cron P0** |
| **IGAC** | Catastro / territorio | Difícil en 2 días (convenios) | L5 / pitch |
| **INVEMAR** | Costa, ecosistemas, cobertura | Más investigación | L5 |
| **Bomberos (+ drones)** | Incendio cobertura vegetal, respuesta | Operativo; no API típica | Pitch / campo |
| **C5 (ref. Bogotá)** | Centro de comando/control | En BQ: buscar equivalente (centro monitoreo / NUSE / gestión del riesgo) | Pitch integración |
| **Cruz Roja** | Atención, albergues, canales | Canales / protocolos | Familias QVAC |
| **CRA** | Ambiental regional Atlántico | Capas / reportes | L5 / pitch |
| **Restitución de tierras** | Conflicto predial / reasentamiento | Sensible; no MVP | Fuera MVP |
| **ANLA** | Licencias / impacto ambiental | Lento / documental | Pitch |
| **Corpomag** | Corp. Magdalena (si aplica cuenca) | Verificar jurisdicción | Research |
| **DIMAR** | Marítimo / costa | Específico costa | L5 |
| **Entidades que pagan post-desastre** | Deficit, seguros, fondos, UNGRD, etc. | Cifras agregadas / estudios | **Pitch costo oportunidad** |

Regla MVP: el prototipo corre con **sample**. Estas entidades fundamentan el **plan integral** y el cron/prioridades; no bloquean la demo.

## 3. Respuesta a Q3 (popup del polígono) — propuesta cerrada

Como “no sabías cuáles 3”, la validación propone **estos 3** porque conectan con lo que les gusta oír y existen (o se derivan) en el sample:

| # | Campo en popup | Por qué le importa al gestor | Fuente MVP |
|---|----------------|------------------------------|------------|
| 1 | **Nivel de riesgo + # familias/personas vulnerables** (menores 5, adultos mayores, discapacidad) | Impacto social inmediato | `riesgo_inmuebles` + agregados zona |
| 2 | **Medida del plan + orden** (mitigar / reubicar / vigilar / comunicar) | Cómo abordar el riesgo planeado | `plan_zonas` |
| 3 | **Costo de oportunidad (estimación)** mitigar vs reubicar vs no actuar | “¿Sale mejor prevenir?” | `costos_referencia.csv` × n_inmuebles del plan |

Opcional 4º (bonus): umbral lluvia / alerta IDEAM o sample lluvia.

## 4. Flujo ganador — viabilidad técnica

```text
Datos (sample → luego IDEAM/POT/…)
  → limpieza
  → fórmula ponderada EXPLICABLE + score 0–100
  → plan por zona + costos estimados
  → QVAC interpreta score+plan+contexto “fresco” (lluvia/alertas)
  → mensajes por actor (prevenir / actuar / canales)
```

| Pieza | ¿Viable en MVP L1? | Quién | Nota |
|-------|--------------------|------|------|
| Limpieza + fórmula + score | **Sí** | @Drave18 | Obligatorio del reto; no black-box |
| Plan + meta reducción | **Sí** | @Drave18 | Recalcular “si se mitiga/reubica” |
| Costos / oportunidad | **Sí (aprox.)** | Drave + José | Sample `costos_referencia`; pitch con cifras citadas |
| Cron “tiempo casi real” | **Sí parcial** | @danelmott | Empezar IDEAM/lluvia sample; no todas las entidades tienen API |
| QVAC interpretativa | **Sí** | @danelmott (Fabric) | Compara score/plan vs señal fresca; no inventa el ranking |
| Entrenar “modelo oficial” | **Visión** | Pitch | En L1: **recalcular/reentrenar pipeline**; “oficial” = roadmap post-hack |

### Qué puede alimentar “tiempo real” de verdad (mitigar inundación / deslizamiento / cobertura vegetal)

| Amenaza | Señal útil periódica | Realismo 2 días |
|---------|----------------------|-----------------|
| Inundación | Lluvia mm/h vs umbral zona; crecidas si hay | Sample lluvia + IDEAM research |
| Deslizamiento | Lluvia acumulada + pendiente/eventos | Proxy lluvia + eventos históricos sample |
| Cobertura vegetal / incendio | Temporada seca, alertas bomberos | Más débil en open data; QVAC + protocolo canales |

## 5. Tesis de pitch actualizada (costo de oportunidad)

Ver también `PITCH_PROMESA.md`.

**Gancho:** prevenir sale más barato que pagar el desastre.  
**Demo:** zona crítica → familias expuestas → costo reubicar/mitigar → QVAC recomienda prevenir/actuar/canales.  
**Cierre:** el mismo motor se re-alimenta con POT/IDEAM/IGAC/… hacia un modelo institucional.

## 6. Pendiente post-demo (no bloquea #29)

Mentoría formal con entidad sigue abierta como investigación; el contrato de datos P0 del MVP ya está fijado por el worker (IDEAM lluvia + UNGRD histórico). Residual:

- [ ] Confirmar los 3 campos del popup con mentor del evento
- [ ] Una cifra local de costo reubicación / afectación (aunque sea orden de magnitud citado)
- [ ] Equivalente “C5” en Barranquilla (nombre real del centro de monitoreo)
- [ ] Qué canal oficial quieren que la app recomiende primero a familias
