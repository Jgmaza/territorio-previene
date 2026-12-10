# Bench QVAC Fabric — Mac M2 Pro 16 GB

**Fecha:** 2026-12-10 · **Host:** Apple M2 Pro / 16 GB / Metal · **CLI:** `@qvac/cli` 0.15.x  
**Modelo:** `territorio` → `QWEN3_600M_INST_Q4` (Qwen3 0.6B Q4 GGUF)  
**Endpoint:** `http://127.0.0.1:11435/v1/chat/completions` (`qvac serve --openai`)

## Resultados medidos

| Escenario | Latencia media | Completion tokens | ≈ tokens/s | HTTP |
|-----------|----------------|-------------------|------------|------|
| Prompt corto (acciones monitoreo) | **~1.9 s** | 274–364 | **~170–183** | 200 |
| Prompt L1 Territorio (`max_tokens=2000`) | **~2.8 s** | 381–537 | **~164–175** | 200 |

Notas:

- El modelo ya estaba precargado en memoria al medir “cold”; la descarga del GGUF (~382 MB) ocurrió al primer `serve` y no entra en esas latencias.
- Default del 0.6B es **ctx 1024** (overflow con prompts L1+web). En `qvac.config.json` usar `"config": { "ctx_size": 4096 }` (**número**, no string; `ctxSize` camelCase lo rechaza el CLI).
- Prueba producto 2026-12-10: zona **ZI-05 Villa Paraíso** + señales IDEAM/prensa. Latencia ~3–4 s OK; **calidad interpretativa del 0.6B insuficiente** (pierde focal, contradice costos/plan). Para el pitch: subir a **7–8B Q4** en Mac o GPU.
- RAM unificada 16 GB: con apps abiertas el `doctor` avisa poca RAM libre; cerrar Chrome/IDEs pesados si se escala a 7–8B.

## Costeo vs alojamiento (precios públicos dic-2026)

| Opción | Hardware / modelo viable | Coste aprox. | Rendimiento esperado | Cuándo |
|--------|--------------------------|--------------|----------------------|--------|
| **Mac M2 Pro (esta máquina)** | 0.6B Q4 (medido); 7–8B Q4 posible con cuidado | **$0** compute (solo electricidad / no dormir) | **~170 tok/s** en 0.6B; 7B mucho más lento | Hack + demo en vivo |
| **Oracle Always Free A1** (2 OCPU / 12 GB ARM) | 0.6B cómodo; 7B Q4 lento | **$0** | CPU arm64; peor que Mac Metal | Fallback 24/7 — guía [`ORACLE_A1.md`](./ORACLE_A1.md) |
| **VPS CPU** (p.ej. DO Basic 8 GB / 4 vCPU) | 0.6B–2B; 7B Q4 justo | **~$48/mes** (~$0.07/h) | Lento (CPU); OK para pocas consultas/h | Demo ligera 24/7 sin GPU |
| **VPS CPU 16 GB** | Hasta ~7B Q4 a trompicones | **~$96/mes** | Mejor que 8 GB, sigue CPU | Equipo remoto sin Mac siempre on |
| **GPU RTX 4090** RunPod Community / Secure | 7B–27B cómodo | **$0.34 / $0.89 por hora** | Muy por encima del Mac en 7B+ | Pitch “nivel evento”, jueces 24/7 |
| **GPU marketplace** (Vast/Lium 4090) | Idem | **~$0.07–0.47/h** (variable) | Similar 4090; fiabilidad variable | Spot barato; apagar al acabar |

### Escenarios de gasto (orientativos)

| Uso | Mac + túnel | VPS 8 GB 24/7 | 4090 RunPod Community 8 h demo | 4090 24 h pitch+jueces |
|-----|-------------|-----------------|--------------------------------|-------------------------|
| Coste | ~$0 | ~$1.6/día · $48/mes | **~$2.7** | **~$8.2** |
| Calidad LLM | 0.6B (o 7B si cabe) | 0.6B–2B | 7B–27B | 7B–27B |
| Riesgo ops | Mac dormida / Wi‑Fi | Estabilidad buena | Apagar pod = $0 | Coste continuo |

**Veredicto para Territorio Previene (reto):**

1. **Ahora / demo en sala:** Mac M2 + `qvac serve` + túnel. Ya cumple Fabric propio; ~2–3 s por respuesta L1 con 0.6B.
2. **Si jueces piden calidad tipo evento (27B) o Mac no puede estar up:** GPU 4090 spot/community unas horas → **<$10** el día del pitch.
3. **VPS CPU solo** si quieren URL fija barata con modelo chico; no compite en tok/s ni en 27B.

Fuentes de precio (dic-2026): [RunPod pricing](https://www.runpod.io/pricing), [DigitalOcean Droplets](https://www.digitalocean.com/pricing/droplets), marketplace Vast/Lium vía agregadores.

## Cómo repetir el bench

```bash
cd ops/qvac-fabric
npm i
npx qvac serve --openai -p 11435 -H 127.0.0.1 --model territorio
# otra terminal:
curl -sS http://127.0.0.1:11435/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"territorio","messages":[{"role":"user","content":"Di solo: ok"}],"max_tokens":64}'
```
