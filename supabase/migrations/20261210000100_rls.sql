-- Territorio Previene — RLS L1 (issue #62)
-- Deny-by-default: RLS en todas las tablas y sin políticas para anon / authenticated.
-- Solo service_role (backend /api/* y worker, en servidor) lee/escribe; se salta RLS.
-- Políticas por app_rol (monitoreo / campo / ciudadania) llegan en L2: ver db/README.md.

-- 1. RLS en todas las tablas ---------------------------------------------------
ALTER TABLE zona                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE inmueble_base        ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_run            ENABLE ROW LEVEL SECURITY;
ALTER TABLE riesgo_inmueble      ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_zona            ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingest_run           ENABLE ROW LEVEL SECURITY;
ALTER TABLE lluvia_estacion      ENABLE ROW LEVEL SECURITY;
ALTER TABLE lluvia_zona          ENABLE ROW LEVEL SECURITY;
ALTER TABLE ungrd_evento         ENABLE ROW LEVEL SECURITY;
ALTER TABLE ungrd_agregado       ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidente_potencial  ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuario              ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesion               ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuario_dispositivo  ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_envio           ENABLE ROW LEVEL SECURITY;
ALTER TABLE visita_campo         ENABLE ROW LEVEL SECURITY;

-- 2. Vistas con permisos de quien consulta -------------------------------------
-- Sin esto la vista corre como su dueño (postgres) y se salta RLS: la llave anon podría
-- leer v_push_destinatarios_zona (push tokens) por PostgREST.
ALTER VIEW v_mapa_inmuebles_actual     SET (security_invoker = true);
ALTER VIEW v_mapa_plan_actual          SET (security_invoker = true);
ALTER VIEW v_lluvia_zona_actual        SET (security_invoker = true);
ALTER VIEW v_qvac_contexto_zona        SET (security_invoker = true);
ALTER VIEW v_incidentes_zona_vigentes  SET (security_invoker = true);
ALTER VIEW v_push_destinatarios_zona   SET (security_invoker = true);

-- 3. Defensa en profundidad: identidad / push nunca se exponen a roles cliente --
REVOKE ALL ON usuario, sesion, usuario_dispositivo, push_envio, v_push_destinatarios_zona
  FROM anon, authenticated;
