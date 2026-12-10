# Funcionalidades por tipo de usuario

**Issue:** [#52](https://github.com/Jgmaza/territorio-previene/issues/52) · **Owner:** @Jgmaza  
**Código:** `apps/web/lib/roles.ts` · **UX:** `docs/ux/` · **BD:** `docs/SCHEMA_BD.md`

Desbloquea: **#53** (UI Turriago), **#38** (QVAC campo), **#68** (auth cédula + push).

---

## 1. Roles (producto ↔ técnico)

| UI | `app_rol` / `AppRole` | Quién | QVAC actor | Diseño `.pen` |
|----|----------------------|-------|------------|---------------|
| **Monitoreo** | `monitoreo` | Agencia de riesgos · admin de monitoreo | `prevencion` | L1 centro de mando |
| **Campo** | `campo` | Funcionario de campo | `campo` | L2 PWA visita |
| **Familias** | `ciudadania` | Persona natural en zona de amenaza | `familias` | L3 portal ciudadano |

L1 demo: `RoleGate` (sessionStorage). L2: login por **cédula → hash** → `usuario` + `sesion` (`SCHEMA_BD.md`).

---

## 2. Matriz de capacidades (MVP L1 vs bonus / L2)

| Capacidad | Monitoreo | Campo | Familias | Prioridad |
|-----------|:---------:|:-----:|:--------:|-----------|
| Mapa polígonos de zona | ✓ | ✓ (su zona / cola) | ✓ (su zona) | **MVP** |
| Puntos de inmueble en mapa | ✓ | ✓ | ✗ | **MVP** |
| Panel plan zona (medida, orden, críticos) | ✓ | ✓ (sin costos) | ✓ (lenguaje simple, sin orden operativo) | **MVP** |
| Costos / costo oportunidad | ✓ | ✗ | ✗ | **MVP** |
| Detalle vulnerables por inmueble | ✓ | ✓ | ✗ (solo agregado de zona) | **MVP** |
| Indicadores `score_meta` / KPIs globales | ✓ | parcial | ✗ | **MVP** |
| Badge lluvia / `incidente_potencial` | ✓ | ✓ | ✓ (alerta simple) | **MVP** |
| QVAC “qué prevenir” | ✓ | — | — | **MVP** |
| QVAC “qué actuar” + visita | — | ✓ | — | **MVP** |
| QVAC canales oficiales | — | — | ✓ | **MVP** |
| Cola de visitas + checklist | — | ✓ | — | **MVP** |
| Export PDF plan / ficha | ✓ | — | ficha familia | **Bonus** |
| Push notificación | — | opcional | ✓ (opt-in) | **L2 #68** |
| Login cédula (hash) | allowlist | allowlist | cédula + vínculo zona/inmueble | **L2 #68** (mock RoleGate en L1) |
| QVAC tools `get_inmueble` | ✓ | ✓ | ✗ (solo `get_zona`) | **L2** |
| SDK voz / visor | — | ✓ | ✓ | **L2 SDK** |

Flags en código hoy: `canSeeCosts`, `canSeeInmuebles`, `canSeeVulnerableDetail` (`roles.ts`).

---

## 3. Por rol — pantallas, datos, acciones, QVAC

### 3.1 Monitoreo (`monitoreo`)

**Misión:** priorizar zonas, ver riesgos y costos, decidir qué prevenir.

| | |
|--|--|
| **Pantallas** | RoleGate → mapa escritorio + panel lateral (L1 `.pen`) |
| **Entra / ve** | Todas las zonas; puntos por nivel; plan completo; costos; lluvia/incidentes; indicadores globales |
| **Acciones** | Filtrar amenaza/nivel; seleccionar zona o inmueble; consultar QVAC; (bonus) export PDF |
| **QVAC** | CTA: *¿Qué prevenir en esta zona?* · context: plan + score + costos + lluvia/incidentes · lookup por `id_zona` (y ficha inmueble si selecciona punto) |
| **No hace** | Checklist de visita en campo; push ciudadano |

**Aceptación #53 / PWA**
- [ ] Mapa + polígonos + puntos críticos/altos visibles
- [ ] Panel muestra medida, orden, costos, meta reducción
- [ ] QVAC responde amarrado al plan (no inventa ranking)
- [ ] Sin datos nominativos de hogares (solo agregados / factores_top)

### 3.2 Campo (`campo`)

**Misión:** visitas y asistencia operativa según el plan.

| | |
|--|--|
| **Pantallas** | Mapa móvil + cola visitas + ficha/checklist (L2 `.pen`; `ColaVisitas` / `VisitaCampo`) |
| **Entra / ve** | Inmuebles priorizados; ficha (nivel, factores, medida zona); lluvia/incidentes de la zona; **sin** costos COP |
| **Acciones** | Abrir predio; QVAC actuar; marcar checklist; guardar visita (`visita_campo`, sin PII) |
| **QVAC** | CTA: *¿Qué actuar en esta visita?* · context: **un** `id_inmueble` + plan zona + lluvia/incidentes + visita limpia |
| **No hace** | Ver costos de oportunidad; listar datos de familias ajenas |

**Aceptación #53 / #38**
- [ ] Cola ordenada por plan/críticos
- [ ] Checklist guardable; notas sin nombres/teléfonos
- [ ] QVAC solo con el inmueble de la selección (`INM-\d{5}`)
- [ ] Costos ocultos en UI y en context QVAC

### 3.3 Familias (`ciudadania`)

**Misión:** riesgo de su zona + preparación + canales oficiales.

| | |
|--|--|
| **Pantallas** | Portal móvil alerta + canales (L3 `.pen`) |
| **Entra / ve** | Agregado de **su** zona (o zona elegida en demo); alerta lluvia/incidente en lenguaje simple; canales verificados |
| **Acciones** | Ver alerta; leer 3 acciones de preparación; abrir/llamar canal; instalar PWA; (L2) login cédula + opt-in push |
| **QVAC** | CTA: *¿A qué canales debo conectarme?* · context: zona agregada + lluvia/incidentes + `canales_verificados` · **sin** lista de inmuebles |
| **No hace** | Ver puntos de vecinos; costos; vulnerables por predio; herramientas de campo |

**Aceptación #53**
- [ ] Sin CircleMarkers de inmuebles
- [ ] Copy ciudadano (sin jerga de orden/#plan)
- [ ] Solo canales de `prompts/canales_verificados.json` / doc canales
- [ ] Ley 1581: sin PII de terceros

---

## 4. Matriz rol × tablas / vistas BD

| Recurso | monitoreo | campo | ciudadania |
|---------||:---------:|:-----:|:----------:|
| `v_mapa_plan_actual` | ✓ | ✓ (sin columnas costo en API) | ✓ (subset) |
| `v_mapa_inmuebles_actual` | ✓ | ✓ por `id_inmueble` | ✗ listado; solo si es **su** vínculo L2 |
| `v_lluvia_zona_actual` | ✓ | ✓ | ✓ su zona |
| `v_incidentes_zona_vigentes` | ✓ | ✓ | ✓ su zona (copy suave) |
| `v_qvac_contexto_zona` | ✓ | ✓ | ✓ filtrado |
| `model_run.indicadores` | ✓ | parcial | ✗ |
| `visita_campo` | lectura agregada opcional | ✓ R/W | ✗ |
| `usuario` / `sesion` | allowlist | allowlist | cédula + vínculo |
| `usuario_dispositivo` / `push_envio` | — | opcional | ✓ L2 opt-in |
| `v_push_destinatarios_zona` | job sistema | — | destinatarios |

QVAC L1: el **backend** hace el `WHERE id = $1` y aplica esta matriz al armar el context. L2 tools: mismas reglas.

---

## 5. Auth cédula (L1 mock → L2 real)

```text
L1: RoleGate → elige rol (demo) → sessionStorage
L2: cédula → HMAC(pepper, cédula) → usuario.cedula_hash
     → sesion + app_rol
     → ciudadania: exige id_zona y/o id_inmueble de vínculo
```

| Rol | Quién puede entrar (L2) |
|-----|-------------------------|
| monitoreo / campo | Allowlist de hashes (nómina / convenio) |
| ciudadania | Cualquier cédula que complete vínculo a zona/predio de interés + términos |

**Nunca** persistir cédula en claro ni en logs.

---

## 6. Push L2 (solo ciudadanía por defecto)

1. Usuario `ciudadania` inicia sesión con cédula y acepta push.
2. App registra `usuario_dispositivo` (token + `consentimiento=true`).
3. Worker/score genera `incidente_potencial` o inmueble/zona en crítico.
4. Job: destinatarios en `v_push_destinatarios_zona` (misma `id_zona` / `id_inmueble`) → `push_envio`.
5. Payload: zona, tipo alerta, canal oficial — **sin** datos de vecinos.

Detalle de implementación: issue **#68**.

---

## 7. Checklist handoff

### @turriago / #53 (diseño → PWA)
- [ ] L1/L2/L3 respetan columnas “ve / no ve” de §2–3
- [ ] Familias sin mapa de puntos ajenos
- [ ] Campo: checklist + cola; Monitoreo: costos visibles
- [ ] Estados lluvia/incidente contemplados en UI (badge/alerta)

### @danelmott / #38 (QVAC)
- [ ] Context por rol = §3 + matriz §4
- [ ] Campo: un solo `id_inmueble`; Familias: sin inmuebles
- [ ] Incluir `incidentes_potenciales` cuando existan

### @Jgmaza / #62 #68
- [ ] RLS / API respetan matriz §4
- [ ] Login cédula + push según §5–6

### Código ya alineado
- `RoleGate` + `ROLES` permissions
- `/api/qvac` + `construirContexto` (servidor arma datos; browser solo manda ids)

---

## 8. Fuera de alcance L1

- App nativa store
- Microdatos SISBÉN / nombres de hogares
- SQL tools abiertas al LLM
- Push sin consentimiento
- PDF/export (bonus explícito)
