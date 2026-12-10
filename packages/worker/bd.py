"""Cliente mínimo de Supabase (PostgREST) para el worker. Solo stdlib.

Se conecta con la *service role key*: es un secreto de servidor (se salta RLS). Nunca va al navegador,
al repo ni a los logs. Variables de entorno:

    SUPABASE_URL                 https://<proyecto>.supabase.co   (o http://localhost:54321 con Supabase local)
    SUPABASE_SERVICE_ROLE_KEY    clave service_role del proyecto

Las tablas las crea db/schema.sql (issue #62); aquí solo se insertan y actualizan filas.
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request

LOTE = 500
MAX_ERROR = 400  # recorte del cuerpo de error: nunca se vuelca una respuesta larga ni cabeceras


class BDError(RuntimeError):
    pass


class Supabase:
    def __init__(self, url: str, key: str, timeout: int = 30):
        u = urllib.parse.urlparse(url)
        local = u.hostname in ("localhost", "127.0.0.1", "::1")
        if u.scheme != "https" and not (u.scheme == "http" and local):
            raise BDError("SUPABASE_URL debe ser https (http solo para Supabase local)")
        if not key:
            raise BDError("falta SUPABASE_SERVICE_ROLE_KEY")
        self.base = url.rstrip("/") + "/rest/v1"
        self._key = key
        self.timeout = timeout

    @classmethod
    def desde_env(cls, env=None) -> "Supabase":
        env = os.environ if env is None else env
        url, key = env.get("SUPABASE_URL", ""), env.get("SUPABASE_SERVICE_ROLE_KEY", "")
        if not url or not key:
            raise BDError("define SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para persistir en la BD")
        return cls(url, key)

    def _pedir(self, metodo: str, tabla: str, params: dict | None = None, cuerpo=None, prefer: str | None = None):
        q = ("?" + urllib.parse.urlencode(params)) if params else ""
        req = urllib.request.Request(
            f"{self.base}/{urllib.parse.quote(tabla)}{q}",
            method=metodo,
            data=None if cuerpo is None else json.dumps(cuerpo, ensure_ascii=False).encode(),
            headers={
                "apikey": self._key,
                "Authorization": f"Bearer {self._key}",
                "Content-Type": "application/json",
                "Prefer": prefer or "return=minimal",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            try:
                err = json.loads(e.read().decode("utf-8", "replace"))
                msg = f"{err.get('code', '')} {err.get('message', '')}".strip()
            except Exception:  # noqa: BLE001
                msg = ""
            pista = ""
            if "23503" in msg:
                pista = " (llave foránea: ¿ya se sembraron las zonas? ver #62)"
            elif e.code == 404 or "42P01" in msg or "PGRST205" in msg:
                pista = " (¿existe la tabla? aplicar db/schema.sql, #62)"
            elif e.code in (401, 403):
                pista = " (clave inválida o sin permisos)"
            e.close()
            raise BDError(f"{metodo} {tabla}: HTTP {e.code} {msg[:MAX_ERROR]}{pista}") from None
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            raise BDError(f"{metodo} {tabla}: sin conexión con Supabase ({type(e).__name__})") from None

    def insertar(self, tabla: str, filas: list[dict], on_conflict: str | None = None) -> int:
        """Con `on_conflict` ("col1,col2") hace upsert: actualiza la fila si ya existe esa llave."""
        params = {"on_conflict": on_conflict} if on_conflict else None
        prefer = "resolution=merge-duplicates,return=minimal" if on_conflict else None
        for i in range(0, len(filas), LOTE):
            self._pedir("POST", tabla, params=params, cuerpo=filas[i:i + LOTE], prefer=prefer)
        return len(filas)

    def actualizar(self, tabla: str, filtros: dict[str, str], datos: dict) -> None:
        """PATCH con filtros PostgREST, p. ej. {"vigente": "eq.true", "fuente": "eq.ideam_lluvia"}."""
        if not filtros:
            raise BDError("actualizar sin filtros no está permitido")
        self._pedir("PATCH", tabla, params=filtros, cuerpo=datos)

    def seleccionar(self, tabla: str, **params) -> list[dict]:
        return self._pedir("GET", tabla, params=params or None, prefer="count=none") or []

    def borrar(self, tabla: str, filtros: dict[str, str]) -> None:
        """DELETE con filtros PostgREST. Sin filtros no se permite (borraría la tabla entera)."""
        if not filtros:
            raise BDError("borrar sin filtros no está permitido")
        self._pedir("DELETE", tabla, params=filtros)

    def rpc(self, funcion: str, args: dict):
        """Llama una función SQL expuesta por PostgREST (POST /rpc/<funcion>) y devuelve su resultado."""
        return self._pedir("POST", f"rpc/{funcion}", cuerpo=args, prefer="return=representation")
