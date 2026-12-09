# risk-engine

Limpieza, score de riesgo y plan por zona.

**Owner oficial:** @Drave18  
**Bootstrap MVP:** `scripts/bootstrap_derived.py` (fórmula stub para desbloquear la PWA)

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

## Bootstrap de derived (stub para la PWA)

```bash
# desde la raíz del monorepo
python3 packages/risk-engine/scripts/bootstrap_derived.py
```

Escribe:

- `data/derived/riesgo_inmuebles.csv`
- `data/derived/plan_zonas.csv`
- `apps/web/public/data/` (copia para la PWA)

Reemplazar con el motor oficial cuando esté listo; mantener los mismos nombres de columnas.

## Pendiente

- Score de riesgo oficial → `data/derived/riesgo_inmuebles.csv`
- Plan por zona oficial → `data/derived/plan_zonas.csv`
- `rescore` / `retrain` para el cron
