# Plan individual — @Jgmaza (MVP L1)

**Rol:** Producto, PWA, **decisión topología QVAC**, **datos que importan** + consulta a gestores de riesgo, plan integral, git

## Regla

Toda IA = **QVAC**. Decisión: **Fabric + API key** (interpretativo: score + worker). SDK = campo/familias (voz/visor/offline). Ver `docs/QVAC_TOPOLOGY.md`.

## MVP L1 — qué entregas

1. **Decisión documentada** de topología QVAC (`docs/QVAC_TOPOLOGY.md`) + token/acceso del evento
2. **Descubrir datos que importan** (sample + reales) y contrastarlos con **gestores de riesgo**
3. Scaffold Next.js PWA + Leaflet (polígonos + puntos)
4. Roles: **Monitoreo** / **Campo** / **Familias** — gate PWA + spec [`FUNCIONALIDADES_POR_ROL.md`](../FUNCIONALIDADES_POR_ROL.md) (#52)
5. Wiring al cliente QVAC (implementación de prompts/API puede ir con @danelmott bajo tu decisión de topología)
6. Mantener `PLAN_INTEGRAL.md` + `MVP_L1.md`
7. Git: `main` protegida, PRs a `dev`

## Issues tuyas (prioridad)

- Topología QVAC (local / Fabric / P2P)
- Datos críticos + entrevista/consulta gestores de riesgo
- PWA mapa + modos (#24)
- Plan integral (#25)

## Git

Branch `feat/*` o `docs/*` → **PR a `dev`**. Release: PR `dev` → `main`.
