"""Cliente mínimo de QVAC Fabric (API compatible con OpenAI) para el worker. Solo stdlib.

Mismas reglas que apps/web/lib/qvacClient.ts: token solo por entorno (nunca en logs ni errores), solo
`content` (nunca `reasoning_content`), se quita <think>…</think>, un reintento ante red/5xx/429, y una
respuesta cortada por `max_tokens` se rechaza (no se guarda una narrativa a medias).
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request

URL_DEFECTO = "https://64.226.114.64/v1/chat/completions"


class FabricError(RuntimeError):
    def __init__(self, motivo: str):
        super().__init__(motivo)
        self.motivo = motivo


def config(env=None) -> dict:
    env = os.environ if env is None else env
    return {
        "url": env.get("QVAC_API_URL") or URL_DEFECTO,
        "token": env.get("QVAC_API_TOKEN", ""),
        "model": env.get("QVAC_MODEL") or None,
        "timeout": (int(env.get("QVAC_TIMEOUT_MS") or 30000)) / 1000,
        "max_tokens": int(env.get("QVAC_MAX_TOKENS") or 2000),
        "apagado": (env.get("QVAC_MODE") or "fabric").lower() == "off",
    }


def _local(url: str) -> bool:
    return urllib.parse.urlparse(url).hostname in ("localhost", "127.0.0.1", "::1")


def limpiar(s: str) -> str:
    s = re.sub(r"<think>[\s\S]*?</think>", "", s, flags=re.I)
    return re.sub(r"^[\s\S]*</think>", "", s, flags=re.I).strip()


def _una_vez(cfg: dict, system: str, user: str) -> str:
    req = urllib.request.Request(
        cfg["url"], method="POST",
        data=json.dumps({**({"model": cfg["model"]} if cfg["model"] else {}), "temperature": 0.3,
                         "max_tokens": cfg["max_tokens"],
                         "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}).encode(),
        headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {cfg['token']}"} if cfg["token"] else {})})
    try:
        with urllib.request.urlopen(req, timeout=cfg["timeout"]) as r:
            data = json.loads(r.read())
    except urllib.error.HTTPError as e:
        e.close()
        raise FabricError(f"http_{e.code}") from None
    except TimeoutError:
        raise FabricError("timeout") from None
    except (urllib.error.URLError, OSError):
        raise FabricError("red") from None
    ch = (data.get("choices") or [{}])[0]
    texto = limpiar(str((ch.get("message") or {}).get("content") or ""))
    if ch.get("finish_reason") == "length":
        raise FabricError("truncada")
    if not texto:
        raise FabricError("respuesta_vacia")
    return texto


def preguntar(system: str, user: str, cfg: dict | None = None) -> str:
    cfg = cfg or config()
    if cfg["apagado"]:
        raise FabricError("desactivado")
    if not cfg["token"] and not _local(cfg["url"]):
        raise FabricError("sin_token")
    try:
        return _una_vez(cfg, system, user)
    except FabricError as e:
        if not (e.motivo in ("red", "timeout") or e.motivo == "http_429" or e.motivo.startswith("http_5")):
            raise
        time.sleep(0.8)
        return _una_vez(cfg, system, user)
