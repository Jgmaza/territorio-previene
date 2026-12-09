# Flujo MVP L1 + gap

**Spec producto:** [`MVP_L1.md`](MVP_L1.md)  
**APIs online:** [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md)  
**Pitch:** [`PITCH_PROMESA.md`](PITCH_PROMESA.md)

## Estado

Docs + sample listos. Código de producto en `apps/web` (PWA). Pipeline `data/clean` + `data/derived` lo completa @Drave18; mientras tanto la PWA usa sample + mock derived.

## Flujo end-to-end

```mermaid
flowchart TB
  subgraph sources [Fuentes]
    sample[Sample_reto]
    ideam[IDEAM_lluvia_API]
    ungrd[UNGRD_eventos_API]
  end
  subgraph pipeline [Pipeline_datos]
    clean[Limpieza]
    score[Formula_score_0_100]
    plan[Plan_zonas_y_costos]
    rescore[Rescore_retrain]
  end
  subgraph store [Artefactos]
    cleanOut[data_clean]
    derived[data_derived]
    alerts[alertas_lluvia]
  end
  subgraph pwa [PWA_Next]
    map[Mapa_poligonos_Leaflet]
    modeR[Modo_prevencion]
    modeC[Modo_campo]
    modeF[Modo_familias]
    apiQ[API_route_QVAC]
  end
  subgraph qvac [QVAC_Fabric]
    qPrev[Prevenir]
    qAct[Actuar]
    qCan[Canales]
  end
  sample --> clean
  ideam --> alerts
  ungrd --> derived
  clean --> cleanOut --> score --> plan --> derived
  alerts --> rescore --> score
  derived --> map
  map --> modeR
  map --> modeC
  map --> modeF
  modeR --> apiQ --> qPrev
  modeC --> apiQ --> qAct
  modeF --> apiQ --> qCan
  derived --> apiQ
  alerts --> apiQ
```

## Flujo demo 5 min

```mermaid
sequenceDiagram
  participant G as Gestor
  participant PWA as PWA_mapa
  participant D as Derived
  participant Q as QVAC_Fabric
  participant C as Campo
  participant F as Familia
  G->>PWA: Abre mapa zonas
  PWA->>D: Lee scores y plan_zonas
  PWA-->>G: Popup nivel familias medida costo
  G->>PWA: Pide que prevenir
  PWA->>Q: Contexto zona plus plan
  Q-->>G: Recomendacion prevenir
  C->>PWA: Modo campo ficha
  PWA->>Q: Contexto visita
  Q-->>C: Que actuar
  F->>PWA: Consulta zona
  PWA->>Q: Alerta plus canales
  Q-->>F: Canales oficiales
```

## Cron

```text
cada 30–60 min: IDEAM s54a-sgyg → alertas_lluvia → (opcional) rescore
cada 24 h:     UNGRD 4fd8-ptcr → KPIs familias/costos para pitch
```

## Checklist gap

| Bloque | DoD | Owner | Estado |
|--------|-----|-------|--------|
| Limpieza | `data/clean/*` | Drave #19 | Pendiente equipo |
| Score+plan | `riesgo_inmuebles` + `plan_zonas` | Drave #20 | Pendiente / mock en PWA |
| Mapa + popup×3 | Polígonos + puntos | José #24 | En `apps/web` |
| QVAC×3 | Fabric API route | José stub + Danel #22 | `/api/qvac` |
| PWA | Manifest instalable | José #24 | En `apps/web` |
| Cron | IDEAM job | Danel #21 | Pendiente equipo |
| Pitch docs | Costo oportunidad | José | Docs listos |

## Popup×3 (gestor)

1. Nivel de riesgo + # familias/vulnerables  
2. Medida del plan + orden  
3. Costo mitigar vs reubicar vs no actuar  

## Cómo correr la PWA

Ver [`apps/web/README.md`](../apps/web/README.md) y [`docs/GUION_DEMO.md`](GUION_DEMO.md).
