"""Dispara los avisos push por zona (#68) después de persistir la lluvia. Solo stdlib.

El envío real (cifrado Web Push + VAPID) lo hace la web en POST /api/push/despachar: aquí solo se le avisa que
hay alertas nuevas. Repetir la llamada no duplica avisos (la web deduplica por zona, severidad y día).

    PUSH_DESPACHO_URL       https://territorio-previene.vercel.app/api/push/despachar
    PUSH_DESPACHO_SECRETO   el mismo valor que en la web (≥ 16 caracteres). Secreto: no va al repo ni a los logs.

Sin estas dos variables el push está apagado y `despachar` devuelve None (no es un error).
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request


class AvisosError(RuntimeError):
    pass


def despachar(env=None, timeout: int = 70) -> dict | None:
    env = os.environ if env is None else env
    url, secreto = env.get("PUSH_DESPACHO_URL", "").strip(), env.get("PUSH_DESPACHO_SECRETO", "").strip()
    if not url or not secreto:
        return None
    u = urllib.parse.urlparse(url)
    local = u.hostname in ("localhost", "127.0.0.1", "::1")
    if u.scheme != "https" and not (u.scheme == "http" and local):
        raise AvisosError("PUSH_DESPACHO_URL debe ser https (http solo en local)")
    req = urllib.request.Request(url, method="POST", data=b"{}", headers={
        "Authorization": f"Bearer {secreto}", "Content-Type": "application/json", "User-Agent": "territorio-previene-worker/1.0",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            msg = str(json.loads(e.read().decode("utf-8", "replace")).get("error", ""))[:200]
        except Exception:  # noqa: BLE001
            msg = ""
        e.close()
        pista = " (¿PUSH_DESPACHO_SECRETO igual en la web y el worker?)" if e.code == 401 else ""
        raise AvisosError(f"despacho push: HTTP {e.code} {msg}{pista}".strip()) from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise AvisosError(f"despacho push: sin conexión con la web ({type(e).__name__})") from None
