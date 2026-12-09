# Contribución — flujo Git

## Ramas

| Rama | Uso |
|------|-----|
| `main` | Demo estable / entrega. **Protegida**: solo entra por PR. |
| `dev` | Integración del equipo. **Todas las features llegan aquí por PR.** |

## Flujo obligatorio

```text
1. git fetch && git checkout dev && git pull
2. git checkout -b data/limpieza-sample   # o ux/..., feat/..., docs/...
3. Commits en tu rama
4. Push de la rama
5. Abrir PR → base: dev  (nunca push directo a main)
6. Review / checks → merge a dev
7. Cuando L1 esté estable: PR dev → main (owner)
```

## Prefijos de rama

- `data/` — limpieza, modelo, cron, derived
- `qvac/` — prompts, cliente IA
- `ux/` — .pen / specs
- `feat/` — PWA, mapa, roles
- `docs/` — investigación, plan integral

## Issues

Trabaja sobre issues abiertas del **MVP L1**. Comenta hallazgos de investigación en la issue (no solo en chat).
