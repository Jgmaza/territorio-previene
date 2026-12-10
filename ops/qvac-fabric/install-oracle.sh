#!/usr/bin/env bash
# Instala QVAC Fabric en Ubuntu 22.04 arm64 (Oracle A1 Always Free).
# Uso (en la VM): bash ~/install-oracle.sh
set -euo pipefail

PORT="${QVAC_PORT:-11435}"
APP_DIR="${QVAC_APP_DIR:-/opt/qvac-fabric}"
NODE_MAJOR=22

echo "==> Host: $(uname -m) $(lsb_release -ds 2>/dev/null || true)"
arch="$(uname -m)"
if [[ "$arch" != "aarch64" && "$arch" != "arm64" ]]; then
  echo "WARN: se esperaba arm64/aarch64 (Ampere A1). Seguí solo si sabés que hay prebuild linux-$(uname -m)."
fi

export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg ufw libatomic1 build-essential

if ! command -v node >/dev/null 2>&1 || ! node -v | grep -qE "v(${NODE_MAJOR}\.(2[1-9]|[3-9][0-9])|2[4-9]\.)"; then
  echo "==> Node.js ${NODE_MAJOR}.x"
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v
npm -v

echo "==> App dir ${APP_DIR}"
sudo mkdir -p "$APP_DIR"
sudo chown "$USER:$USER" "$APP_DIR"

# Copiar config desde home si vino por scp
if [[ -f "$HOME/qvac.config.json" ]]; then
  cp "$HOME/qvac.config.json" "$APP_DIR/qvac.config.json"
elif [[ ! -f "$APP_DIR/qvac.config.json" ]]; then
  cat >"$APP_DIR/qvac.config.json" <<'EOF'
{
  "serve": {
    "models": {
      "territorio": {
        "model": "QWEN3_600M_INST_Q4",
        "default": true,
        "preload": true,
        "config": { "ctx_size": 4096 }
      }
    }
  }
}
EOF
fi

cd "$APP_DIR"
if [[ ! -f package.json ]]; then
  cat >package.json <<'EOF'
{
  "name": "qvac-fabric-oracle",
  "private": true,
  "dependencies": { "@qvac/cli": "^0.15.0" }
}
EOF
fi
npm install

echo "==> Doctor (informativo)"
npx qvac doctor || true

UNIT_SRC="$HOME/qvac-fabric.service"
UNIT_DST=/etc/systemd/system/qvac-fabric.service
if [[ -f "$UNIT_SRC" ]]; then
  # Ajustar User= al usuario actual
  sed "s/^User=.*/User=${USER}/; s|^WorkingDirectory=.*|WorkingDirectory=${APP_DIR}|; s|^Environment=PATH=.*|Environment=PATH=/usr/bin:/bin:${APP_DIR}/node_modules/.bin|" \
    "$UNIT_SRC" | sudo tee "$UNIT_DST" >/dev/null
else
  sudo tee "$UNIT_DST" >/dev/null <<EOF
[Unit]
Description=QVAC Fabric (Territorio Previene)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PATH=/usr/bin:/bin:${APP_DIR}/node_modules/.bin
ExecStart=${APP_DIR}/node_modules/.bin/qvac serve --openai -p ${PORT} -H 0.0.0.0 --model territorio
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF
fi

echo "==> Firewall"
sudo ufw allow OpenSSH || true
sudo ufw allow "${PORT}/tcp" || true
sudo ufw --force enable || true

echo "==> systemd"
sudo systemctl daemon-reload
sudo systemctl enable --now qvac-fabric
sleep 3
sudo systemctl --no-pager --full status qvac-fabric || true

echo "==> Local smoke"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sf "http://127.0.0.1:${PORT}/v1/models" >/tmp/qvac-models.json; then
    cat /tmp/qvac-models.json
    echo
    echo "OK — escuchar en 0.0.0.0:${PORT}. Abrí Security List OCI (TCP ${PORT}) y probá desde fuera."
    exit 0
  fi
  sleep 3
done
echo "FAIL: /v1/models no respondió. journalctl -u qvac-fabric -n 100"
sudo journalctl -u qvac-fabric -n 100 --no-pager || true
exit 1
