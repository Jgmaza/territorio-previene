# Despliegue — release `main` + dónde vive QVAC Fabric

**Owner:** @Jgmaza  
**Git:** features → PR → `dev` → release → PR **`dev` → `main`** (protegida).

## 1. Qué se despliega (dos piezas)

| Pieza | Qué es | Dónde encaja |
|-------|--------|--------------|
| **A. PWA** | Next.js `apps/web` (mapa, roles, `/api/qvac`, PDF, acceso) | Vercel (recomendado) o VPS Node |
| **B. Fabric QVAC** | `qvac serve --openai` (LLM) | **No** en Vercel serverless — Mac del equipo, VPS o GPU |

La PWA **nunca** embebe el modelo: solo llama a `QVAC_API_URL` desde el servidor (`qvacClient.ts`).

```text
Usuarios ──► PWA (main / Vercel)
                │
                ├── static: public/data/*.csv|geojson  (o Supabase)
                ├── /api/qvac  ──►  Fabric propio (preferido)  o  evento (dev)
                └── /api/pdf, /api/acceso
```

Detalle Fabric: [`QVAC_FABRIC_LOCAL.md`](QVAC_FABRIC_LOCAL.md).

## 2. Checklist antes del PR `dev` → `main`

- [ ] `dev` verde: PWA arranca (`pnpm dev`), tres roles navegables  
- [ ] Sin secretos en el árbol (`QVAC_API_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, códigos de acceso, `CEDULA_PEPPER`)  
- [ ] `.env.example` al día (sin valores reales)  
- [ ] Datos demo en `apps/web/public/data/` coherentes con `ponderado-v1`  
- [ ] Decisión documentada de **Fabric propio** vs endpoint evento para el día del pitch  
- [ ] Códigos institucionales de demo definidos (solo en secretos del host)  
- [ ] Issue/release notes: qué entra en este corte  

### Crear el release (cuando José lo pida)

```bash
git fetch origin
git checkout -B release/demo origin/dev
# si hace falta: bump docs / tag notes
gh pr create --base main --head release/demo \
  --title "release: demo Territorio Previene (dev → main)" \
  --body "$(cat <<'EOF'
## Summary
- Congela el MVP L1 de \`dev\` en \`main\` para demo/deploy.

## Test plan
- [ ] Smoke PWA en preview
- [ ] QVAC apunta a Fabric propio o documenta fallback
- [ ] Roles monitoreo/campo/familias OK

EOF
)"
```

No mergear a `main` sin revisión explícita del equipo.

## 3. Deploy PWA (Vercel)

**Proyecto:** `jose-mazas-projects/territorio-previene`  
**URL prod (CLI, 2026-12-10):** https://territorio-previene.vercel.app  
**Root del build:** `apps/web` (link local + `apps/web/vercel.json`).

### CI / CD

| Pieza | Estado |
|-------|--------|
| **CI** | GitHub Actions [`.github/workflows/ci-web.yml`](../.github/workflows/ci-web.yml) — test QVAC + `pnpm build` en PR/push `dev`/`main` |
| **CD** | Conectar el repo en Vercel → Production branch **`main`** → cada merge a `main` redeploy. Si Git no está conectado aún: Dashboard → Project → Settings → Git → Connect `Jgmaza/territorio-previene`, **Root Directory = `apps/web`**. Mientras tanto: `cd apps/web && npx vercel deploy --prod` |

### LLM momentáneo (evento + túnel Mac de José)

**Si no tenías el túnel configurado:** José arranca Fabric + `cloudflared` y reparte la URL `*.trycloudflare.com` → ponerla en `QVAC_API_URL_FALLBACK` (Vercel + `.env.local`). Pasos: [`ops/qvac-fabric/TUNNEL.md`](../ops/qvac-fabric/TUNNEL.md). Topología/reintentos: [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md). Owner smoke: **#91** (@danelmott).

**VPS gratis (mientras):** Oracle Always Free Ampere A1 (2 OCPU / 12 GB) con el mismo Fabric 0.6B y URL fija → [`ops/qvac-fabric/ORACLE_A1.md`](../ops/qvac-fabric/ORACLE_A1.md). Preferible como `QVAC_API_URL_FALLBACK` estable; el túnel Mac queda de emergencia / demo en sala.

| Variable | Valor demo |
|----------|------------|
| `QVAC_API_URL` | Endpoint evento `64.226.114.64` |
| `QVAC_API_TOKEN` | Token del evento |
| `QVAC_API_URL_FALLBACK` | Túnel Cloudflare → Fabric en la Mac de José |
| `QVAC_API_TOKEN_FALLBACK` | vacío (túnel / localhost) |

Smoke prod: `POST /api/qvac` → `source: qvac-fabric` (primario). Si el evento da 5xx → `qvac-fabric-fallback`.

Fabric local + costeo: [`ops/qvac-fabric/BENCH.md`](../ops/qvac-fabric/BENCH.md).

### Variables de entorno (Production / Preview) — ya cargadas en Vercel

| Variable | Obligatoria | Notas |
|----------|-------------|-------|
| `QVAC_MODE` | sí | `fabric` |
| `QVAC_API_URL` | sí | Primario: endpoint del evento |
| `QVAC_API_TOKEN` | sí (evento) | Token del hack |
| `QVAC_API_URL_FALLBACK` | sí (demo) | Túnel → Mac |
| `QVAC_API_TOKEN_FALLBACK` | no | vacío en trycloudflare |
| `QVAC_MAX_TOKENS` | recomendado | `2000` |
| `QVAC_TIMEOUT_MS` | recomendado | `60000` |
| `QVAC_TOOLS` | opcional | `off` si el Fabric propio no soporta tools aún |
| `ACCESO_CODIGO_MONITOREO` / `ACCESO_CODIGO_CAMPO` | sí en demo pública | Stopgap #75 — ver 1Password / equipo (también en `.env.local` local) |
| `SESION_SECRETO` | sí | Firmar cookies (≥16 chars) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` | opcional | Fallback a CSV en `public/data` si falla BD |
| `NEXT_PUBLIC_APP_URL` | recomendado | `https://territorio-previene.vercel.app` |

**Nunca** `NEXT_PUBLIC_` para service role ni token QVAC.

### Datos estáticos

Sin Supabase en prod: asegurar que el build incluye `apps/web/public/data/*` (plan, riesgo, geojson, score_meta).

## 4. Deploy Fabric (para no usar el servidor compartido)

### Opción recomendada hack → demo

1. José: `qvac serve --openai` en el M2 Pro ([guía](QVAC_FABRIC_LOCAL.md))  
2. Túnel HTTPS (Cloudflare Tunnel / Holesail / ngrok)  
3. Vercel `QVAC_API_URL=https://<tunel>/v1/chat/completions`  
4. En el pitch: “inferencia en hardware del equipo”  

### Opción 24/7 / jueces remotos

1. Arrendar **GPU** (o VPS si modelo chico)  
2. Instalar `@qvac/cli`, mismo `qvac.config.json`  
3. `qvac serve --openai` detrás de HTTPS + auth  
4. Apuntar Vercel a esa URL  
5. Apagar el uso del `64.226.114.64` en producción  

### Qué **no** hacer

- Meter OpenAI/Anthropic “porque el 503 molesta” → descalifica  
- Intentar cargar el 27B en serverless  
- Exponer Fabric sin auth a internet abierto  

## 5. Smoke test post-deploy

```bash
# PWA
curl -sS -o /dev/null -w "%{http_code}\n" "$NEXT_PUBLIC_APP_URL"

# Fabric (directo)
curl -sS "$QVAC_API_URL" -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Di: ok"}],"max_tokens":32}' | head -c 200

# QVAC vía PWA (con cookie de acceso si aplica)
# Abrir UI → Monitoreo → zona → QVAC → source debe ser qvac-fabric
```

| Resultado | Acción |
|-----------|--------|
| `source: qvac-fabric` | OK |
| `source: fallback-local` + `degraded: http_503` | Fabric caído o sigue apuntando al evento busy → cambiar URL |
| Login monitoreo falla | Revisar códigos / `SESSION_SECRET` |

## 6. Rollback

1. En Vercel: redeploy del deployment anterior de `main`  
2. O apuntar `QVAC_API_URL` otra vez al evento (solo si está sano) / a otro Fabric  
3. Revert PR en `main` solo con acuerdo del equipo  

## 7. Orden — demo MVP (corte 2026-12-10 → mañana)

**Estado:** DoD L1 en `MVP_L1.md` marcado. Fabric local probado (`ops/qvac-fabric`). PWA en `dev` (`pnpm dev` → :3000). José: **pitch + `INTEGRACION.md`**. Capa 2 solo si el smoke MVP pasa.

1. [x] Fabric en Mac + docs (`QVAC_FABRIC_LOCAL.md`, bench/costeo 1 día)  
2. [x] Túnel Cloudflare + `QVAC_API_URL_FALLBACK` (evento primario → Mac si 5xx/red)  
3. [ ] Smoke: 3 roles → QVAC `qvac-fabric` o `qvac-fabric-fallback` + Markdown legible  
4. [ ] Release: PR `dev` → `main` y/o URL demo (#80)  
5. [ ] Pitch ensayado + integración ≤3 pág. (José)  
6. [ ] (Opcional) GPU/7B solo si hace falta calidad en el pitch (~$2–7 / pocas horas)  
7. Go/no-go **capa 2** (cédula/push/SDK) después del MVP en vivo
