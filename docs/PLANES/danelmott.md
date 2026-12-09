# Plan individual — @danelmott

**Rol:** **QVAC** + soluciones de datos por capa + investigación de datos abiertos  
**Pair data:** @drave18

## Objetivo

1. Toda la inferencia de IA del producto vía **QVAC** (Fabric/SDK), sin APIs cloud.  
2. Dejar claro qué se puede hacer **a nivel de datos en cada capa**.  
3. Documentar el puente a datos oficiales de Barranquilla.

## Tareas QVAC (prioridad)

1. Cliente server-side al endpoint Fabric del evento (token en `.env`, nunca en frontend)
2. Prompts versionados en `prompts/`:
   - `chat_mapa.md` — gestión de riesgo: qué prevenir / qué hacer según selección del mapa
   - `campo_intervencion.md` — funcionario en visita
   - (opcional) `familia_explicacion.md` — lenguaje claro
3. Tool-calling: filtrar zona, listar críticos, leer medida del plan (el ranking lo da el CSV de drave, no el LLM)
4. Integración con hooks/API que consuma `apps/web`

## Tareas datos / investigación

1. Completar y mantener [`CAPAS_DATOS.md`](../CAPAS_DATOS.md)
2. Avanzar checklist de [`INVESTIGACION_DATOS.md`](../INVESTIGACION_DATOS.md) (GIS amenazas, catastro, IDEAM, CRS)
3. QA de limpieza con drave (tests de los errores intencionales)
4. Aportar al [`PLAN_INTEGRAL.md`](../PLAN_INTEGRAL.md) / [`INTEGRACION.md`](../INTEGRACION.md)

## Definition of done

- [ ] Demo de chat o ficha campo respondiendo con contexto real del derived
- [ ] Cero llamadas a OpenAI/Anthropic/OpenRouter
- [ ] Investigación con al menos una capa oficial BQ consultada y citada
- [ ] Prompts en repo

## Issues

Labels `qvac`, `data`, `docs` asignadas a ti.
