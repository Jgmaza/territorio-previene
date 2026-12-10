# Landing ciudadana (#87)

**Epic:** [#86](https://github.com/Jgmaza/territorio-previene/issues/86) · **Issue:** [#87](https://github.com/Jgmaza/territorio-previene/issues/87) · Código: `apps/web/components/LandingCiudadana.tsx`, `apps/web/lib/landingStats.ts`, `GET /api/landing`

Primera pantalla de la PWA. La ciudadanía **se queda aquí** y consulta por **cédula del dueño del inmueble**
(sin crear usuario). Solo **monitoreo (riesgo)** y **funcionario (campo)** pasan a `/app` con **un solo login**
institucional (#112): el código decide el rol. CTA primario = **Consultar mi barrio** (`#consulta`); 
**Acceso institucional** → `/app`. No hay selector de tres tarjetas de login.

## Wireframe

Escritorio (1440). En móvil las dos columnas de cada bloque se apilan en el mismo orden.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Territorio Previene                                 [Acceso institucional]│
├──────────────────────────────────────────────────────────────────────────┤
│ Saber a tiempo que tu casa está        ┌──────────────────────────────┐   │
│ en riesgo cambia lo que pasa           │  ▶  video 16:9               │   │
│ después.                               │  (placeholder si no hay URL) │   │
│ Consulta si tu barrio…                 └──────────────────────────────┘   │
│ [Consultar mi zona] [Hablar con QVAC]                                     │
├──────────────────────────────────────────────────────────────────────────┤
│ Lo que ya pasó en Atlántico     │ Prevenir cuesta N veces menos que       │
│ (histórico UNGRD, frase con     │ reconstruir                             │
│  cifras + fuente)               │ Prevenir con el plan   ███░░░░░░  $X    │
│                                 │ Reponer si no se actúa █████████  $Y    │
│                                 │ nota: modelo, fórmula y supuestos       │
├──────────────────────────────────────────────────────────────────────────┤
│ Consulta tu riesgo              │ ┌ resultado ─────────────────────────┐  │
│ Cédula (opcional, no se envía)  │ │ nivel de la zona · 3 acciones ·    │  │
│ Barrio [select]                 │ │ canales verificados                │  │
│ [Ver el riesgo de mi zona]      │ │ [Preguntar a QVAC] [Ver mapa]      │  │
│                                 │ └────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────────┤
│ Pregúntale a QVAC               │ ┌ QvacDrawer (actor familias) ───────┐  │
│ qué hace y qué no               │ │ zona activa · chips · input         │  │
│                                 │ └────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────────┤
│ Ley 1581     [Acceso institucional → login]  solo riesgo + funcionario   │
└──────────────────────────────────────────────────────────────────────────┘
```

### Dos puertas en la misma pantalla

| Bloque | Quién | Sistema |
|--------|-------|---------|
| Consulta (cédula dueño inmueble) → `/qvac` | Familias / ciudadanía | Sin auth (`POST /api/ciudadano/validar`); resumen en landing + CTA **«Preguntar a QVAC sobre mi zona»** que abre la página ciudadana dedicada `/qvac` con **loading contundente**, chat QVAC `familias` multi-turno y canales verificados. **Sin sidebar ni chrome de sesión** (#101 @Drave18) |
| Acceso institucional → login | Monitoreo y Campo | Auth / usuarios; luego shell #88 |

## Cifras: fuente y fórmula

Ninguna cifra está escrita en la UI: todas salen de `GET /api/landing` → `statsLanding(meta, ungrd)`. Si una
fuente falta, su bloque muestra un estado vacío en vez de un número.

| Cifra en pantalla | Fuente | Cálculo |
|---|---|---|
| Emergencias, personas, familias, viviendas averiadas, fallecidos | `ungrd_atlantico.json` (worker) o `ungrd_agregado` en BD | `agregados.total.*` |
| Años del histórico | mismo archivo | claves de `agregados.por_anio` |
| Prevenir con el plan | `score_meta.json` → `indicadores.costo_plan_cop` | reubicar + mitigar + visitas (ver `docs/MODELO_RIESGO.md` §Costos) |
| Reponer si no se actúa | `indicadores.costo_no_actuar_cop` | críticos + altos × 135 M (techo, no predicción) |
| "N veces menos" | ambos | `costo_no_actuar / costo_plan`, 1 decimal |
| Ahorro de la alcaldía | ambos | `costo_no_actuar − costo_plan` |
| Personas que salen de crítico | `indicadores.personas_por_nivel.critico` | `criticos_despues = 0` en el plan actual |
| Niños, adultos mayores y personas con discapacidad | `indicadores.meta_reduccion_vulnerables.total` | — |

UNGRD no publica cuánto se gastó en cada emergencia, así que el histórico se muestra en impacto (personas,
viviendas) y no en pesos. El dinero sale solo de la proyección del modelo, y la nota al pie dice que los costos
unitarios son de referencia y que el escenario sin plan es un techo.

## Privacidad (Ley 1581)

- La cédula se valida en el navegador (6–10 dígitos) y **no se envía ni se guarda**; se borra del campo al
  consultar. La verificación real del predio por cédula es #68.
- El resultado es por **zona**, a partir del barrio: nivel, acciones y canales (`FamiliasPanel`). No muestra
  inmuebles, hogares ni costos de la zona.
- El chat usa el actor `familias`: el servidor solo le pasa agregados de la zona y canales verificados.

## Estados vacíos

| Caso | Qué se ve |
|---|---|
| Sin `NEXT_PUBLIC_LANDING_VIDEO_URL` o el video falla | bloque verde con "El video de dos minutos llega pronto" |
| `/api/landing` falla | "No pudimos cargar las cifras. Recarga la página…" |
| Falta una de las dos fuentes | el bloque dice que esa cifra aún no está cargada/calculada |
| Datos de barrios cargando | select deshabilitado con "Cargando barrios…" |
| Sin consulta aún | panel "Aquí verás el resultado" |
| Fabric caído | `QvacDrawer` responde con el respaldo local y lo marca como "Respaldo local" |

## Video

Configurar `NEXT_PUBLIC_LANDING_VIDEO_URL` (URL pública de un mp4/webm) en `.env.local` o en Vercel.
