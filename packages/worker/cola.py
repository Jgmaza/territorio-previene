"""Cola de trabajos del worker sobre SQLite (stdlib). Un archivo local, sin servidor ni dependencias.

Por qué una cola: generar el plan de mejoramiento de cada inmueble pasa por QVAC Fabric (3-7 s por llamada,
y el servidor del evento a veces responde 503). La cola da reintentos con espera creciente, prioridad
(críticos primero), idempotencia (no se rehace lo que no cambió) y recuperación si el worker se cae a medias.

Estados: pendiente -> en_proceso -> hecho | (error -> pendiente con espera) | muerto (agotó intentos).
Una tarea `en_proceso` cuyo arriendo venció (el worker murió) vuelve a estar disponible.
Con varios workers a la vez hay que pasar a Postgres con SKIP LOCKED; para uno solo, esto basta.
"""
from __future__ import annotations

import hashlib
import json
import sqlite3
import time
from pathlib import Path

ESPERA_BASE_S = 30
ESPERA_MAX_S = 1800
ARRIENDO_S = 300


def huella(payload: dict) -> str:
    return hashlib.sha1(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class Cola:
    def __init__(self, ruta: str | Path = ":memory:"):
        if str(ruta) != ":memory:":
            Path(ruta).parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(str(ruta), isolation_level=None)  # autocommit; transacciones explícitas abajo
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("""CREATE TABLE IF NOT EXISTS tarea (
            id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, clave TEXT NOT NULL UNIQUE,
            payload TEXT NOT NULL, huella TEXT NOT NULL, prioridad INTEGER NOT NULL DEFAULT 50,
            estado TEXT NOT NULL DEFAULT 'pendiente', intentos INTEGER NOT NULL DEFAULT 0,
            max_intentos INTEGER NOT NULL DEFAULT 4, disponible_en REAL NOT NULL DEFAULT 0,
            arriendo_hasta REAL, ultimo_error TEXT, resultado TEXT, actualizada_en REAL NOT NULL)""")
        self.db.execute("CREATE INDEX IF NOT EXISTS idx_tarea_cola ON tarea(estado, prioridad, id)")

    def cerrar(self):
        self.db.close()

    def encolar(self, tipo: str, clave: str, payload: dict, prioridad: int = 50, max_intentos: int = 4,
                ahora: float | None = None) -> str:
        """'nueva' | 'cambiada' | 'igual' | 'en_proceso'. Idempotente por `clave`: si el payload no cambió no se rehace."""
        ahora = time.time() if ahora is None else ahora
        h, cuerpo = huella(payload), json.dumps(payload, ensure_ascii=False)
        self.db.execute("BEGIN IMMEDIATE")
        try:
            f = self.db.execute("SELECT id, huella, estado FROM tarea WHERE clave=?", (clave,)).fetchone()
            if f is None:
                self.db.execute(
                    "INSERT INTO tarea(tipo,clave,payload,huella,prioridad,max_intentos,actualizada_en) VALUES(?,?,?,?,?,?,?)",
                    (tipo, clave, cuerpo, h, prioridad, max_intentos, ahora))
                r = "nueva"
            elif f["estado"] == "en_proceso":
                r = "en_proceso"
            elif f["huella"] != h:
                self.db.execute(
                    "UPDATE tarea SET payload=?,huella=?,prioridad=?,estado='pendiente',intentos=0,disponible_en=0,"
                    "arriendo_hasta=NULL,ultimo_error=NULL,resultado=NULL,actualizada_en=? WHERE id=?", (cuerpo, h, prioridad, ahora, f["id"]))
                r = "cambiada"
            else:
                if f["estado"] == "pendiente":  # misma tarea: solo puede subir de prioridad
                    self.db.execute("UPDATE tarea SET prioridad=MIN(prioridad,?) WHERE id=?", (prioridad, f["id"]))
                r = "igual"
            self.db.execute("COMMIT")
            return r
        except Exception:
            self.db.execute("ROLLBACK")
            raise

    def reclamar(self, ahora: float | None = None, arriendo_s: float = ARRIENDO_S) -> dict | None:
        """Toma la tarea disponible de mayor prioridad (número menor) y le pone un arriendo."""
        ahora = time.time() if ahora is None else ahora
        self.db.execute("BEGIN IMMEDIATE")
        try:
            f = self.db.execute(
                "SELECT * FROM tarea WHERE (estado='pendiente' AND disponible_en<=?) "
                "OR (estado='en_proceso' AND arriendo_hasta<?) ORDER BY prioridad, id LIMIT 1", (ahora, ahora)).fetchone()
            if f is not None:
                self.db.execute(
                    "UPDATE tarea SET estado='en_proceso', intentos=intentos+1, arriendo_hasta=?, actualizada_en=? WHERE id=?",
                    (ahora + arriendo_s, ahora, f["id"]))
            self.db.execute("COMMIT")
        except Exception:
            self.db.execute("ROLLBACK")
            raise
        if f is None:
            return None
        t = dict(f)
        t["payload"] = json.loads(t["payload"])
        t["intentos"] += 1
        t["resultado"] = json.loads(t["resultado"]) if t["resultado"] else None
        return t

    def guardar_resultado(self, id_: int, resultado: dict) -> None:
        """Guarda un resultado parcial (p. ej. el plan base) sin cerrar la tarea."""
        self.db.execute("UPDATE tarea SET resultado=? WHERE id=?", (json.dumps(resultado, ensure_ascii=False), id_))

    def completar(self, id_: int, ahora: float | None = None) -> None:
        self.db.execute("UPDATE tarea SET estado='hecho', arriendo_hasta=NULL, ultimo_error=NULL, actualizada_en=? WHERE id=?",
                        (time.time() if ahora is None else ahora, id_))

    def fallar(self, id_: int, error: str, ahora: float | None = None) -> str:
        """Reintenta con espera creciente (30 s, 60 s, 120 s…) y, agotados los intentos, la marca `muerto`."""
        ahora = time.time() if ahora is None else ahora
        f = self.db.execute("SELECT intentos, max_intentos FROM tarea WHERE id=?", (id_,)).fetchone()
        if f["intentos"] >= f["max_intentos"]:
            estado, espera = "muerto", 0
        else:
            estado, espera = "pendiente", min(ESPERA_BASE_S * 2 ** (f["intentos"] - 1), ESPERA_MAX_S)
        self.db.execute(
            "UPDATE tarea SET estado=?, disponible_en=?, arriendo_hasta=NULL, ultimo_error=?, actualizada_en=? WHERE id=?",
            (estado, ahora + espera, error[:300], ahora, id_))
        return estado

    def reintentar_muertas(self, tipo: str | None = None) -> int:
        cur = self.db.execute(
            "UPDATE tarea SET estado='pendiente', intentos=0, disponible_en=0, ultimo_error=NULL "
            "WHERE estado='muerto' AND (? IS NULL OR tipo=?)", (tipo, tipo))
        return cur.rowcount

    def resumen(self) -> dict[str, int]:
        return {r["estado"]: r["n"] for r in self.db.execute("SELECT estado, COUNT(*) n FROM tarea GROUP BY estado")}

    def resultados(self, tipo: str) -> list[dict]:
        """Resultado de toda tarea de ese tipo que tenga uno (aunque esté pendiente o muerta: el plan base sirve igual)."""
        return [json.loads(r["resultado"]) for r in
                self.db.execute("SELECT resultado FROM tarea WHERE tipo=? AND resultado IS NOT NULL ORDER BY id", (tipo,))]
