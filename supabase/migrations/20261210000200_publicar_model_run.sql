-- Territorio Previene — publicar un model_run del score (issue #50)
-- Cambia el run "actual" (mapa / QVAC) en una sola transacción: nunca queda un instante sin
-- run current ni con dos. Solo service_role (risk-engine, score.py --bd) puede llamarla.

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
