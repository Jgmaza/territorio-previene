---
name: territorio-mvp-flow
description: >-
  Canonical MVP architecture for Territorio Previene (Tether Caribe Hack).
  Use when updating flow docs, GitHub issues, PWA roles, QVAC wiring, worker/cron,
  or when the user mentions flujo MVP, diagrama de cuaderno, admin/funcionario/familias,
  or the hand-drawn MVP photo.
---

# Territorio Previene — flujo MVP canónico

## Fuentes visuales

1. Foto cuaderno: `docs/ux/flujo-mvp-jose.jpg`
2. Diagrama generado: `docs/ux/flujo-mvp-territorio-previene.jpg`
3. Transcripción: `docs/FLUJO_MVP.md`

## Arquitectura (no inventar otra)

```
Sample → limpieza/entrenamiento ─┐
Entidades (deslizamiento|inundación|cobertura vegetal) ─┬→ QVAC (Modelo LLM) → back → Front
                                                         └→ Worker/cron ─────────────→┘
Front roles:
  Admin → mapa, riesgos, costos, PDF
  Funcionario → asistencia, QVAC SDK/Fabric
  Familias → consulta riesgos, noti/push, PDF
Back: auth roles app web
```

## Reglas de producto

- Toda IA = **QVAC** (Fabric en MVP; SDK on-device = funcionario / capa 2).
- Score/plan = fórmula explicable (Drave); QVAC **interpreta**, no inventa ranking.
- Cron P0: IDEAM + UNGRD (`docs/DATOS_ONLINE_API.md`).
- PWA primero; app nativa después.

## Cuando el usuario traiga una foto nueva de flujo

1. Copiar a `docs/ux/`
2. Regenerar diagrama limpio (GenerateImage con la foto como reference)
3. Actualizar `docs/FLUJO_MVP.md`
4. Comentar/retitular/crear issues alineadas a cajas del dibujo
5. PR a `dev`

## Dueños

| Caja | Owner |
|------|-------|
| Limpieza / entrenamiento score | @Drave18 |
| QVAC LLM | @danelmott |
| Worker/cron | @danelmott |
| Front PWA / auth / PDF | @Jgmaza |
| UX .pen 3 roles | @turriago |
