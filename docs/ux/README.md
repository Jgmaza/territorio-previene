# UX — diseño y flujos de interacción (MVP L1)


> **Nota:** los `.pen` de Pencil no van en git (GitGuardian marca `fileToken` como secreto). Quedan locales / Drive del equipo; ver `.gitignore` y `.gitguardian.yaml`.
**Owner:** @turriago · Issue [#23](https://github.com/Jgmaza/territorio-previene/issues/23) · Plan: `docs/PLANES/turriago.md`

Este documento describe **quién usa cada interfaz, qué información ve y cómo interactúa**. La información técnica (datos, modelo, integración) vive en los issues de datos y de la PWA.

## Referencia gráfica (MediAgent)

Theme de producto claro (canvas sage + CTA lime + hairlines) traído de MediAgent para actualizar la PWA sin tocar la semántica de riesgo/mapa:

→ [`referencia-mediagent/README.md`](referencia-mediagent/README.md)

## Flujo MVP (producto)

1. Foto cuaderno (origen): ![cuaderno](flujo-mvp-jose.jpg)
2. Diagrama limpio generado: ![diagrama](flujo-mvp-territorio-previene.jpg)

Transcripción + skill: [`../FLUJO_MVP.md`](../FLUJO_MVP.md) · [`.cursor/skills/territorio-mvp-flow`](../../.cursor/skills/territorio-mvp-flow/SKILL.md).

## Entregables `.pen` (3 actores, 3 interfaces)

| Actor | Interfaz | Archivo | Viewport |
|-------|----------|---------|----------|
| **Admin / Gestión (monitoreo)** (centro de mando y planeación) | Escritorio + Móvil PWA | [`L1_admin_gestion.pen`](L1_admin_gestion.pen) | 1440×850 + 390×844 |
| **Funcionario de campo** (inspección y cola de visitas) | Escritorio + Móvil PWA | [`L2_funcionario_campo.pen`](L2_funcionario_campo.pen) | 1440×850 + 390×844 (2 pantallas) |
| **Familias** (portal ciudadano de autoprotección) | Escritorio + Móvil PWA | [`L3_familias.pen`](L3_familias.pen) | 1440×850 + 390×844 |

> Las tres interfaces comparten paleta, tipografía y color por nivel, pero muestran información distinta según el rol. Capa 2 (app nativa) queda fuera de MVP L1.

## Lenguaje visual compartido

### Color por nivel de riesgo

| Nivel | Hex | Uso |
|-------|-----|-----|
| Crítico | `#DC2626` | Punto en mapa, badge, alerta |
| Alto | `#F97316` | Punto en mapa, badge |
| Medio | `#FACC15` | Punto en mapa, badge, aviso de visita |
| Bajo | `#22C55E` | Punto en mapa, checks completados |

### Tipo de amenaza (zonas)

| Tipo | Hex | Relleno | Notas |
|------|-----|---------|-------|
| Inundación | `#3B82F6` | 28% amenaza alta / 14% media | Zonas ZI-xx |
| Deslizamiento | `#A855F7` | 28% / 14% | Zonas ZD-xx |
| Incendio forestal | `#14B8A6` | 28% / 14% | Zonas ZF-xx |
| Cauces | `#0EA5E9` | Línea punteada | Referencia hidrológica |

### Base visual

- Fondo `#0F1115`, paneles `#181B22`, barra inferior `#13161C`.
- Texto principal `#F4F4F5`, secundario `#A1A1AA`, acento `#3B82F6`.
- Tipografía Inter. Diseño **mobile-first** para campo y familias.

---

## Flujos de interacción por actor

> Navegación entre los tres destinos (sidebar / drawer, quién ve qué): [`navegacion.md`](navegacion.md) (#88).

### 1. Equipo de prevención de riesgo (escritorio)

**Objetivo:** priorizar dónde prevenir y ver qué plan aplicar por zona.

1. **Entra al centro de mando** y ve el mapa con las zonas de amenaza y los puntos de inmuebles coloreados por nivel.
2. **Filtra** por tipo de amenaza (inundación, deslizamiento, incendio), por nivel (crítico, alto, medio, bajo) o por estado de visita.
3. **Selecciona una zona** (polígono). El panel lateral muestra su índice, la amenaza física, la vulnerabilidad estructural y social, y cuántos inmuebles no tienen visita técnica.
4. **Abre el detalle de un inmueble** (punto) para ver dirección, estado estructural, eventos previos y personas del hogar (agregadas).
5. **Revisa el plan de la zona** (medida y orden), que se alimenta de `plan_zonas` cuando esté publicado.

**Pantallas:** `L1_admin_gestion.pen` (escritorio y móvil PWA).

Tabla de riesgos con costos y señales, mapa con badges y chat por zona: [`monitoreo.md`](monitoreo.md) (#89).

### 2. Funcionario de campo (móvil PWA)

**Objetivo:** hacer la visita técnica rápido y dejar un registro útil sin datos personales.

1. **Abre la app en el celular** y ve el mapa con su zona y los predios pendientes de visita (etiqueta de "sin visita técnica").
2. **Toca un predio** y lee la tarjeta: dirección, nivel de riesgo, motivo principal y medida de la zona.
3. **Lee la recomendación QVAC** ("qué actuar"): tres o cuatro acciones concretas para la visita.
4. **Abre el checklist** y marca cada punto (estado estructural, drenaje o cauce, socialización de la medida, evidencia).
5. **Escribe una observación** breve y **guarda la visita**. El reporte no incluye nombres ni teléfonos.

**Pantallas:** `L2_funcionario_campo.pen` (escritorio, mapa de visita y checklist/reporte).

Superficie móvil actual (Lista · Mapa · Visita · Alertas), regla de la cola y hooks QVAC de capa 2: [`campo.md`](campo.md) (#90).

### 3. Familias en zonas de riesgo (móvil PWA)

> Entrada actual de la PWA: [landing ciudadana](landing_ciudadana.md) (#87), con video, cifras de pitch, consulta por barrio/cédula y chat QVAC.

**Objetivo:** entender el riesgo de su casa o barrio, saber qué hacer y a qué canal oficial acudir.

1. **Abre el portal** y busca su barrio o código de inmueble. No necesita registrarse.
2. **Ve la alerta** en lenguaje simple: nivel de riesgo, tipo de amenaza y qué significa para su zona.
3. **Lee tres acciones de preparación** (mochila con documentos, ruta segura, drenajes despejados).
4. **Toca un canal oficial** (Línea 123 / NUSE, Defensa Civil o Bomberos, Alcaldía / OGRD, puntos de encuentro) para llamar o abrir la información.
5. **Instala la PWA** desde la barra inferior para tenerla a mano.

**Pantallas:** `L3_familias.pen` (escritorio y móvil PWA).

**Privacidad:** la consulta es anónima. No se muestran datos de vecinos ni composición nominal de hogares (Ley 1581).

---

## Notas de datos (para referencia)

- El nivel mostrado en los diseños es ilustrativo. El valor oficial sale de `data/derived/riesgo_inmuebles.csv` (issue #20).
- Los polígonos y flags de visita (`nunca_visitado`, `nueva_sin_visita`) provienen de `data/clean/`.
- Los canales de la vista de familias siguen `prompts/familia_canales.md`.
- Roles PWA en código: Monitoreo / Campo / Familias (`apps/web/lib/roles.ts`); QVAC = Fabric interpreta score + worker (`docs/QVAC_TOPOLOGY.md`).
- **Spec producto por rol (aceptación UI):** [`../FUNCIONALIDADES_POR_ROL.md`](../FUNCIONALIDADES_POR_ROL.md) (#52).
