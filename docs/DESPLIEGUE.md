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

Vercel MCP del workspace puede requerir auth la primera vez.

1. Importar repo `Jgmaza/territorio-previene`  
2. **Root directory:** `apps/web`  
3. **Build:** `pnpm install && pnpm build` (o defaults Next)  
4. **Production branch:** `main`  
5. Preview opcional desde `dev`  

### Variables de entorno (Production)

| Variable | Obligatoria | Notas |
|----------|-------------|-------|
| `QVAC_MODE` | sí | `fabric` |
| `QVAC_API_URL` | sí | URL Fabric **propio** (túnel/GPU) o evento solo si no hay plan B |
| `QVAC_API_TOKEN` | si no es localhost | Token evento **o** token/basic que pongan delante de su Fabric |
| `QVAC_MAX_TOKENS` | recomendado | `2000` |
| `QVAC_TIMEOUT_MS` | recomendado | `60000` |
| `QVAC_TOOLS` | opcional | `off` si el Fabric propio no soporta tools aún |
| `ACCESO_CODIGO_MONITOREO` / `ACCESO_CODIGO_CAMPO` | sí en demo pública | Stopgap #75 |
| `SESSION_SECRET` (o el nombre que use `lib/acceso.ts`) | sí | Firmar cookies |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | opcional | Si quieren lectura BD; si no, CSV en `public/data` |
| `NEXT_PUBLIC_APP_URL` | recomendado | URL canónica del deploy |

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

## 7. Orden sugerido esta semana

1. Documentar y probar Fabric en Mac de José (esta guía + `QVAC_FABRIC_LOCAL.md`)  
2. Túnel de prueba + `pnpm dev` local apuntando al Fabric local  
3. Auth Vercel + project + env (sin merge aún)  
4. Cuando el equipo diga “release”: PR `dev` → `main` + deploy production  
5. (Opcional) Migrar Fabric de Mac → GPU si la demo necesita 24/7 o 27B  
