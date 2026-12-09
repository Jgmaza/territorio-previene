# Flujo MVP L1 (diseño José)

**Foto cuaderno:** [`ux/flujo-mvp-jose.jpg`](ux/flujo-mvp-jose.jpg)  
**Diagrama limpio (generado):** [`ux/flujo-mvp-territorio-previene.jpg`](ux/flujo-mvp-territorio-previene.jpg)  
**Skill del agente:** [`.cursor/skills/territorio-mvp-flow/SKILL.md`](../.cursor/skills/territorio-mvp-flow/SKILL.md)

Specs: [`MVP_L1.md`](MVP_L1.md) · APIs: [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md)

![Flujo MVP Territorio Previene](ux/flujo-mvp-territorio-previene.jpg)

## Diagrama (transcripción del diseño)

```mermaid
flowchart LR
  subgraph amenazas [Amenazas_entidades]
    e1[Entidad_deslizamiento]
    e2[Entidad_inundacion]
    e3[Entidad_cobertura_vegetal]
  end
  sample[Sample]
  cleanTrain[Limpieza_y_entrenamiento]
  qvac[QVAC_Modelo_LLM]
  cron[Worker_cron]
  back[Back_auth_roles]
  front[Front_PWA]
  admin[Admin_mapa_riesgos_costos_PDF]
  func[Funcionario_asistencia_QVAC_SDK]
  fam[Familias_consulta_push_PDF]

  sample --> cleanTrain --> qvac
  e1 --> qvac
  e2 --> qvac
  e3 --> qvac
  e1 --> cron
  e2 --> cron
  e3 --> cron
  cron --> back
  qvac --> back
  back --> front
  front --> admin
  front --> func
  front --> fam
```

## Lectura del flujo

1. **Entrada:** sample del reto + datos de entidades por amenaza (deslizamiento, inundación, cobertura vegetal).
2. **Limpieza + entrenamiento** del score/plan; **QVAC** es el **modelo LLM interpretativo** (no sustituye la fórmula explicable).
3. **Worker/cron** consulta entidades en el tiempo y alimenta el **back**.
4. **Back** concentra auth/roles y sirve al **front** (PWA / app web).
5. **Front por rol:**
   - **Admin (gestión de riesgo):** mapa, riesgos, costos → export **PDF**
   - **Funcionario:** asistencia en terreno + **QVAC por SDK** (modo campo)
   - **Familias:** consulta de riesgos + **noti/push** → **PDF** ficha

## Mapa a issues

| Pieza del dibujo | Issue(s) |
|------------------|----------|
| Sample → limpieza | #19 Drave |
| Entrenamiento / score / plan / rescore | #17 #20 Drave |
| Entidades por amenaza + qué consultar | #15 #18 Danel, #29 José |
| Worker/cron → back | #21 Danel |
| QVAC Modelo LLM | #22 Danel (Fabric hoy; SDK campo en roadmap del dibujo) |
| Front PWA + roles | #24 José |
| UX mapa / 3 roles | #23 Turriago |
| Admin mapa/riesgos/costos/PDF | #24 + nueva #37 |
| Funcionario asistencia + QVAC SDK | #22 + nueva #38 |
| Familias consulta + push + PDF | #16 + nueva #39 |
| Auth roles app web | nueva #40 |
| Docs plan integral amarrado al flujo | #25 |

## Gap vs código actual (`apps/web`)

| Ya hay | Falta para igualar el dibujo |
|--------|------------------------------|
| Mapa + modos prevención/campo/familias | Auth roles reales |
| Panel costos en plan zona | PDF admin / PDF familia |
| `/api/qvac` Fabric + fallback | QVAC SDK on-device para funcionario |
| Bootstrap derived | Cron entidades → back |
| | Push notifications familias |

## Cron (sin cambio de prioridad P0)

```text
cada 30–60 min: IDEAM / señales por amenaza → back
cada 24 h: UNGRD familias/costos → KPIs admin
```
