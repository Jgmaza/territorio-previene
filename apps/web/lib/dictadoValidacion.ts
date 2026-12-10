/**
 * Utilidades puras para revisar texto dictado con QVAC local antes de guardarlo en Campo.
 * Evita que errores fonéticos del modelo (p. ej. "ZI-01" -> "FI01") queden sin aviso.
 */

const ZONAS_PLAN_POR_DEFECTO = new Set([
  "ZI-01", "ZI-02", "ZI-03", "ZI-04", "ZI-05", "ZI-06", "ZI-07",
  "ZD-01", "ZD-02", "ZD-03", "ZD-04", "ZD-05",
  "ZF-01", "ZF-02",
]);

const PATRON_CODIGO_ZONA = /\b([A-Za-z]{2})-?(\d{2})\b/g;

export function detectarCodigosZonaSospechosos(
  texto: string,
  zonasValidas?: Iterable<string>,
): { sospechosos: string[]; validos: string[] } {
  const conjunto = zonasValidas
    ? new Set(Array.from(zonasValidas, (z) => z.trim().toUpperCase()))
    : ZONAS_PLAN_POR_DEFECTO;

  const sospechosos = new Set<string>();
  const validos = new Set<string>();

  for (const match of texto.matchAll(PATRON_CODIGO_ZONA)) {
    const raw = match[0].toUpperCase();
    const normalizado = `${match[1].toUpperCase()}-${match[2]}`;
    if (conjunto.has(normalizado)) {
      validos.add(normalizado);
    } else {
      sospechosos.add(raw);
    }
  }

  return {
    sospechosos: Array.from(sospechosos),
    validos: Array.from(validos),
  };
}

export function normalizarNotasDictadas(actual: string, transcrito: string, maxLen = 500): string {
  const limpio = transcrito.replace(/\s+/g, " ").trim();
  if (!limpio) return actual.slice(0, maxLen);
  const base = actual.trim();
  const combinado = base ? `${base} ${limpio}` : limpio;
  return combinado.slice(0, maxLen);
}
