# Campo mobile: mapa de atención, cola de visitas y hooks QVAC (#90)

**Epic:** [#86](https://github.com/Jgmaza/territorio-previene/issues/86) · **Issue:** [#90](https://github.com/Jgmaza/territorio-previene/issues/90) · Extiende [#38](https://github.com/Jgmaza/territorio-previene/issues/38) · Código: `apps/web/components/CampoShell.tsx`, `lib/colaCampo.ts`, `components/VisitaCampo.tsx`, `components/RiskPanel.tsx`

## Wireframes (móvil 390 × 844)

```
 Lista                      Mapa                       Visita
┌──────────────────────┐   ┌──────────────────────┐   ┌──────────────────────┐
│☰ Campo               │   │☰ Campo               │   │☰ Campo               │
│  217 por visitar·64 c│   │  [217 · Por visitar] │   │Siguiente: INM-00020 Ir│
├──────────────────────┤   │                      │   ├──────────────────────┤
│● Zona ZI-01: 10 crít.│   │   puntos = la cola   │   │Inmueble INM-00062    │
│ Por visitar│Crít│Visit│   │   con el filtro      │   │zona (sin costos)     │
│ [Por visitar][Crít]…  │   │   activo             │   │ficha + plan mejoram. │
│┌────────────────────┐│   │                      │   │Visita: Pend│Real│Sin │
││INM-00062  Sin visita││   │┌────────────────────┐│   │checklist por amenaza │
││Crítico 63,6 · zona 1││   ││INM-00062 [Abrir    ││   │fotos · [Analizar daño│
││· 6 vulnerables      ││   ││          visita]   ││   │   con QVAC · Capa 2] │
│└────────────────────┘│   │└────────────────────┘│   │notas (sin PII)       │
│ …                    │   │                      │   │[Dictar con QVAC·Cap2]│
├──────────────────────┤   ├──────────────────────┤   │[¿Qué actuar…?] QVAC  │
│ Lista  Mapa  Visita  Alertas (barra inferior)    │   │[Descargar PDF]       │
└──────────────────────┘   └──────────────────────┘   └──────────────────────┘
```

Escritorio (≥ 1024 px): la pestaña activa (Lista, Mapa o Alertas) a la izquierda y la visita siempre a la
derecha. Alertas: tarjetas por zona con "Ver en mapa" y "Confirmar en terreno".

## Regla de priorización de la cola

`construirCola()` en `lib/colaCampo.ts` (probada en `tests/cola_campo.test.mjs`):

1. Solo inmuebles en nivel **crítico** o **alto** del score `ponderado-v1`.
2. **Por visitar** (pendiente o sin acceso) antes que los ya visitados.
3. **Orden de la zona** en el plan (`plan_zonas.orden`, 1 primero). Zona sin plan = al final.
4. Dentro de la zona, **críticos antes que altos**.
5. Más **personas vulnerables** (menores de 5 + adultos mayores + discapacidad) primero.
6. Mayor **puntaje** primero; empate por id para que el orden no salte.

Cada tarjeta muestra el porqué ("zona prioridad 1 · 6 vulnerables"). "Siguiente en la cola" salta al siguiente
predio por visitar.

## QVAC

- **¿Qué actuar en esta visita?** → `POST /api/qvac` con `actor: campo`, `id_inmueble` del predio abierto y la
  visita (estado, checklist, notas). El servidor arma el contexto sin costos.
- **Dictar notas con QVAC** (STT) y **Analizar daño en la foto con QVAC** (visor): botones reservados con la
  etiqueta *Capa 2*. Al tocarlos explican que corren con QVAC SDK en el teléfono y llegan en la fase SDK
  (`docs/QVAC_SDK_PLAN.md`). No se usa el dictado del navegador (Web Speech API) porque manda el audio a la nube
  del proveedor, y la regla del producto es QVAC o nada.

## Privacidad y costos

- Sin costos COP en ninguna parte de campo: `/api/plan` los quita a una sesión de campo y la ficha también los
  oculta en pantalla cuando el rol es campo (aunque la sesión sea de monitoreo o el modo desarrollo esté abierto).
- Notas y motivo de "sin acceso" piden explícitamente no escribir nombres ni documentos; las fotos, sin rostros.
- La visita se guarda en el dispositivo (`localStorage`), así que la cola sirve sin conexión.
