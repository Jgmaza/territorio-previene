# Plan individual — @Jgmaza (MVP L1)

**Rol:** Producto, PWA, **decisión topología QVAC**, **datos que importan** + consulta a gestores de riesgo, plan integral, git  
**Corte:** 2026-12-10 → **foco mañana = pitch + plan de integración** (capa 2 solo si el MVP cierra en demo).

## Regla

Toda IA = **QVAC**. Decisión vigente: **Fabric propio** (Mac / túnel; evento solo respaldo). SDK = capa 2 (voz/visor/offline). Ver `docs/QVAC_TOPOLOGY.md` + `ops/qvac-fabric/`.

## MVP L1 — estado de tus entregas

| # | Entrega | Estado |
|---|---------|--------|
| 1 | Topología QVAC documentada | Hecho (`QVAC_TOPOLOGY.md`, Fabric local) |
| 2 | Datos que importan + gestores | Parcial (#29) — narrable en pitch; no bloquea demo |
| 3 | Scaffold PWA + mapa | Hecho |
| 4 | Roles Monitoreo / Campo / Familias + spec | Hecho (#52) |
| 5 | Wiring QVAC ×3 | Hecho (`/api/qvac`; score en contexto) |
| 6 | `PLAN_INTEGRAL` / `MVP_L1` al día | Hecho (DoD L1 marcado) |
| 7 | Git: PRs → `dev`; release → `main` | Pending release demo (#80) |

## Mañana (prioridad José)

1. **Pitch 5+5** — ensayar `docs/GUION_DEMO.md` + promesa en `PITCH_PROMESA.md`  
   - Gancho costo de oportunidad → mapa/plan → QVAC×3 → cron/rescore → visión institucional  
   - Decir: IA = **QVAC Fabric en hardware del equipo** (cero OpenAI)
2. **`INTEGRACION.md` ≤3 páginas** — pulir a versión entrega (sistemas, estándares, actualización, notificaciones, Ley 1581)
3. Coordinar con el equipo el **go/no-go capa 2** solo si el smoke MVP (Fabric + 3 roles) pasa

## No es tu foco mañana

- Auth cédula / push (#68)  
- Persistencia worker→Supabase (#62/#64)  
- SDK QVAC  
- Subir modelo 7B (ops opcional)

## Issues

- #25 plan integral · #29 gestores · #80 release/Fabric · apoyo pitch sobre #50/#53 si preguntan

## Git

Branch `feat/*` o `docs/*` → **PR a `dev`**. Release demo: PR `dev` → `main`.
