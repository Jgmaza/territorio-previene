# Funcionario de campo: QVAC SDK local vs Fabric

Guía corta para encender la asistencia local con **@qvac/sdk** (voz + foto) junto a **QVAC Fabric** en la vista de campo (`/campo` — `VisitaCampo.tsx`).

## Cómo conviven Fabric y SDK

| Capacidad | Motor | Endpoint Next.js | Si no está encendido |
| --- | --- | --- | --- |
| **«Qué actuar» (asistencia textual por inmueble)** | QVAC Fabric (`QVAC_FABRIC_URL`, actor `campo`) | `POST /api/qvac` | Responde con guía determinista local sin inventar datos (`respaldoLocal`). |
| **Dictado de notas (STT español)** | `@qvac/sdk` — `PARAKEET_TRANSCRIBEPSY_250M_Q8_0` | `POST /api/dictado` → `QVAC_VOICE_URL/transcribir` (alias `QVAC_LOCAL_URL`) | Muestra aviso honesto (HTTP 503) y permite escribir notas manualmente. |
| **Análisis de daño en foto (Visor)** | `@qvac/sdk` — `VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M` | `POST /api/visor` → servicio local de visión | Muestra aviso honesto (HTTP 503) sin bloquear el cierre de la visita. |

Toda la inferencia corre **100 % local** (sin cloud). Las notas de visita no deben incluir PII (Ley 1581).

> **Uso desde celular en red local (demo / campo):** las rutas `/api/dictado` y `/api/visor` corren en el servidor Next.js, no en el navegador del celular. Si el celular abre la PWA alojada en el portátil del funcionario (por IP de red local), el audio y la foto se envían al portátil y este llama a `127.0.0.1:11436` (o al host configurado en `QVAC_LOCAL_URL`). Para operación 100 % autónoma en el teléfono sin portátil, el siguiente paso es empaquetar `@qvac/sdk` en una app Expo.

## Cómo encender el servicio QVAC SDK local

1. Instalar dependencias del servicio local:

```bash
cd ops/qvac-voice-poc
npm install
```

2. Arrancar el servidor HTTP local (puerto `11436` por defecto):

```bash
npm start
```

3. Verificar salud:

```bash
curl http://127.0.0.1:11436/health
```

> Si necesitas otro puerto o host, define `QVAC_VOICE_URL` en `apps/web/.env.local` (alias `QVAC_LOCAL_URL`; por defecto `http://127.0.0.1:11436`). En Vercel hace falta una URL pública (túnel) — `127.0.0.1` no alcanza desde la nube.

## Flujo en campo (`/campo`)

1. Seleccionar un inmueble en la cola/mapa → abre la ficha de visita (`VisitaCampo.tsx`).
2. Consultar **«Qué actuar»** (Fabric) para ver prioridad y pasos según score, lluvia e incidentes del inmueble.
3. Usar **«Dictar notas con QVAC»** para grabar entrevista/observaciones en terreno; si el transcriptor detecta códigos de zona dudosos (p. ej. `FI01` en vez de `ZI-01`), la UI muestra una alerta para verificar antes de guardar.
4. Usar **«Analizar daño en la foto con QVAC»** para obtener un resumen técnico breve y opcionalmente anexarlo a las notas.
5. Marcar checklist y guardar la visita sin PII.
