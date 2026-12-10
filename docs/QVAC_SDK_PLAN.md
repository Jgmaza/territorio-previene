# QVAC SDK: plan para campo y familias (issues #22 y #38)

**Owner:** @danelmott · **Decisión de topología:** [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md) (Fabric por defecto, SDK como capa 2 / plan B)

El chat interpretativo ya corre por **Fabric** (`/api/qvac`). Este documento define cómo entra el **SDK** para lo que Fabric no cubre: poca conexión, voz y foto. **No está implementado**: es el plan de la fase SDK, que ni #22 ni #38 exigen para el MVP ("no bloquea L0").

## Qué se sabe del SDK (leído en el README de npm el 2026-12-09)

- Paquete `@qvac/sdk` (v0.26.0, Apache-2.0). Corre en **Node.js y en Expo (móvil)**. Docs: https://docs.qvac.tether.io/sdk/getting-started
- API de texto: `loadModel({ modelSrc, onProgress })` → `completion({ modelId, history, stream })` → `unloadModel({ modelId })`. Los modelos se descargan y se cargan en memoria del dispositivo.
- Incluye transcripción de voz (modelos Parakeet; el README documenta una variante multilingüe europea). El soporte de **español** y de **imagen/multimodal** no está confirmado en el README: hay que verificarlo en la documentación antes de prometerlo.
- En Node arranca un worker propio (`bare-sidecar`); requiere reinstalar dependencias con lockfile al actualizar.

## Capas

| Capa | Qué | Estado |
|---|---|---|
| **1. Fabric** | Interpretar score + plan + señal del worker para los tres actores | Hecho (`/api/qvac`, cliente con timeout y respaldo local) |
| **2a. Voz (campo)** | Dictar las notas de la visita en vez de teclearlas | Hecho (`ops/qvac-voice-poc` + `/api/dictado`, `PARAKEET_TRANSCRIBEPSY_250M_Q8_0` en español) |
| **2b. Foto (campo)** | Describir una foto de daño junto al contexto de la ficha | Hecho (`ops/qvac-voice-poc` + `/api/visor`, `VISIONPSY_NANO_460M_MULTIMODAL_FLASH_Q4_K_M`) |
| **2c. Offline** | Responder en la ficha de visita sin red | Plan (app Expo) |

## Diseño propuesto

Hoy `/api/qvac` decide solo entre Fabric y el respaldo local (plantillas sin IA). Para el SDK se agrega un tercer nivel **sin cambiar el contrato** de la PWA: `{ actor, id_zona, id_inmueble, visita }` → `{ message, source }`.

**Datos:** L1 = context injection por id (backend → BD/archivos). L2 = tools server-side (`get_inmueble`, etc.) + push a dispositivos vinculados a **cédula** (hash) cuando hay `incidente_potencial` / riesgo — ver `docs/SCHEMA_BD.md`.

```text
PWA campo ──► /api/qvac ──► 1) Fabric (servidor del evento)
                       └──► 2) respaldo local (plantillas)   ← hoy
PWA campo (navegador/Expo) ──► QVAC SDK en el dispositivo      ← capa 2, mismo contexto
```

- **El contexto no cambia.** La visita ya se guarda en el dispositivo (`localStorage`, `lib/visitas.ts`); con el SDK la misma ficha y el mismo prompt (`prompts/campo_intervencion.md`) se usan localmente. El contexto del inmueble se descarga al abrir la visita, mientras hay red.
- **Privacidad:** lo que se procesa en el dispositivo no sale de él, que es el argumento de QVAC. La regla por rol se mantiene: familias nunca recibe datos de inmuebles.
- **`source`** dirá `qvac-sdk-local` para que la UI diferencie respuesta del servidor, local con IA y plantilla.

## Fases

1. **Prueba de concepto (1 día):** script Node con `loadModel` + `completion` usando el prompt de campo y una ficha real; medir tamaño de descarga, RAM y tiempo por respuesta en un portátil y en un teléfono. Resultado: viable / no viable.
2. **Voz:** transcribir un audio corto en español; si el modelo no soporta español, se descarta y las notas siguen siendo texto.
3. **Integración PWA:** el SDK corre en Node/Expo, no en el navegador. Opciones: (a) servicio local en el portátil del funcionario con la misma ruta, o (b) app Expo. La elección depende de la fase 1; para la demo basta (a).
4. **Foto:** solo si la fase 1 encuentra un modelo multimodal usable.

## Riesgos

- Tamaño de los modelos y hardware del funcionario: puede no ser viable en un teléfono de gama baja.
- Calidad del español en un modelo pequeño: por eso las plantillas de respaldo siguen siendo parte del diseño.
- El SDK es joven (0.x): fijar versión exacta al integrarlo.

## Para el pitch

Mensaje honesto: *"Hoy la IA corre en el servidor QVAC Fabric del evento. La misma ficha de visita está preparada para correr en el propio dispositivo con el QVAC SDK cuando no hay conexión."* No decir que voz o foto funcionan hasta superar la fase 1.
