# Monitoreo: mapa, tabla de riesgos, chat y costos (#89)

**Epic:** [#86](https://github.com/Jgmaza/territorio-previene/issues/86) · **Issue:** [#89](https://github.com/Jgmaza/territorio-previene/issues/89) · Código: `apps/web/components/L1Shell.tsx`, `L1Views.tsx` (`L1PrevencionView`, `DetalleZona`), `MapView.tsx`, `lib/senales.ts`, `GET /api/senales`

## Wireframe (escritorio, pestaña Prevención)

```
┌─────────┬───────────────────────────────────────────────┬──────────────────────┐
│ sidebar │ Monitoreo   Mapa · Prevención · Alertas  [QVAC]│                      │
│ (#88)   ├───────────────────────────────────────────────┤  Detalle de la zona   │
│         │  MAPA: polígonos + badges de alerta            │  activa:             │
│         │   ● 9   ● 5   [ZI-01 · 10 críticos]  ● 3        │  predio prioritario, │
│         │  (zona activa resaltada y con etiqueta)        │  score, medida,      │
│         ├───────────────────────────────────────────────┤  meta, señal,        │
│         │ buscar · Todos · Críticos · Mitigación · Vig.  │  plan vs emergencia  │
│         │ Orden│Zona│Nivel·score│Medida│Plan│No actuar│Señal│                      │
│         │  1   │ZI-01│Crítico 34,5│Reubicar│$1.282,8M│$4.590M│Lluvia normal│ [Explicar con QVAC]│
│         │  2   │ ...                                    │  ↓ abre QVAC aquí    │
└─────────┴───────────────────────────────────────────────┴──────────────────────┘
```

- **Click en una fila** (o Enter con el foco en ella) → la zona queda activa: se resalta en el mapa, el panel
  derecho muestra su detalle y **Explicar esta zona con QVAC** abre el chat (`actor: prevencion`) con el
  contexto de esa zona. Si el chat ya está abierto, cambiar de fila lo reinicia con la zona nueva.
- **Click en un badge o polígono del mapa** → la misma zona queda activa en la tabla.
- En móvil la tabla pasa a tarjetas y el mapa queda en su pestaña, como antes.

## Contrato de columnas

Todas salen de campos reales del score; ninguna se calcula en la UI salvo el nivel en palabras.

| Columna | Campo | Fuente |
|---|---|---|
| Orden | `orden` | `plan_zonas.csv` (`ponderado-v1`) |
| Zona | `id_zona`, `tipo_amenaza` | `plan_zonas.csv` |
| Nivel · score | `nivelZona()` sobre `n_criticos` / `puntaje_promedio`; debajo `puntaje_promedio` y `n_criticos` | `plan_zonas.csv` |
| Medida | `medida` | `plan_zonas.csv` |
| Costo plan | `costo_plan_cop` (reubicar + mitigar + visitas) | `plan_zonas.csv` |
| No actuar | `costo_no_actuar_cop` (críticos + altos × 135 M; techo, no predicción) | `plan_zonas.csv` |
| Señal | `estado` de lluvia vs umbral + nº de `incidente_potencial` vigentes | `lluvia_zonas.json` del worker / tabla `incidente_potencial` (solo con BD) |

El pie de la tabla dice si la lluvia es en tiempo real o con cuántas horas de retraso (`retraso_horas`).

## Señal y badges

| Nivel | Cuándo | Badge en mapa |
|---|---|---|
| Alerta | lluvia `sobre_umbral` o algún incidente vigente | rojo, "Lluvia" / "Incidente" |
| — | zona con críticos en el plan (sin señal en alerta) | rojo con el número de críticos |
| Vigilancia | lluvia ≥ 70 % del umbral | ámbar |
| Normal / sin dato | resto | sin badge |

La zona activa muestra la etiqueta completa ("ZI-01 · 10 críticos"); las demás, un punto con el número para no
tapar el mapa.

## Privacidad

`/api/senales` solo devuelve agregados por zona y exige sesión institucional. La vista no muestra nombres,
documentos ni composición nominal de hogares: el predio prioritario aparece por su ID, barrio y localidad.
