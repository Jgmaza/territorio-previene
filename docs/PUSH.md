# Avisos push por zona (#68)

**Owner:** @danelmott · MVP realista: suscripción **por zona**, sin cédula (#105 la vincula después).

## Qué hace

La persona consulta su barrio (landing o app, vista Familias) y toca **"Avisarme si llueve fuerte en esta zona"**. El navegador pide permiso y, desde ese momento, si la lluvia de la estación IDEAM más cercana pasa el 70 % del umbral de la zona (`vigilancia`) o lo supera (`sobre_umbral`), le llega una notificación al teléfono o al computador, aunque la página esté cerrada.

```text
worker  ingest.py --bd ──► incidente_potencial (alerta_lluvia vigente por zona)
                     └───► POST /api/push/despachar  (Bearer PUSH_DESPACHO_SECRETO)
web     despachar ──► push_suscripcion de esas zonas ──► push_envio (pendiente, clave_dedupe única)
                  ──► Web Push cifrado (RFC 8291 + VAPID) ──► FCM / Mozilla / Apple / WNS ──► sw.js muestra el aviso
```

## Límites (decirlos así en el pitch)

- **No es una alarma en tiempo real.** El IDEAM publica la lluvia con ~1 día de retraso; el aviso lo dice ("Dato del IDEAM de ayer").
- **No hay geolocalización.** La persona elige su zona. Detectar que alguien *entra* a una zona en riesgo con la app cerrada exige una app nativa.
- **iPhone:** solo funciona con la PWA agregada a la pantalla de inicio (iOS 16.4+). La app lo explica en ese caso.
- Solo zonas de **inundación y deslizamiento**: las de incendio no tienen umbral de lluvia y no muestran el botón.

## Reglas

- **Un aviso por suscripción, zona, severidad y día de observación** (`push_envio.clave_dedupe`, única). El worker re-crea las alertas cada corrida con el mismo dato: no se repite. Si sube de `vigilancia` a `sobre_umbral`, sí avisa otra vez.
- Los pendientes de las últimas 24 h que una corrida dejó a medias se reintentan en la siguiente.
- Si el navegador anuló la suscripción (HTTP 404/410) se borra; la auditoría queda en `push_envio` sin el identificador del navegador.
- **Privacidad (Ley 1581):** se guarda solo el endpoint del navegador, sus claves y la zona. Sin cédula, nombre ni ubicación. El payload lleva zona, tipo, severidad y enlace. La baja borra la fila.
- Solo se envía a servicios de push conocidos (`fcm.googleapis.com`, `jmt*.google.com`, Mozilla, Apple, WNS): un endpoint arbitrario sería SSRF.

## Activarlo

1. **BD:** aplicar la migración `supabase/migrations/20261210000300_push_suscripcion.sql` (`supabase db push`).
2. **Claves VAPID** (una vez; cambiarlas obliga a todos a suscribirse de nuevo):
   ```bash
   node -e 'const e=require("crypto").createECDH("prime256v1");e.generateKeys();console.log("VAPID_PUBLIC_KEY="+e.getPublicKey("base64url")+"\nVAPID_PRIVATE_KEY="+e.getPrivateKey("base64url"))'
   ```
3. **Vercel** (Production y Preview): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (opcional, por defecto `NEXT_PUBLIC_APP_URL`), `PUSH_DESPACHO_SECRETO` (`openssl rand -hex 32`), más `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. Sin VAPID o sin Supabase el botón no aparece.
4. **Worker:** `PUSH_DESPACHO_URL=https://territorio-previene.vercel.app/api/push/despachar` y el mismo `PUSH_DESPACHO_SECRETO`. Con eso `ingest.py --bd` (y `worker.py ciclo --bd`) despacha al terminar de guardar la lluvia.

Despacho manual (simulacro o si el worker no llegó):

```bash
curl -X POST -H "Authorization: Bearer $PUSH_DESPACHO_SECRETO" https://territorio-previene.vercel.app/api/push/despachar
# {"incidentes":1,"zonas":1,"nuevos":3,"enviados":3,"fallidos":0,"expiradas":0}
```

## API

| Ruta | Quién | Qué |
|---|---|---|
| `GET /api/push` | navegador | `{ disponible, clave }`: clave pública VAPID |
| `POST /api/push/suscripcion` | navegador | `{ suscripcion, id_zona, consentimiento: true }` → guarda y manda aviso de confirmación. 20 intentos / 10 min por IP |
| `DELETE /api/push/suscripcion` | navegador | `{ endpoint }` → baja inmediata |
| `POST /api/push/despachar` | worker / cron | Bearer `PUSH_DESPACHO_SECRETO` → resumen del despacho |

## Código

| Archivo | Qué |
|---|---|
| `apps/web/lib/webPush.ts` | Cifrado RFC 8291 + VAPID con `node:crypto` (sin dependencias), validación de endpoints |
| `apps/web/lib/pushAvisos.ts` | Qué se avisa, textos y `clave_dedupe` (lógica pura) |
| `apps/web/lib/pushDespacho.ts` | Despacho contra Supabase y auditoría |
| `apps/web/lib/pushCliente.ts` · `components/AvisosZona.tsx` · `public/sw.js` | Navegador: opt-in, baja y service worker |
| `packages/worker/avisos.py` | El worker llama al despacho (stdlib) |

Pruebas: `node --test apps/web/tests/push.test.mjs` y `python3 packages/worker/tests/test_avisos.py`.
