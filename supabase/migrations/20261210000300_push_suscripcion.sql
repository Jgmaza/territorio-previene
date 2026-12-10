-- Territorio Previene — push por zona sin cédula (issue #68)
--
-- Por qué: `usuario_dispositivo` exige un `usuario` (cédula, #105), que aún no existe. Para el MVP el opt-in es
-- por ZONA desde la consulta ciudadana anónima: el navegador guarda su suscripción Web Push y la zona elegida.
-- Cuando llegue #105, `usuario_id` permite vincular la suscripción a la persona sin rehacer nada.
--
-- Web Push necesita endpoint + claves del navegador (p256dh, auth): no cabe en un solo `push_token`.

CREATE TABLE IF NOT EXISTS push_suscripcion (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint          text NOT NULL UNIQUE,          -- URL del servicio de push del navegador (FCM, Mozilla, Apple, WNS)
  p256dh            text NOT NULL,                 -- clave pública del navegador (base64url)
  auth              text NOT NULL,                 -- secreto de autenticación del navegador (base64url)
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  usuario_id        uuid REFERENCES usuario(id) ON DELETE SET NULL,  -- vínculo opcional cuando exista #105
  consentimiento_en timestamptz NOT NULL DEFAULT now(),              -- opt-in explícito (Ley 1581)
  activo            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_suscripcion_zona ON push_suscripcion(id_zona) WHERE activo;

-- push_envio audita también los envíos a `push_suscripcion`. La baja borra la suscripción y la auditoría queda
-- con el destino en null (sin identificador del navegador).
ALTER TABLE push_envio ALTER COLUMN usuario_dispositivo_id DROP NOT NULL;
ALTER TABLE push_envio
  ADD COLUMN IF NOT EXISTS push_suscripcion_id uuid REFERENCES push_suscripcion(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS clave_dedupe text,      -- tipo:zona:severidad:día — un aviso por suscripción y clave
  ADD COLUMN IF NOT EXISTS error text;

ALTER TABLE push_envio DROP CONSTRAINT IF EXISTS push_envio_un_destino;
ALTER TABLE push_envio ADD CONSTRAINT push_envio_un_destino
  CHECK (num_nonnulls(usuario_dispositivo_id, push_suscripcion_id) <= 1);

ALTER TABLE push_envio DROP CONSTRAINT IF EXISTS push_envio_dedupe;
ALTER TABLE push_envio ADD CONSTRAINT push_envio_dedupe UNIQUE (push_suscripcion_id, clave_dedupe);

CREATE INDEX IF NOT EXISTS idx_push_envio_pendiente ON push_envio(created_at) WHERE estado = 'pendiente';

-- RLS: deny-by-default como el resto; solo service_role (servidor) lee y escribe.
ALTER TABLE push_suscripcion ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON push_suscripcion FROM anon, authenticated;
