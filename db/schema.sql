-- Territorio Previene — schema L1
-- Postgres 15+. PostGIS opcional (geometría en jsonb por defecto).
-- Docs: docs/SCHEMA_BD.md

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- A. Territorio (referencia mapa)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS zona (
  id_zona           text PRIMARY KEY,              -- ZI-01, ZD-02, ZF-01…
  tipo_amenaza      text NOT NULL
                    CHECK (tipo_amenaza IN ('inundacion', 'deslizamiento', 'incendio_forestal')),
  nombre_zona       text,
  nivel_amenaza     text,                          -- alta | media | baja (capa)
  umbral_lluvia_mm_h numeric,
  geojson           jsonb NOT NULL,                -- Feature Polygon/LineString
  centroide_lat     double precision,
  centroide_lon     double precision,
  fuente            text DEFAULT 'sample',
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inmueble_base (
  id_inmueble       text PRIMARY KEY,              -- INM-00045
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  barrio            text,
  localidad         text,
  latitud           double precision,
  longitud          double precision,
  fuente            text DEFAULT 'sample',
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inmueble_base_zona ON inmueble_base(id_zona);

-- ---------------------------------------------------------------------------
-- B. Score ponderado (snapshot publicado para mapa + LLM)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS model_run (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_version     text NOT NULL,                 -- ponderado-v1
  formula           text,
  pesos             jsonb,
  cortes            jsonb,
  indicadores       jsonb,                         -- score_meta.indicadores
  is_current        boolean NOT NULL DEFAULT false,
  source_note       text,                          -- 'score.py over data/clean'
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- Solo un run “publicado” a la vez (mapa / QVAC).
CREATE UNIQUE INDEX IF NOT EXISTS uq_model_run_current
  ON model_run ((is_current))
  WHERE is_current;

CREATE TABLE IF NOT EXISTS riesgo_inmueble (
  model_run_id      uuid NOT NULL REFERENCES model_run(id) ON DELETE CASCADE,
  id_inmueble       text NOT NULL,
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  barrio            text,
  localidad         text,
  tipo_amenaza      text NOT NULL,
  latitud           double precision,
  longitud          double precision,
  puntaje           numeric(6,2) NOT NULL,
  nivel             text NOT NULL
                    CHECK (nivel IN ('critico', 'alto', 'medio', 'bajo')),
  num_personas      integer,
  num_hogares       integer,
  menores_5         integer,
  adultos_mayores   integer,
  personas_discapacidad integer,
  factores_top      text,
  rank              integer,
  amenaza           numeric(6,4),
  vul_fisica        numeric(6,4),
  vul_social        numeric(6,4),
  exposicion        numeric(6,4),
  medida            text
                    CHECK (medida IN ('reubicar', 'mitigar', 'vigilar', 'comunicar')),
  puntaje_despues   numeric(6,2),
  nivel_despues     text,
  PRIMARY KEY (model_run_id, id_inmueble)
);

CREATE INDEX IF NOT EXISTS idx_riesgo_zona ON riesgo_inmueble(model_run_id, id_zona);
CREATE INDEX IF NOT EXISTS idx_riesgo_nivel ON riesgo_inmueble(model_run_id, nivel);

CREATE TABLE IF NOT EXISTS plan_zona (
  model_run_id      uuid NOT NULL REFERENCES model_run(id) ON DELETE CASCADE,
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  tipo_amenaza      text NOT NULL,
  medida            text NOT NULL,
  orden             integer NOT NULL,
  n_inmuebles       integer,
  n_hogares         integer,
  n_personas        integer,
  n_criticos        integer,
  n_altos           integer,
  vulnerables_criticos integer,
  menores_5_criticos integer,
  adultos_mayores_criticos integer,
  discapacidad_criticos integer,
  puntaje_promedio  numeric(6,2),
  n_reubicar        integer,
  n_mitigar         integer,
  n_vigilar         integer,
  n_comunicar       integer,
  personas_reubicar integer,
  personas_mitigar  integer,
  personas_vigilar  integer,
  personas_comunicar integer,
  meta_reduccion_criticos integer,
  meta_reduccion_personas integer,
  meta_reduccion_vulnerables integer,
  inmuebles_bajan_nivel integer,
  personas_bajan_nivel integer,
  puntaje_promedio_despues numeric(6,2),
  reduccion_riesgo_pct numeric(6,2),
  costo_mitigar_cop numeric,
  costo_reubicar_cop numeric,
  costo_visitas_cop numeric,
  costo_plan_cop numeric,
  costo_no_actuar_cop numeric,
  costo_oportunidad_estimado_cop numeric,
  justificacion     text,
  PRIMARY KEY (model_run_id, id_zona)
);

CREATE INDEX IF NOT EXISTS idx_plan_orden ON plan_zona(model_run_id, orden);

-- ---------------------------------------------------------------------------
-- C. Worker / ingest (datos recientes para el LLM)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ingest_run (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fuente            text NOT NULL
                    CHECK (fuente IN ('ideam_lluvia', 'ungrd', 'manual', 'all')),
  generado_en       timestamptz NOT NULL DEFAULT now(),
  retraso_horas     numeric,
  tiempo_real       boolean,
  ok                boolean NOT NULL DEFAULT true,
  nota              text,
  payload_meta      jsonb                          -- ventana, estados, etc.
);

CREATE TABLE IF NOT EXISTS lluvia_estacion (
  ingest_run_id     uuid NOT NULL REFERENCES ingest_run(id) ON DELETE CASCADE,
  codigo_estacion   text NOT NULL,
  nombre_estacion   text,
  latitud           double precision,
  longitud          double precision,
  mm_1h             numeric,
  mm_3h             numeric,
  mm_24h            numeric,
  mm_1h_max_24h     numeric,
  ultima_observacion timestamptz,
  serie_10min       jsonb,                         -- opcional
  PRIMARY KEY (ingest_run_id, codigo_estacion)
);

CREATE TABLE IF NOT EXISTS lluvia_zona (
  ingest_run_id     uuid NOT NULL REFERENCES ingest_run(id) ON DELETE CASCADE,
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  tipo_amenaza      text,
  estacion_ideam    text,
  estacion_nombre   text,
  distancia_km      numeric,
  umbral_mm_h       numeric,
  mm_1h             numeric,
  mm_1h_max_24h     numeric,
  ratio_umbral      numeric,
  estado            text NOT NULL
                    CHECK (estado IN ('sobre_umbral', 'vigilancia', 'normal', 'sin_umbral', 'sin_dato')),
  ultima_observacion timestamptz,
  PRIMARY KEY (ingest_run_id, id_zona)
);

CREATE INDEX IF NOT EXISTS idx_lluvia_zona_estado ON lluvia_zona(ingest_run_id, estado);

CREATE TABLE IF NOT EXISTS ungrd_evento (
  ingest_run_id     uuid NOT NULL REFERENCES ingest_run(id) ON DELETE CASCADE,
  evento_uid        text NOT NULL,                 -- hash o id estable del row
  fecha             date,
  departamento      text,
  municipio         text,
  evento            text,
  amenaza_reto      text,                          -- inundacion|deslizamiento|incendio_forestal|otro
  personas          integer,
  familias          integer,
  viviendas_destruidas integer,
  raw               jsonb,
  PRIMARY KEY (ingest_run_id, evento_uid)
);

CREATE TABLE IF NOT EXISTS ungrd_agregado (
  ingest_run_id     uuid NOT NULL REFERENCES ingest_run(id) ON DELETE CASCADE,
  clave             text NOT NULL,                 -- 'por_amenaza_reto.inundacion' | 'total' | …
  n_eventos         integer,
  personas          integer,
  familias          integer,
  payload           jsonb,
  PRIMARY KEY (ingest_run_id, clave)
);

-- Señales del worker como posibles accidentes / incidentes (no dictamen jurídico).
CREATE TABLE IF NOT EXISTS incidente_potencial (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ingest_run_id     uuid REFERENCES ingest_run(id) ON DELETE SET NULL,
  tipo              text NOT NULL
                    CHECK (tipo IN ('alerta_lluvia', 'evento_ungrd', 'umbrales_compuestos', 'otro')),
  severidad         text
                    CHECK (severidad IN ('info', 'vigilancia', 'sobre_umbral', 'critico', 'evento')),
  id_zona           text REFERENCES zona(id_zona),
  id_inmueble       text,                          -- raro en L1; útil si hay vínculo fino
  amenaza_reto      text
                    CHECK (amenaza_reto IS NULL OR amenaza_reto IN (
                      'inundacion', 'deslizamiento', 'incendio_forestal', 'otro')),
  titulo            text NOT NULL,
  detalle           jsonb NOT NULL DEFAULT '{}'::jsonb,
  fuente            text NOT NULL,                 -- ideam_lluvia | ungrd | score
  iniciado_en       timestamptz NOT NULL DEFAULT now(),
  vigente           boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_incidente_zona_vigente
  ON incidente_potencial(id_zona, vigente) WHERE vigente;

-- ---------------------------------------------------------------------------
-- D. Auth / roles (L1: cédula hasheada) + push L2
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS usuario (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cedula_hash       text NOT NULL UNIQUE,          -- HMAC-SHA256(pepper, cedula) O demo `login:<user>:scrypt$…`
  login             text,                          -- usuario institucional (admin, campo); null en ciudadanía
  password_hash     text,                          -- scrypt$salt$hash (solo institucional)
  app_rol           text NOT NULL
                    CHECK (app_rol IN ('monitoreo', 'campo', 'ciudadania')),
  id_zona           text REFERENCES zona(id_zona), -- vínculo de interés (ciudadanía / zona asignada)
  id_inmueble       text,                          -- vínculo predio (ciudadanía); sin FK dura a score
  activo            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_login ON usuario (login) WHERE login IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_usuario_rol ON usuario(app_rol) WHERE activo;
CREATE INDEX IF NOT EXISTS idx_usuario_zona ON usuario(id_zona) WHERE activo;

CREATE TABLE IF NOT EXISTS sesion (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id        uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash        text NOT NULL UNIQUE,
  expira_en         timestamptz NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sesion_usuario ON sesion(usuario_id);

-- Dispositivos que “contactaron” una cédula (opt-in push, capa 2).
CREATE TABLE IF NOT EXISTS usuario_dispositivo (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id        uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  plataforma        text NOT NULL CHECK (plataforma IN ('web_push', 'fcm', 'apns', 'otro')),
  push_token        text NOT NULL,
  consentimiento    boolean NOT NULL DEFAULT false,
  ultimo_contacto   timestamptz NOT NULL DEFAULT now(),
  activo            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, push_token)
);

-- Suscripción Web Push por ZONA, sin cédula (migración 20261210000300, #68): opt-in desde la consulta anónima.
-- `usuario_id` vincula la suscripción a la persona cuando exista el usuario por cédula (#105).
CREATE TABLE IF NOT EXISTS push_suscripcion (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint          text NOT NULL UNIQUE,          -- URL del servicio de push del navegador (FCM, Mozilla, Apple, WNS)
  p256dh            text NOT NULL,                 -- clave pública del navegador (base64url)
  auth              text NOT NULL,                 -- secreto de autenticación del navegador (base64url)
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  usuario_id        uuid REFERENCES usuario(id) ON DELETE SET NULL,
  consentimiento_en timestamptz NOT NULL DEFAULT now(),
  activo            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_suscripcion_zona ON push_suscripcion(id_zona) WHERE activo;

-- Auditoría de cada aviso. Destino: un dispositivo de usuario (cédula) o una suscripción por zona; null si se
-- dio de baja (la auditoría se conserva sin identificador del navegador).
CREATE TABLE IF NOT EXISTS push_envio (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_dispositivo_id uuid REFERENCES usuario_dispositivo(id) ON DELETE CASCADE,
  push_suscripcion_id uuid REFERENCES push_suscripcion(id) ON DELETE SET NULL,
  incidente_potencial_id uuid REFERENCES incidente_potencial(id) ON DELETE SET NULL,
  id_zona           text REFERENCES zona(id_zona),
  id_inmueble       text,
  titulo            text NOT NULL,
  cuerpo            text NOT NULL,
  payload           jsonb NOT NULL DEFAULT '{}'::jsonb,
  clave_dedupe      text,                          -- tipo:zona:severidad:día — un aviso por suscripción y clave
  estado            text NOT NULL DEFAULT 'pendiente'
                    CHECK (estado IN ('pendiente', 'enviado', 'fallido', 'omitido')),
  error             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  enviado_en        timestamptz,
  CONSTRAINT push_envio_un_destino CHECK (num_nonnulls(usuario_dispositivo_id, push_suscripcion_id) <= 1),
  CONSTRAINT push_envio_dedupe UNIQUE (push_suscripcion_id, clave_dedupe)
);

CREATE INDEX IF NOT EXISTS idx_push_envio_pendiente ON push_envio(created_at) WHERE estado = 'pendiente';

-- ---------------------------------------------------------------------------
-- E. Campo (sin PII)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS visita_campo (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_zona           text NOT NULL REFERENCES zona(id_zona),
  id_inmueble       text,                          -- opcional
  usuario_id        uuid REFERENCES usuario(id) ON DELETE SET NULL,
  estado            text NOT NULL
                    CHECK (estado IN ('pendiente', 'realizada', 'no_se_pudo')),
  checklist         jsonb NOT NULL DEFAULT '[]'::jsonb,
  notas             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Vistas: lo que mapa / QVAC deben leer
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_mapa_inmuebles_actual AS
SELECT r.*
FROM riesgo_inmueble r
JOIN model_run m ON m.id = r.model_run_id
WHERE m.is_current;

CREATE OR REPLACE VIEW v_mapa_plan_actual AS
SELECT p.*
FROM plan_zona p
JOIN model_run m ON m.id = p.model_run_id
WHERE m.is_current;

-- Última corrida de lluvia por zona (para badge + LLM)
CREATE OR REPLACE VIEW v_lluvia_zona_actual AS
SELECT lz.*
FROM lluvia_zona lz
JOIN ingest_run ir ON ir.id = lz.ingest_run_id
WHERE ir.fuente IN ('ideam_lluvia', 'all')
  AND ir.ok
  AND ir.generado_en = (
    SELECT max(generado_en) FROM ingest_run
    WHERE ok AND fuente IN ('ideam_lluvia', 'all')
  );

-- Contexto listo para armar prompt QVAC por zona (sin inmueble)
CREATE OR REPLACE VIEW v_qvac_contexto_zona AS
SELECT
  p.id_zona,
  p.tipo_amenaza,
  p.medida,
  p.orden,
  p.puntaje_promedio,
  p.n_criticos,
  p.n_personas,
  p.costo_oportunidad_estimado_cop,
  p.justificacion,
  m.model_version,
  m.indicadores AS score_indicadores,
  l.estado AS lluvia_estado,
  l.mm_1h_max_24h,
  l.umbral_mm_h,
  l.estacion_nombre,
  l.ratio_umbral,
  ir.generado_en AS lluvia_generado_en,
  ir.retraso_horas AS lluvia_retraso_horas,
  ir.tiempo_real AS lluvia_tiempo_real
FROM v_mapa_plan_actual p
JOIN model_run m ON m.is_current
LEFT JOIN v_lluvia_zona_actual l ON l.id_zona = p.id_zona
LEFT JOIN ingest_run ir ON ir.id = l.ingest_run_id;

-- Incidentes vigentes por zona (posibles accidentes / alertas worker)
CREATE OR REPLACE VIEW v_incidentes_zona_vigentes AS
SELECT *
FROM incidente_potencial
WHERE vigente
ORDER BY iniciado_en DESC;

-- Destinatarios push L2: dispositivos con consentimiento ligados a zona en riesgo
CREATE OR REPLACE VIEW v_push_destinatarios_zona AS
SELECT
  u.id AS usuario_id,
  u.app_rol,
  u.id_zona,
  u.id_inmueble,
  d.id AS dispositivo_id,
  d.plataforma,
  d.push_token
FROM usuario u
JOIN usuario_dispositivo d ON d.usuario_id = u.id
WHERE u.activo
  AND d.activo
  AND d.consentimiento
  AND u.app_rol = 'ciudadania';


-- ---------------------------------------------------------------------------
-- Funciones (migración 20261210000200_publicar_model_run.sql, issue #50)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION publicar_model_run(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  n_riesgo integer;
  n_plan   integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM model_run WHERE id = p_id) THEN
    RAISE EXCEPTION 'model_run % no existe', p_id USING ERRCODE = 'P0002';
  END IF;
  SELECT count(*) INTO n_riesgo FROM riesgo_inmueble WHERE model_run_id = p_id;
  SELECT count(*) INTO n_plan   FROM plan_zona       WHERE model_run_id = p_id;
  IF n_riesgo = 0 OR n_plan = 0 THEN
    RAISE EXCEPTION 'model_run % incompleto (riesgo_inmueble=%, plan_zona=%)', p_id, n_riesgo, n_plan
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE model_run SET is_current = false WHERE is_current AND id <> p_id;
  UPDATE model_run SET is_current = true  WHERE id = p_id;

  RETURN jsonb_build_object('model_run_id', p_id, 'riesgo_inmueble', n_riesgo, 'plan_zona', n_plan);
END;
$$;

REVOKE EXECUTE ON FUNCTION publicar_model_run(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION publicar_model_run(uuid) TO service_role;
