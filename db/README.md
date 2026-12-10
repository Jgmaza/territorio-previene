# db/ — Postgres / Supabase (issue #62)

Schema y diseño: [`docs/SCHEMA_BD.md`](../docs/SCHEMA_BD.md).

**Proyecto dedicado:** Supabase `territorio-previene` (ref `xqqussbytsumddlvsbmr`, us-east-1). Pedir acceso y secretos a @danelmott / @Jgmaza: nunca van al repo.

## Estructura

| Ruta | Qué es |
|------|--------|
| `db/schema.sql` | Referencia legible del schema L1 completo |
| `supabase/migrations/20261210000000_schema_l1.sql` | Migración versionada: copia literal de `db/schema.sql` al momento de #62 |
| `supabase/migrations/20261210000100_rls.sql` | RLS deny-by-default + vistas `security_invoker` + revoke en identidad/push |
| `supabase/migrations/20261210000200_publicar_model_run.sql` | Función `publicar_model_run(p_id)`: cambia el run actual del score de forma atómica (#50) |
| `db/seed/build_seed.py` | Genera `supabase/seed.sql` desde `data/clean` + `data/derived` (solo stdlib) |
| `supabase/seed.sql` | **Generado**: mapa (`zona`, `inmueble_base`) + score (`model_run` actual, `riesgo_inmueble`, `plan_zona`) |
| `supabase/config.toml` | Config del CLI de Supabase (stack local + seed) |

**Cambios de schema:** de aquí en adelante cada cambio es una migración **nueva** (`supabase migration new <nombre>`) y se refleja en `db/schema.sql`. No se editan migraciones ya aplicadas.

## Aplicar

```bash
supabase link --project-ref xqqussbytsumddlvsbmr      # pide la contraseña de la BD
supabase db push                                       # migraciones pendientes
supabase db push --include-seed                        # + seed.sql (solo si cambió)

# local (Docker): migraciones + seed desde cero
supabase start && supabase db reset
```

Sin CLI: `psql "$DATABASE_URL" -f supabase/seed.sql` (el seed es idempotente).

## Seeds

**Mapa + score** (dueño del seed de score: @Drave18, #50):

```bash
python packages/risk-engine/score.py        # regenera data/derived/
python db/seed/build_seed.py                # regenera supabase/seed.sql
psql "$DATABASE_URL" -f supabase/seed.sql   # o supabase db push --include-seed
```

- `zona`: una fila por `id_zona`. `geojson` guarda una **FeatureCollection** con todos los features de la zona (bandas de amenaza media/alta + `cauce` si hay); `nivel_amenaza` = la banda más alta; el centroide es el promedio de vértices de los polígonos (misma regla que el worker).
- El `model_run` del seed tiene UUID fijo (`00000000-0000-4000-8000-000000000001`): re-ejecutar lo reemplaza (cascade a `riesgo_inmueble` / `plan_zona`) y lo deja como único `is_current`.
- El seed es solo para una instalación nueva. **Los rescores se publican con `python packages/risk-engine/score.py --bd`** (#50): inserta un `model_run` **nuevo** y lo marca actual con `publicar_model_run(p_id)` (función de la migración `20261210000200`, solo `service_role`), en una sola transacción. Ojo: re-ejecutar el seed vuelve a marcar como actual el run del seed.

**Ingest + incidentes** (dueño: @danelmott, #64 / PR #71): los escribe el worker por PostgREST:

```bash
python packages/worker/ingest.py all --bd
```

Llena `ingest_run`, `lluvia_*`, `ungrd_*` y materializa `incidente_potencial` (lluvia en `vigilancia`/`sobre_umbral` → `alerta_lluvia`; evento UNGRD de los últimos 30 días → `evento_ungrd`).

Estado esperado tras el seed inicial (2026-12-10):

| Tabla / vista | Filas |
|---|---|
| zona / plan_zona / v_qvac_contexto_zona | 14 |
| inmueble_base / riesgo_inmueble / v_mapa_inmuebles_actual | 910 |
| model_run (is_current) | 1 |
| ingest_run (ok) | 2 |
| lluvia_estacion / lluvia_zona / v_lluvia_zona_actual | 3 / 14 / 14 |
| ungrd_evento / ungrd_agregado | 128 / 26 |
| incidente_potencial | 0: todas las zonas en `normal`/`sin_umbral` y el último evento UNGRD es del 2025-12-30 |

## Variables (solo en secretos)

Plantilla en [`.env.example`](../.env.example) (sin valores). Los valores reales van en `.env` local (gitignored) o en los secretos del deploy.

| Variable | La usa | Nota |
|----------|--------|------|
| `DATABASE_URL` | psql, scripts, backend con driver Postgres | Pooler de Supabase (`:6543`). Solo servidor |
| `SUPABASE_URL` | worker, `/api/*` | Pública, pero no hace falta exponerla |
| `SUPABASE_SERVICE_ROLE_KEY` | worker, `/api/*` | **Se salta RLS.** Nunca `NEXT_PUBLIC_*`, nunca al navegador |
| `CEDULA_PEPPER` | `/api/auth` (login por cédula) | `cedula_hash = HMAC-SHA256(CEDULA_PEPPER, cedula_normalizada)`, normalizada = solo dígitos. Rotarlo invalida todos los hashes |

La cédula **nunca** se guarda ni se loguea en claro (Ley 1581).

## RLS y plan por `app_rol`

### L1 (estado actual: migración `_rls.sql`)

- RLS **activo en las 16 tablas y sin políticas**: las llaves `anon` / `authenticated` no leen ni escriben **nada**.
- Las 6 vistas son `security_invoker = true`: respetan el RLS de las tablas base (sin eso corren como `postgres` y exponen todo).
- `usuario`, `sesion`, `usuario_dispositivo`, `push_envio` y `v_push_destinatarios_zona` además tienen `REVOKE ALL` para `anon`/`authenticated`, así que PostgREST responde 401.
- **Todo acceso pasa por el servidor** con la service role: `/api/*` de la web valida la sesión (`sesion.token_hash`), lee `usuario.app_rol` y filtra por rol en código. QVAC nunca recibe SQL ni credenciales (L1 = context injection por id).

Comprobación:

```bash
curl "$SUPABASE_URL/rest/v1/usuario" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"  # 401
curl "$SUPABASE_URL/rest/v1/zona?select=id_zona" -H "apikey: $ANON" ...                    # []
```

### L2 (plan, no implementado)

El backend emite un JWT (compatible con Supabase) con los claims `app_rol` y `usuario_id`, y las políticas RLS se agregan en una migración nueva:

| Tabla / vista | `monitoreo` | `campo` | `ciudadania` |
|---------------|-------------|---------|--------------|
| `zona`, `v_mapa_plan_actual`, `v_lluvia_zona_actual`, `v_incidentes_zona_vigentes` | lee todo | lee todo | lee **solo su `id_zona`** |
| `riesgo_inmueble` / `v_mapa_inmuebles_actual` | lee todo | lee todo | **solo su `id_inmueble`**, nunca predios ajenos |
| `plan_zona` (costos) | lee | lee | agregados de su zona, sin costos |
| `visita_campo` | lee todo | inserta/edita donde `usuario_id = auth.uid()` | — |
| `ingest_*`, `ungrd_*`, `model_run` | lee | lee | — |
| `usuario`, `sesion`, `usuario_dispositivo`, `push_envio` | — (solo servidor) | — | su propio dispositivo (`usuario_id = jwt.usuario_id`) |

Las escrituras de score, ingest e incidentes siguen siendo **solo service role** (risk-engine y worker).
