# data/raw/ingest

Salida del worker [`packages/worker/ingest.py`](../../../packages/worker/README.md). No editar a mano: regenerar con `python packages/worker/ingest.py all`.

- `lluvia_ideam.json`: lluvia IDEAM de Barranquilla (publicada en lote diario, con retraso).
- `lluvia_zonas.json`: cruce lluvia ↔ umbral por zona (stub de demo).
- `ungrd_atlantico.json`: emergencias UNGRD de Atlántico (2019 y 2025) y agregados.

Los archivos versionados son una foto del momento en que se corrió el worker (`generado_en`); la fuente de verdad es datos.gov.co.
