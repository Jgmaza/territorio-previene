# risk-engine

Limpieza, score de riesgo y plan por zona.

**Owner oficial:** @Drave18  
**Modelo:** suma ponderada explicable `ponderado-v1` — [`docs/MODELO_RIESGO.md`](../../docs/MODELO_RIESGO.md)

Salidas en `data/clean` y `data/derived` (ver `data/raw/sample_datos_reto_prevencion/README.md` y `docs/CAPAS_DATOS.md`).

## Limpieza del sample (`clean_sample.py`)

```bash
pip install -r packages/risk-engine/requirements.txt
python packages/risk-engine/clean_sample.py            # raw -> data/clean/
python packages/risk-engine/clean_sample.py --raw <dir> --out <dir>
```

- Lee `data/raw/sample_datos_reto_prevencion/` (inmutable) y escribe en `data/clean/` los 7 archivos del sample (`inmuebles`, `hogares`, `zonas_amenaza.geojson`, `eventos_historicos`, `estaciones_lluvia`, `lluvia_horaria_sep2026`, `costos_referencia`), más `estaciones_zonas.csv` (estación–zona–umbral, para la alerta de lluvia) y `REPORTE_LIMPIEZA.md`.
- Trata los errores intencionales que lista `data/raw/sample_datos_reto_prevencion/README.md`: duplicados, lat/lon invertidas, barrios en MAYÚSCULAS, vacíos en `estado_estructural` / `material_predominante` (→ `"Sin dato"` + flag) y construcciones 2026 (flags `construccion_nueva`, `nueva_sin_visita`).
- Marca con flags, sin corregir, inconsistencias que el sample no declara: `evento_antes_construccion`, `visita_antes_construccion` (inmuebles) y `fuera_de_zona` (eventos).
- Elimina los eventos con fecha posterior a la fecha de corte (`--fecha-corte AAAA-MM-DD`, default: hoy).
- Valida con asserts (ids únicos, bbox, FK hogares, totales inmueble = suma hogares, GeoJSON, zonas y estaciones existentes, lluvia sin negativos/vacíos/huecos, costos positivos). Exit code 1 si algo no cuadra.
- Reutilizable desde el job de ingesta: `from clean_sample import clean_sample; clean_sample(raw_dir, out_dir)`.
- Solo depende de pandas + stdlib. Rerun sobre el mismo raw produce la misma salida.

## Puntaje y plan (`score.py`)

```bash
python packages/risk-engine/clean_sample.py   # raw -> data/clean/
python packages/risk-engine/score.py          # data/clean -> data/derived/ + apps/web/public/data/
python packages/risk-engine/score.py --clean <dir> --out <dir> [--out <dir> ...]
```

- `Riesgo = 100 · Amenaza × (0.5 · Vul_física + 0.5 · Vul_social) × Exposición`, cada componente en 0–1. Pesos, cortes y reglas: [`docs/MODELO_RIESGO.md`](../../docs/MODELO_RIESGO.md).
- Escribe `riesgo_inmuebles.csv` (puntaje, nivel, rank, `factores_top`, medida por inmueble), `plan_zonas.csv` (medida, orden, meta de reducción, costos) y `score_meta.json` (`model_version`, pesos, indicadores).
- La meta de reducción se calcula recalculando el puntaje con cada medida aplicada (mejoramiento estructural o reubicación).
- Valida con asserts (puntaje 0–100, componentes 0–1, rank 1..n, toda zona con plan, ninguna medida sube el puntaje). Exit code 1 si algo no cuadra.
- Rescore desde el cron: `from score import score; score(clean_dir, out_dirs)`. Mismo `data/clean` => misma salida.

```bash
python packages/risk-engine/scripts/validar_score.py   # dirección de variables + sensibilidad ±20 % de pesos
```

## Persistencia BD (`--bd`, issue #50)

```bash
python packages/risk-engine/score.py --bd           # CSV + publica el run en Supabase
python packages/risk-engine/score.py --bd --forzar  # publica aunque no haya cambios
python packages/risk-engine/tests/test_persistir_score.py
```

- Dual-write L1: los CSV siguen siendo la fuente y el fallback de la PWA; `persistir_score.py` carga en la BD **exactamente** lo que quedó en `data/derived`.
- Escribe `model_run` (`score_meta` → `pesos`, `cortes`, `indicadores` en jsonb) + `riesgo_inmueble` + `plan_zona` y publica con la función `publicar_model_run` (desmarca el run anterior y marca el nuevo en una sola transacción). No toca `incidente_potencial` (worker, #64).
- `source_note = "score.py sha256:<huella de los 3 archivos>"`: si el run actual ya tiene esa huella no se escribe nada, así un cron no acumula runs idénticos.
- Si la BD falla: CSV conservados, se borra el run a medias, exit code 1.
- Variables: `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (ver [`db/README.md`](../../db/README.md)). Reusa el cliente `packages/worker/bd.py`.

## Pendiente

- Contrato JSON de contexto para QVAC (con @danelmott)
