# Funcionario de campo: QVAC SDK local vs Fabric

Guía corta para encender la asistencia local con **@qvac/sdk** (voz + foto) junto a **QVAC Fabric** en la vista de campo (`/campo` — `VisitaCampo.tsx`).

## Cómo conviven Fabric y SDK

| Capacidad | Motor | Endpoint Next.js | Si no está encendido |
| --- | --- | --- | --- |
| **«Qué actuar» (asistencia textual por inmueble)** | QVAC Fabric (`127.0.0.1:11435` o `QVAC_FABRIC_URL`) | `POST /api/asistente` | Responde con guía determinista local sin inventar datos. |
| **Dictado de notas (STT español)** | `@qvac/sdk` — `PARAKEET_TRANSCRIBEPSY_250M_Q8_0` | `POST /api/dictado` → `127.0.0.1:11436/transcribe` | Muestra aviso honesto (HTTP 503) y permite escribir notas manualmente. |
| **Análisis de daño en foto (Visor)** | `@qvac/sdk` — `VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M` | `POST /api/visor` → `127.0.0.1:11436/analyze-image` | Muestra aviso honesto (HTTP 503) sin bloquear el cierre de la visita. |

Toda la inferencia corre **100 % local** (sin cloud). Las notas de visita no deben incluir PII (Ley 1581).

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

> Si necesitas otro puerto o host, define `QVAC_LOCAL_URL` en `apps/web/.env.local` (por defecto `http://127.0.0.1:11436`).

## Flujo en campo (`/campo`)

1. Seleccionar un inmueble en la cola/mapa → abre la ficha de visita (`VisitaCampo.tsx`).
2. Consultar **«Qué actuar»** (Fabric) para ver prioridad y pasos según score, lluvia e incidentes del inmueble.
3. Usar **«Dictar notas con QVAC»** para grabar entrevista/observaciones en terreno; si el transcriptor detecta códigos de zona dudosos (p. ej. `FI01` en vez de `ZI-01`), la UI muestra una alerta para verificar antes de guardar.
4. Usar **«Analizar daño en la foto con QVAC»** para obtener un resumen técnico breve y opcionalmente anexarlo a las notas.
5. Marcar checklist y guardar la visita sin PII.
