# Flujo MVP L1 (diseño José — corregido)

**Foto cuaderno:** [`ux/flujo-mvp-jose.jpg`](ux/flujo-mvp-jose.jpg)  
**Diagrama limpio:** [`ux/flujo-mvp-territorio-previene.jpg`](ux/flujo-mvp-territorio-previene.jpg)  
**Skill:** [`.cursor/skills/territorio-mvp-flow/SKILL.md`](../.cursor/skills/territorio-mvp-flow/SKILL.md)  
**APIs:** [`DATOS_ONLINE_API.md`](DATOS_ONLINE_API.md)

![Flujo MVP Territorio Previene](ux/flujo-mvp-territorio-previene.jpg)

## Corrección de lectura

En el cuaderno, los círculos vacíos **«Entidad»** no son los tipos de amenaza.

| En el dibujo | Significa |
|--------------|-----------|
| Círculos **Entidad** (vacíos) | **Fuentes de datos en vivo** (investigación API) que el **worker/cron** consulta porque **sí necesitan actualizarse en tiempo casi real** |
| Notas deslizamiento / inundación / cobertura vegetal | **Contexto de amenaza** del reto (para qué sirve la señal), no el nombre de la fuente |
| Sample → limpieza / entrenamiento → QVAC | Pipeline offline/batch del score + LLM interpretativo |
| Worker/cron → back | **Única vía de entradas vivas** al sistema |

## Qué entra al worker (solo lo vivo)

Regla: **si no hace falta refrescar seguido, no va al cron.**

| Fuente | ¿Worker vivo? | Por qué | Amenaza que informa |
|--------|---------------|---------|---------------------|
| **IDEAM precipitación** (`s54a-sgyg`) | **Sí — P0** | mm cada 10 min publicados en lote diario (~1 día de retraso); umbral zona | Inundación + deslizamiento |
| UNGRD `2343-nuqp` (2025) y `4fd8-ptcr` (2019) | No (un dataset por año / pitch) | Histórico familias/costos; no streaming | Contexto post-evento / costo oportunidad |
| GIS amenazas BQ / POT / catastro | No | Capas **estáticas**; cache/overlay mapa | Máscara espacial |
| INVEMAR manglares | No | Capa estática cobertura | Contexto cobertura vegetal |
| Bomberos / Cruz Roja / C5-like | No | Sin API viva; canales QVAC familias | Respuesta humana |

**MVP worker = IDEAM (y más adelante solo otras señales verdaderamente vivas).**  
El resto alimenta sample/entrenamiento, mapa o pitch — no el cron en vivo.

## Diagrama lógico

```mermaid
flowchart LR
  sample[Sample]
  clean[Limpieza_entrenamiento]
  qvac[QVAC_LLM]
  ideam[IDEAM_lluvia_vivo]
  cron[Worker_cron]
  back[Back_auth_roles]
  front[Front_PWA]
  admin[Admin]
  func[Funcionario]
  fam[Familias]

  sample --> clean --> qvac --> back
  ideam -->|"solo señales que cambian en vivo"| cron --> back
  back --> front
  front --> admin
  front --> func
  front --> fam
```

Amenazas del dominio (contexto, no nodos de ingesta viva): deslizamiento · inundación · cobertura vegetal.

## Front (sin cambio)

- **Admin:** mapa, riesgos, costos → PDF  
- **Funcionario:** asistencia + QVAC Fabric (score+worker) / SDK (voz, visor, poca red)  
- **Familias:** consulta + push → PDF  

## Issues

| Pieza | Issue |
|-------|-------|
| Fuentes vivas del worker | #15 (acotar a tiempo real) |
| Worker/cron → back | #21 |
| Sample limpieza / score | #19 #20 |
| QVAC LLM | #22 #38 |
| Front / roles / PDF / push | #24 #37 #39 #40 |
