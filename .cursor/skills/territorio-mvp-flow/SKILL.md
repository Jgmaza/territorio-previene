---
name: territorio-mvp-flow
description: >-
  Canonical MVP architecture for Territorio Previene (Tether Caribe Hack).
  Use when updating flow docs, GitHub issues, PWA roles, QVAC wiring, worker/cron,
  live entity APIs, or when the user mentions flujo MVP, diagrama de cuaderno,
  admin/funcionario/familias, or the hand-drawn MVP photo.
---

# Territorio Previene — flujo MVP canónico

## Fuentes visuales

1. Foto cuaderno: `docs/ux/flujo-mvp-jose.jpg`
2. Diagrama generado: `docs/ux/flujo-mvp-territorio-previene.jpg`
3. Transcripción: `docs/FLUJO_MVP.md`
4. APIs: `docs/DATOS_ONLINE_API.md`

## Lectura correcta del cuaderno

- Círculos vacíos **«Entidad»** = **fuentes de datos en vivo** (investigación API), **no** los nombres de amenaza.
- deslizamiento / inundación / cobertura vegetal = **contexto de amenaza** (para qué sirve la señal).
- Esas entidades vivas entran **solo** por **Worker/cron → back**.
- Sample → limpieza/entrenamiento → QVAC es el camino batch/interpretativo.

## Arquitectura

```
Sample → limpieza/entrenamiento → QVAC (LLM) → back → Front (3 roles)

Entradas VIVAS (solo si necesitan refresh casi tiempo real)
  → hoy: IDEAM lluvia
  → Worker/cron → back

NO van al worker vivo: GIS/POT/catastro/INVEMAR (estáticos), UNGRD (batch/pitch),
canales humanos (Bomberos/Cruz Roja) = QVAC familias / PDF
```

## Reglas

- Toda IA = **QVAC**.
- Score/plan = fórmula explicable (Drave); QVAC interpreta.
- Worker: **mínimo necesario en vivo** — ver tabla en `FLUJO_MVP.md`.
- PWA primero.

## Dueños

| Caja | Owner |
|------|-------|
| Limpieza / score | @Drave18 |
| QVAC LLM | @danelmott |
| Worker/cron (fuentes vivas) | @danelmott |
| Front / auth / PDF | @Jgmaza |
| UX 3 roles | @turriago |
