# Fabric en Oracle Always Free (Ampere A1)

**Objetivo:** URL fija $0 para `QVAC_API_URL_FALLBACK` mientras la Mac + túnel siguen como respaldo de demo.

| | |
|--|--|
| Shape | `VM.Standard.A1.Flex` (**2 OCPU / 12 GB** ARM) |
| OS | **Ubuntu 22.04** Minimal (arm64) |
| QVAC | CLI `linux-arm64`, modelo `territorio` (0.6B Q4) |
| Puerto | `11435` (ingress + security list) |

Soportado por QVAC ([platform support](https://docs.qvac.tether.io/sdk/platform-support/): Linux arm64). Latencia **peor que Mac Metal**; calidad = mismo 0.6B.

## 0. Cuenta (solo vos — tarjeta + SMS)

1. Abrí https://www.oracle.com/cloud/free/ → **Start for free**.
2. Datos reales + tarjeta (hold de verificación, no cobro Always Free).
3. **Home region:** elegí con cuidado (no se cambia). Si Ashburn/Phoenix dan *out of capacity*, probá otra AD o región menos saturada.
4. Cuando el tenancy esté listo: Console → **Compute → Instances → Create instance**.

### Crear la VM

| Campo | Valor |
|-------|--------|
| Name | `tp-fabric` |
| Image | Canonical Ubuntu 22.04 (Minimal) **aarch64** |
| Shape | Ampere → `VM.Standard.A1.Flex` → **2 OCPU / 12 GB** |
| Networking | VCN default + **Assign public IPv4** |
| SSH keys | Pegá tu `~/.ssh/id_ed25519.pub` (o generá una) |
| Cloud-init | Opcional: pegá [`cloud-init-oracle.yaml`](./cloud-init-oracle.yaml) en *Advanced → Management → Cloud-init* |

**Security List / NSG** del subnet: ingress **TCP 22** (tu IP) + **TCP 11435** (0.0.0.0/0 o solo Vercel si preferís).

Si sale *Out of host capacity*: otra Availability Domain, esperar, o upgrade Pay-as-you-go (Always Free sigue $0 dentro del cupo).

## 1. SSH + install (sin cloud-init)

En tu Mac (repo):

```bash
# generar llave si no tenés
test -f ~/.ssh/id_ed25519 || ssh-keygen -t ed25519 -N '' -f ~/.ssh/id_ed25519

# tras crear la VM, anotá PUBLIC_IP
export FABRIC_HOST=ubuntu@PUBLIC_IP
ssh-copy-id -i ~/.ssh/id_ed25519.pub "$FABRIC_HOST"   # o ya pegaste la pub en la consola

scp ops/qvac-fabric/install-oracle.sh \
    ops/qvac-fabric/qvac-fabric.service \
    ops/qvac-fabric/qvac.config.json \
    "$FABRIC_HOST":~/

ssh "$FABRIC_HOST" 'bash ~/install-oracle.sh'
```

El script instala Node 22, `@qvac/cli`, copia config con **preload** (ayuda a no quedar &lt;20% RAM → reclaim Oracle), abre ufw 11435 y arranca systemd.

## 2. Smoke

```bash
curl -sS http://PUBLIC_IP:11435/v1/models
curl -sS http://PUBLIC_IP:11435/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"territorio","messages":[{"role":"user","content":"Di solo: ok"}],"max_tokens":32}'
```

## 3. Envs PWA / Vercel

```bash
QVAC_API_URL_FALLBACK=http://PUBLIC_IP:11435/v1/chat/completions
# o https:// si ponés Caddy/nginx + Let’s Encrypt delante
QVAC_API_TOKEN_FALLBACK=
```

Orden recomendado: **evento** primario → **Oracle** fallback → (opcional) túnel Mac como no documentado / emergencia. Actualizar Vercel Production+Preview y avisar en **#91**.

> Vercel llama desde el server: HTTP a IP pública funciona; si preferís HTTPS, añadí Caddy reverse-proxy en el mismo VM.

## 4. Anti-reclaim (Always Free)

Oracle puede reclamar si **7 días** con CPU p95 &lt;20%, red &lt;20% y (A1) **RAM &lt;20%**. Mitigación:

- `preload: true` en `qvac.config.json` (modelo en RAM).
- Dejar el servicio siempre up (`systemctl enable --now qvac-fabric`).
- Opcional: cron semanal que pegue a `/v1/models`.

## 5. Ops día a día

```bash
ssh ubuntu@PUBLIC_IP 'sudo systemctl status qvac-fabric --no-pager'
ssh ubuntu@PUBLIC_IP 'sudo journalctl -u qvac-fabric -n 80 --no-pager'
ssh ubuntu@PUBLIC_IP 'sudo systemctl restart qvac-fabric'
```

Apagar la Mac/túnel no tumba el fallback si Oracle está sano.

## Checklist

- [ ] Cuenta Oracle Always Free
- [ ] VM A1 2/12 Ubuntu 22 arm64 + IP pública
- [ ] Ingress 22 + 11435
- [ ] `install-oracle.sh` OK → `/v1/models` 200
- [ ] `QVAC_API_URL_FALLBACK` en Vercel + `.env.local`
- [ ] Comment en #91 con la IP (sin tokens)
