# Plan individual — @turriago

**Rol:** UX en `.pen` — mapa y flujos por capa  
**Consumidores:** @Jgmaza (implementación web/PWA)

## Objetivo

Diseñar la experiencia del **mapa** y las tres superficies de usuario de forma que cada capa MVP tenga UI clara antes o en paralelo al código.

## Entregables `.pen`

1. **L1 — Web prevención**
   - Mapa con zonas + puntos por nivel de riesgo
   - Leyenda, filtros (localidad, barrio, zona, tipo amenaza)
   - Drawer/detalle inmueble (factores del score)
   - Panel plan por zona (medida, orden, meta)
2. **L2 — PWA campo**
   - Lista de visitas / priorizados
   - Ficha de inmueble
   - Panel asistente IA (espacio para respuestas QVAC)
3. **L3 — Consulta familias**
   - Búsqueda simple
   - Nivel + por qué + qué hacer
   - Tonos claros, poca jerga

## Criterios

- Legible para funcionario no técnico
- Colores de nivel consistentes (crítico → bajo)
- Estados: vacío, carga, error, detalle
- Mobile-first en L2/L3; desktop-first en L1
- Export / notas en `docs/ux/` para handoff

## Definition of done

- [ ] Archivos `.pen` (o enlace) referenciados en `docs/ux/README.md`
- [ ] Spec de colores y breakpoints
- [ ] Recorrido demo alineado al pitch (mapa → plan → campo → familia)

## Issues

Labels `ux` + `L1`/`L2`/`L3` asignadas a ti.
