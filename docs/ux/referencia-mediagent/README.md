# Referencia UX/UI — theme MediAgent → Territorio Previene

**Propósito:** material de referencia para una **actualización gráfica** de la PWA. No sustituye los `.pen` de @turriago ni la lógica por rol; propone tokens, tipografía y superficie para que el front se vea más claro y “producto”.

**Origen:** proyecto MediAgent (`turnos-agent`) — lo que corre hoy en producción ahí.  
**Owner de esta copia:** @Jgmaza · Consumo: @turriago / front (#53 / #86)

---

## Qué hay en esta carpeta

| Archivo | Para qué |
|---------|----------|
| [`globals.mediagent.css`](globals.mediagent.css) | **Fuente de verdad implementada:** CSS variables Tailwind v4 (`--color-*`, radius 0, tipografía) |
| [`DESIGN.md`](DESIGN.md) | Spec narrativa (paleta Wise-softened, jerarquía tipográfica, botones/cards) |
| [`design-style-nota.md`](design-style-nota.md) | Nota histórica IBM Carbon — **no** es lo que quedó en código; se deja solo como contexto |

> En MediAgent el CSS **pisa** el radio del DESIGN a **esquinas vivas (0 px)** y usa Manrope (display) + Inter (body). Para Territorio, seguir **`globals.mediagent.css`**, no inventar un segundo sistema.

---

## Tokens rápidos (copiar/pegar mental)

| Token | Hex | Uso |
|-------|-----|-----|
| Canvas soft | `#f4f5f1` | Fondo de página |
| Canvas | `#ffffff` | Paneles / cards |
| Ink | `#1f221c` | Texto principal |
| Body | `#4d5048` | Texto secundario |
| Mute | `#8a8d83` | Captions / placeholders |
| Hairline | `#e2e4dd` | Bordes finos (sin sombras) |
| Primary (CTA) | `#9fe870` | Acción primaria (lime) |
| Primary pale | `#e2f6d5` | Badges / tintas suaves |
| On-primary | `#163300` | Texto sobre CTA |
| Positive / Warning / Negative | `#2ead4b` / `#ffd11a` / `#d03238` | Semántica genérica |

**Tipografía:** Manrope 900 (titulares) · Inter (UI/body) · mono para IDs (`INM-…`, `ZI-01`).  
**Elevación:** contraste de superficie (sage vs blanco) + hairline — **sin** multi-shadow ni glow.  
**Forma:** radios ~0 (look operativo / tablero).

---

## Cómo encaja con Territorio (importante)

Los colores de **riesgo y amenaza del mapa** del README UX **se mantienen** (son semántica de producto, no de marca):

| Semántica Territorio | Hex actual | Notas |
|----------------------|------------|--------|
| Crítico / Alto / Medio / Bajo | `#DC2626` / `#F97316` / `#FACC15` / `#22C55E` | Puntos mapa + badges de nivel |
| Inundación / Deslizamiento / Incendio | `#3B82F6` / `#A855F7` / `#14B8A6` | Polígonos |

El theme MediAgent aporta **chrome de app** (fondo, sidebar, tipografía, CTA, paneles).  
No reescribir el mapa con lime-green: el primary MediAgent es CTA de producto, **no** “riesgo bajo”.

### Propuesta de capas

```text
[ Theme MediAgent ]  canvas, ink, hairline, CTA, tipografía, shell
[ Semántica riesgo ] crítico/alto/medio/bajo + colores de amenaza (ya definidos)
[ Roles ]            Monitoreo / Campo / Familias (misma skin, distinta data)
```

Hoy la PWA usa fondo crema `#f5f1ea` (`apps/web/app/globals.css`) y los `.pen` apuntaban a un look dark. Esta referencia invita a **unificar hacia canvas-soft claro + hairlines**, más cercano a tablero institucional.

---

## Checklist para quien actualice UI

- [ ] Portar tokens de `globals.mediagent.css` a `apps/web/app/globals.css` (sin romper Leaflet / QVAC markdown)
- [ ] Shell: fondo `canvas-soft`, paneles blancos, bordes `hairline`, CTA `#9fe870`
- [ ] Tipografía: display Manrope + body Inter (o Geist/Inter si no cargamos Manrope)
- [ ] **Conservar** colores de nivel de riesgo y amenaza del mapa
- [ ] Familias: misma skin, sin puntos de inmueble (Ley 1581)
- [ ] No mezclar dark `#0F1115` de los `.pen` con este theme en la misma pantalla
- [ ] Demo: contrastar Monitoreo (costos) vs Campo (checklist) vs Familias (canales) con la misma piel

---

## Fuera de alcance de esta carpeta

- No cambia RoleGate, datos ni QVAC.
- No reescribe los `.pen` (siguen fuera de git).
- Aplicar el theme = PR a `dev` en `apps/web`, no “solo docs”.
