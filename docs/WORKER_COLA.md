# Worker: fetch + plan de mejoramiento con cola

**Owner:** @danelmott · código en `packages/worker/` · complementa [`SCHEMA_BD.md`](SCHEMA_BD.md) y [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md)

## Qué hace un ciclo

```text
FETCH      IDEAM lluvia (cada ciclo) + UNGRD (1×/día)  ->  data/raw/ingest/*.json   (+ Supabase con --bd)
ENCOLAR    1 tarea `plan_inmueble` por inmueble (910); idempotente: solo se rehace lo que cambió
PROCESAR   plan base determinista  +  narrativa QVAC Fabric (solo críticos y altos)
EXPORTAR   data/raw/ingest/planes_inmueble.json  (+ tabla plan_inmueble con --bd)
```

```bash
python3 packages/worker/worker.py ciclo                 # un ciclo completo
python3 packages/worker/worker.py ciclo --cada 60       # bucle cada 60 min
python3 packages/worker/worker.py ciclo --sin-fetch --sin-llm    # solo plan base (instantáneo, sin red)
python3 packages/worker/worker.py estado                # estado de la cola
python3 packages/worker/worker.py reintentar            # tareas muertas -> pendientes
```

## Por qué una cola

Cada narrativa es una llamada a Fabric de 3–7 s, y el servidor del evento a veces responde 503. Con 217 críticos y altos, hacerlo en línea bloquearía el ciclo y perdería el trabajo ante un fallo. La cola (`cola.py`, SQLite de la stdlib, archivo `data/worker/cola.sqlite`, ignorado por git) da:

- **Prioridad:** críticos (10) → altos (20) → medios (30) → bajos (40); a los de una zona con lluvia en `vigilancia` (−5) o `sobre_umbral` (−10) se les adelanta.
- **Idempotencia:** la clave es `plan:<id_inmueble>` y se compara la huella del payload; si el insumo no cambió, no se rehace (ni se vuelve a llamar a Fabric).
- **Reintentos:** espera 30 s, 60 s, 120 s… hasta 4 intentos y luego `muerto` (`reintentar` los devuelve).
- **Recuperación:** una tarea `en_proceso` cuyo arriendo (5 min) venció porque el worker murió vuelve a estar disponible.
- **Resultado parcial:** el plan base se guarda antes de llamar a Fabric; si la narrativa falla, el plan sigue disponible.

Un solo worker basta para el MVP. Con varios habría que pasar la cola a Postgres con `SKIP LOCKED`.

## Dos capas en el plan (a propósito)

| Capa | Quién la produce | Qué contiene | Dónde se usa |
|---|---|---|---|
| **Base** | Determinista: `ponderado-v1` + reglas (`plan.py`) | medida, puntaje esperado, `por_que`, `perfil` del inmueble, acciones con origen (`modelo`/`regla`), costo unitario de referencia | API, tools de QVAC y tabla de acciones del **PDF** |
| **Narrativa** | QVAC Fabric, opcional | 4–6 frases dirigidas a la familia que explican el plan citando rasgos de ESTA vivienda | texto del plan en el **reporte de riesgo (PDF)** y en la tarjeta del panel |

El LLM **explica, no decide**: recibe el plan base y no puede cambiar la medida ni agregar acciones. Su texto solo se guarda si (a) no contiene ninguna cifra, costo, enlace o teléfono que no esté en la base y (b) cita al menos dos rasgos propios del caso (material, estado, distancia al cauce, pendiente, barrio, vulnerables…), para que no sea un texto genérico (`narrativa_valida`); si no, queda la plantilla determinista y se anota `narrativa_descartada` (`cifras_no_verificadas:…` o `generica`). No se guarda una respuesta cortada por `max_tokens`.

### Reglas de acciones (referencia, a validar con gestores)

| Medida | Acciones |
|---|---|
| `reubicar` | confirmar en visita, programa de reubicación (135 M), preparación familiar |
| `mitigar` | mejoramiento estructural (28 M) + por amenaza: inundación → cauce ≤ 50 m y sin alcantarillado; deslizamiento → sin muro de contención y pendiente ≥ 30 %; incendio → vegetación ≤ 30 m |
| `vigilar` | visita técnica (350 mil), ocupación si es construcción nueva sin visita, primera visita |
| `comunicar` | alertas y preparación familiar |
| todas | confirmar vulnerables (si hay), completar material/estado si faltan |

Las obras colectivas (cauce, muro, drenaje de ladera, cortafuego) llevan `costo_nota` y **no** un costo inventado: el sample no trae longitudes ni áreas.

## Privacidad

El payload de la cola y el JSON de salida no llevan dirección, código predial, avalúo ni coordenadas. A Fabric solo va el plan base de un inmueble.

## Tabla propuesta `plan_inmueble` (para @Drave18 / @Jgmaza, #62)

No está en `db/schema.sql`; el worker la usa con `--bd` y, si no existe, falla con una pista sin perder el JSON.

```sql
CREATE TABLE IF NOT EXISTS plan_inmueble (
  id_inmueble        text NOT NULL,
  model_version      text NOT NULL,
  id_zona            text NOT NULL REFERENCES zona(id_zona),
  prioridad          text NOT NULL CHECK (prioridad IN ('urgente','alta','media','baja')),
  medida             text NOT NULL,
  nivel              text NOT NULL,
  puntaje            numeric(6,2),
  puntaje_despues    numeric(6,2),
  acciones           jsonb NOT NULL,
  por_que            jsonb,
  costo_estimado_cop numeric,
  narrativa          text,
  narrativa_origen   text NOT NULL CHECK (narrativa_origen IN ('plantilla','qvac-fabric')),
  generado_en        timestamptz NOT NULL,
  PRIMARY KEY (id_inmueble, model_version)
);
```

Con RLS como el resto: el rol `ciudadania` no debe leer esta tabla (es por inmueble).

## Pruebas

```bash
for t in cola plan worker persistir; do python3 packages/worker/tests/test_$t.py; done
```

`test_worker.py` levanta un Fabric falso en localhost: narrativa válida, cifra inventada descartada, 503, respuesta cortada, idempotencia, prioridad por lluvia y privacidad del payload. **No se probó contra el Fabric real** ni contra Supabase.
