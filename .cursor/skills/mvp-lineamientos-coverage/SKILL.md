---
name: mvp-lineamientos-coverage
description: >-
  Scores Territorio Previene MVP coverage (%) against LINEAMIENTOS_TERRITORIO_PREVIENE.md
  and LINEAMIENTOS_QVAC.md, lists gaps, and prioritizes remaining work for demo/L2.
  Use when the user asks coverage, porcentaje, gap L1, qué falta vs lineamientos,
  requisitos del reto, o priorización antes de capa 2 / pitch.
---

# Cobertura MVP vs dos lineamientos

## When to run

User asks for % completo, gap analysis, checklist vs requisitos, or priority before demo / L2.

## Sources of truth (read these)

1. `docs/LINEAMIENTOS_TERRITORIO_PREVIENE.md` — reto Territorios Inteligentes (obligatorio + bonus + entregables + criterios).
2. `docs/LINEAMIENTOS_QVAC.md` — challenge QVAC (IA local, Fabric/SDK, entrega, criterios).
3. Cross-check implementation: `docs/MVP_L1.md`, `docs/RETO.md`, `apps/web/`, `packages/risk-engine/`, `packages/worker/`, `ops/qvac-fabric/`, open GitHub issues.

Do **not** invent repo state: use `git status`, file reads, `gh issue list`, and smoke curls when useful.

## Scoring method

Score each checklist item: **0** missing · **0.5** partial/demo-only · **1** done and demoable.

### A — Territorio Previene (weight 60% of headline %)

**Obligatorio (each item equal weight within A-obligatorio):**

| ID | Requisito |
|----|-----------|
| T1 | Sample cargado y limpio |
| T2 | Mapa interactivo zonas + inmuebles por nivel |
| T3 | Modelo explicable puntaje 0–100 + nivel |
| T4 | Lista priorizada con filtros |
| T5 | Explicación por inmueble (factores) |
| T6 | Plan por zona (medida, orden, justificación, meta) |
| T7 | Indicadores vulnerables + meta reducción |
| T8 | Roles / privacidad (vista pública agregada; ≥2 roles) |

**Bonus (report separately; + points narrative, not required for “L1 done”):** PDF, visitas campo, costeo, alerta lluvia, UI estética, notificaciones.

**Entregables hack:**

| ID | Entregable |
|----|------------|
| E1 | Prototipo URL o local con instrucciones |
| E2 | Modelo + CSV resultados |
| E3 | Plan por zona documentado/vista |
| E4 | Doc integración ≤3 pág. |
| E5 | Pitch 5+5 |

`A_obl% = mean(T1..T8) * 100`  
`A_ent% = mean(E1..E5) * 100`  
`A% = 0.7 * A_obl% + 0.3 * A_ent%`

### B — QVAC (weight 40% of headline %)

| ID | Requisito |
|----|-----------|
| Q1 | Inferencia solo QVAC (cero OpenAI/Anthropic/OpenRouter) |
| Q2 | Fabric en hardware controlado y/ o SDK (topología documentada) |
| Q3 | Chat/asistencia demoable (no solo docs) |
| Q4 | Tres modos actor (prevención / campo / familias) o equivalente |
| Q5 | Repo + arquitectura inferencia + setup docs |
| Q6 | Demo en vivo en hardware local / Fabric propio (no solo endpoint shared) |
| Q7 | Plan B si endpoint evento 503 (fallback/túnel) |

`B% = mean(Q1..Q7) * 100`

### Headline

`Total% = round(0.6 * A% + 0.4 * B%)`

Also print **L1 product DoD** from `MVP_L1.md` separately (may be higher than Total% if entregables pitch/URL lag).

## Priority output

After the table, list **P0 / P1 / P2** gaps only (missing or partial), ordered by:

1. Blocks live demo / descalifica QVAC  
2. Blocks hack entregables (URL, integración, pitch)  
3. Bonus / L2 (cédula, push, SDK, BD)

Never recommend cloud inference APIs.

## Output template

```markdown
# Cobertura lineamientos — YYYY-MM-DD

**Total: XX%** (Territorio A: YY% · QVAC B: ZZ%)
**DoD L1 producto:** … 

## Territorio (obligatorio)
| ID | Item | Score | Evidencia |
...

## Entregables
...

## QVAC
...

## Bonus (informativo)
...

## Prioridad
### P0
- …
### P1
- …
### P2 / L2
- …
```

## Guardrails

- Prefer short evidence paths (`apps/web/...`, issue #N).
- Partial = works on sample/files but not production BD, or Fabric works only on localhost without team URL.
- Update numbers from current tree; do not copy stale corte dates blindly.
