# Reto combinado — Ceiba (Territorio Previene) + QVAC

**Hackatón:** Tether Caribe Hack 2026 / Territorios Inteligentes  
**Reto oficial:** Territorio Previene (Prevención del Riesgo)  
**Producto / marca:** Ceiba  
**Estado:** MVP L1 demoable en `dev` (corte 2026-12-10). Pendiente: release/URL + pitch + doc integración. Capa 2 tras go de demo.

## Enunciado base (reto Territorio Previene)

¿Cómo usar datos de amenaza, inmuebles y hogares para que el equipo de prevención construya un **plan por zona** que defina qué inmuebles intervenir, con qué medida (**mitigar, reubicar, vigilar o comunicar**) y en qué orden, **antes** del desastre?

Amenazas del sample: inundación por desbordamiento, deslizamiento, incendio de cobertura vegetal.

Marco: Ley 1523 de 2012 — riesgo = amenaza × exposición × vulnerabilidad.

## Obligatorio

- Cargar y limpiar el sample
- Mapa interactivo (zonas + inmuebles por nivel de riesgo)
- Modelo **explicable** → puntaje 0–100 + nivel
- Lista priorizada con filtros
- Explicación por inmueble
- Plan de prevención por zona (medida, orden, justificación, meta de reducción)
- Indicadores vulnerables (menores 5, adultos mayores, discapacidad en crítico)

## QVAC (track Tether)

- IA **100% local** (QVAC SDK o Fabric / endpoint del evento)
- Prohibido APIs de inferencia cloud (OpenAI, Anthropic, OpenRouter, …)
- Problema de impacto para Barranquilla / servicios públicos digitales
- Owner técnico en este repo: **@danelmott**

En este producto QVAC **no reemplaza** el modelo de riesgo. Asiste a:

1. Gestión de riesgo: conversación sobre el mapa (qué prevenir / qué hacer)
2. Campo: cómo atender una visita alineada al plan
3. Familias: explicación en lenguaje claro

## Usuarios

1. Equipo de prevención del riesgo  
2. Funcionarios de campo  
3. Familias en zona de amenaza  

## Entregables

1. Prototipo funcional (URL o local)
2. Modelo + CSV resultados
3. Plan por zona + meta de reducción
4. Doc integración ≤3 páginas ([`INTEGRACION.md`](INTEGRACION.md) / [`PLAN_INTEGRAL.md`](PLAN_INTEGRAL.md))
5. Pitch 5 + 5 min

## Fuentes / lineamientos (en esta carpeta)

- Markdown (trabajo diario): [`LINEAMIENTOS_TERRITORIO_PREVIENE.md`](LINEAMIENTOS_TERRITORIO_PREVIENE.md) · [`LINEAMIENTOS_QVAC.md`](LINEAMIENTOS_QVAC.md)
- Originales: `.docx` y `.pdf` en esta carpeta
- Índice: [`README.md`](README.md)
- Sample: `../data/raw/sample_datos_reto_prevencion/`
