# Guion demo pitch (5 min) — Ceiba

> *«Raíz firme para prevenir antes de reconstruir.»*

Alineado a [`PITCH_PROMESA.md`](PITCH_PROMESA.md), acceso unificado **#112** y la PWA en `apps/web`.  
**Owner ensayo:** @Jgmaza · Antes de escena: Fabric local (`ops/qvac-fabric`) + PWA con `QVAC_API_URL` propio.

**URL local:** http://localhost:3000

## Flujo de entrada (no negociable en demo)

```text
Landing (/)  →  ciudadanía consulta aquí (#consulta)
     └─ Acceso institucional → /app  →  usuario + contraseña (BD)
            ├─ admin / admin → Monitoreo (gestión de riesgo)
            └─ campo / campo → Campo (brigada)
```

No hay selector de 3 roles. Familias **nunca** parecen “logueadas”.

## 0:00–0:50 — Gancho + ciudadano

> Prevenir sale mejor que pagar el desastre. Familias afectadas y costo de no actuar son el costo de oportunidad.

1. Abrir **landing** (`/`).
2. CTA **Consultar mi barrio** → `#consulta` (cédula dueño / barrio) → chat o resultado + canales.
3. Dejar claro: sin registro, sin sidebar institucional.

## 0:50–2:10 — Monitoreo (un login)

1. **Acceso institucional** → `/app` → usuario `admin` / contraseña `admin`.
2. Feedback: estás en **gestión / monitoreo**.
3. Mapa + polígono → medida, orden, **costo de no actuar**.
4. Punto crítico → factores del score.

## 2:10–3:20 — QVAC prevención

Botón **¿Qué prevenir en esta zona?** → leer respuesta (Fabric o fallback).

## 3:20–4:20 — Campo (mismo formulario, otro usuario)

1. Cerrar sesión → entrar con `campo` / `campo`.
2. UI brigada: cola / visita → **¿Qué actuar en esta visita?**
3. Sin costos COP de alcaldía.

## 4:20–5:00 — Cierre pipeline

> El mismo motor limpia → score explicable → plan → QVAC × actores. Con IDEAM/UNGRD y datos reales se recalcula hacia un modelo institucional.

Mencionar cron P0 (`docs/DATOS_ONLINE_API.md`) aunque el job lo opere Danel.
