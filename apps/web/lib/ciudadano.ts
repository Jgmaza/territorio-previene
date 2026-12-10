/**
 * Consulta ciudadana por cédula del propietario (#101, contrato compatible con #105 / #112).
 *
 * Reglas fijas (Ley 1581):
 *  - La cédula en claro NUNCA se devuelve en JSON, NUNCA viaja en query strings (URL) y NUNCA se registra en logs.
 *  - El hash en servidor usa HMAC-SHA256(pepper, cedula_normalizada).
 *  - La respuesta ciudadana solo contiene agregados territoriales (`id_zona`, `lugar` de referencia)
 *    y jamás expone `id_inmueble`, coordenadas, datos de vecinos, costos COP ni sesión institucional.
 */
import { createHmac } from "node:crypto";
import { ID_ZONA } from "./qvacContext.ts";

export type ModoValidacionCiudadana = "bd" | "mock";
export type VinculoCiudadano = "cedula_bd" | "cedula_mock" | "barrio" | "mapa";

export interface RespuestaValidacionCiudadana {
  ok: true;
  id_zona: string;
  lugar: string;
  vinculo: Exclude<VinculoCiudadano, "mapa">;
  modo: ModoValidacionCiudadana;
}

export type ResultadoValidacionCiudadana =
  | RespuestaValidacionCiudadana
  | { ok: false; status: 400 | 404; error: string };

/**
 * Cédulas de demostración documentadas mientras #105/#112 conecta el padrón real en BD.
 * Cubren las tres amenazas del reto (inundación, deslizamiento, incendio forestal).
 * Cualquier otra cédula válida (6–10 dígitos) también resuelve de forma determinista a una zona del modelo.
 */
export const CEDULAS_DEMO_ZONA: Readonly<Record<string, string>> = {
  "1043000001": "ZI-01", // Inundación · prioridad #1
  "1043000002": "ZD-01", // Deslizamiento · prioridad #2
  "1043000003": "ZF-01", // Incendio forestal · seguimiento
  "1043000004": "ZI-06", // Inundación · riesgo medio
};

/** Normaliza una cédula colombiana (6 a 10 dígitos, admitiendo puntos, espacios o guiones). */
export function normalizarCedula(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const limpia = raw.replace(/[.\s-]/g, "");
  if (!limpia) return null;
  return /^\d{6,10}$/.test(limpia) ? limpia : null;
}

/** Hash determinista HMAC-SHA256 en hexadecimal. Nunca incluye la cédula en claro. */
export function hashCedula(cedulaNormalizada: string, pepper: string): string {
  if (!pepper || pepper.length < 16) {
    throw new Error("CEDULA_PEPPER debe tener al menos 16 caracteres");
  }
  return createHmac("sha256", pepper).update(cedulaNormalizada).digest("hex");
}

function indiceDeterminista(semilla: string, total: number): number {
  const digest = createHmac("sha256", "territorio-previene-mock-l1").update(semilla).digest();
  return digest.readUInt32BE(0) % total;
}

export function etiquetaLugarZona(
  idZona: string,
  barrios: { barrio: string; id_zona: string }[],
  barrioElegido?: string,
): string {
  if (barrioElegido) return `Barrio ${barrioElegido}`;
  const nombres = barrios.filter((b) => b.id_zona === idZona).map((b) => b.barrio);
  if (nombres.length === 0) return `Zona ${idZona}`;
  if (nombres.length <= 3) return `Sector ${nombres.join(", ")}`;
  return `Sector ${nombres.slice(0, 3).join(", ")} y alrededores`;
}

/**
 * Resuelve una consulta ciudadana a una zona válida del plan sin filtrar PII.
 * Orden de precedencia:
 *  1. Vínculo real en BD (`zonaDesdeBd`, cuando #105/#112 encuentra `cedula_hash` en `usuario`).
 *  2. Cédula válida en modo mock: respeta el barrio si la persona también lo indicó,
 *     o usa `CEDULAS_DEMO_ZONA` / derivación determinista sobre las zonas activas.
 *  3. Consulta solo por barrio (sin cédula).
 */
export function resolverConsultaCiudadana(
  entrada: { cedula?: unknown; barrio?: unknown },
  datos: {
    zonasValidas: string[];
    barrios: { barrio: string; id_zona: string }[];
    zonaDesdeBd?: string | null;
    modoBdActivo?: boolean;
  },
): ResultadoValidacionCiudadana {
  const zonas = datos.zonasValidas.filter((z) => ID_ZONA.test(z));
  if (zonas.length === 0) {
    return { ok: false, status: 404, error: "Las zonas del modelo no están disponibles en este momento." };
  }

  const rawCedula = typeof entrada.cedula === "string" ? entrada.cedula.trim() : "";
  const rawBarrio = typeof entrada.barrio === "string" ? entrada.barrio.trim() : "";

  let cedulaNorm: string | null = null;
  if (rawCedula) {
    cedulaNorm = normalizarCedula(rawCedula);
    if (!cedulaNorm) {
      return { ok: false, status: 400, error: "La cédula debe tener entre 6 y 10 números, sin letras." };
    }
  }

  const barrioMatch = rawBarrio ? datos.barrios.find((b) => b.barrio === rawBarrio) : undefined;
  if (rawBarrio && !barrioMatch) {
    return { ok: false, status: 404, error: "El barrio elegido no aparece en las zonas cubiertas." };
  }

  if (!cedulaNorm && !barrioMatch) {
    return {
      ok: false,
      status: 400,
      error: "Ingresa la cédula del propietario (6 a 10 números) o elige tu barrio.",
    };
  }

  // 1. Vínculo verificado desde BD (#105 / #112)
  if (cedulaNorm && datos.zonaDesdeBd && zonas.includes(datos.zonaDesdeBd)) {
    return {
      ok: true,
      id_zona: datos.zonaDesdeBd,
      lugar: etiquetaLugarZona(datos.zonaDesdeBd, datos.barrios, barrioMatch?.id_zona === datos.zonaDesdeBd ? barrioMatch.barrio : undefined),
      vinculo: "cedula_bd",
      modo: "bd",
    };
  }

  // 2. Cédula válida en modo mock documentado (mientras la tabla `usuario` no tenga el padrón completo)
  if (cedulaNorm) {
    const demoZona = CEDULAS_DEMO_ZONA[cedulaNorm];
    const idZona =
      barrioMatch && zonas.includes(barrioMatch.id_zona)
        ? barrioMatch.id_zona
        : demoZona && zonas.includes(demoZona)
          ? demoZona
          : zonas[indiceDeterminista(cedulaNorm, zonas.length)];

    return {
      ok: true,
      id_zona: idZona,
      lugar: etiquetaLugarZona(idZona, datos.barrios, barrioMatch?.barrio),
      vinculo: "cedula_mock",
      modo: "mock",
    };
  }

  // 3. Consulta directa por barrio (anónima)
  const idZona = barrioMatch!.id_zona;
  if (!zonas.includes(idZona)) {
    return { ok: false, status: 404, error: "Zona no encontrada para el barrio seleccionado." };
  }
  return {
    ok: true,
    id_zona: idZona,
    lugar: etiquetaLugarZona(idZona, datos.barrios, barrioMatch!.barrio),
    vinculo: "barrio",
    modo: datos.modoBdActivo ? "bd" : "mock",
  };
}

/** Construye la URL hacia la página dedicada de chat QVAC familias. Jamás incluye la cédula. */
export function construirUrlChatCiudadano(opts: {
  id_zona: string;
  lugar?: string;
  vinculo?: VinculoCiudadano;
}): string {
  const params = new URLSearchParams();
  if (ID_ZONA.test(opts.id_zona)) {
    params.set("zona", opts.id_zona);
  }
  if (opts.lugar && opts.lugar.trim()) {
    params.set("lugar", opts.lugar.trim().slice(0, 80));
  }
  if (opts.vinculo) {
    params.set("vinculo", opts.vinculo);
  }
  const qs = params.toString();
  return qs ? `/qvac?${qs}` : "/qvac";
}

/** Traduce la medida técnica del plan de zona a lenguaje claro para las familias (sin jerga operativa). */
export function explicarMedidaCiudadana(
  medida: string,
  tipoAmenaza: string,
): { titulo: string; detalle: string } {
  const amenazaTexto =
    tipoAmenaza === "inundacion"
      ? "inundación y arroyos"
      : tipoAmenaza === "deslizamiento"
        ? "movimientos de ladera"
        : tipoAmenaza === "incendio_forestal"
          ? "quemas e incendios de cobertura vegetal"
          : "eventos climáticos";

  switch (medida) {
    case "reubicar":
      return {
        titulo: "Atención prioritaria y protección de hogares expuestos",
        detalle: `En esta zona hay sectores muy cercanos a ${amenazaTexto}. Las brigadas priorizan visitas técnicas y acompañamiento social para proteger primero a las viviendas más expuestas.`,
      };
    case "mitigar":
      return {
        titulo: "Obras de mitigación y mejoras preventivas",
        detalle: `El plan territorial contempla mejoras físicas y revisión de puntos críticos frente a ${amenazaTexto}, acompañadas de preparación familiar.`,
      };
    case "vigilar":
      return {
        titulo: "Monitoreo técnico y vigilancia preventiva",
        detalle: `La zona se mantiene bajo observación frente a ${amenazaTexto}. Conviene conocer las señales tempranas y tener claros los canales oficiales.`,
      };
    default:
      return {
        titulo: "Orientación comunitaria y preparación en casa",
        detalle: `El enfoque en tu sector es informativo y preventivo frente a ${amenazaTexto}: acordar rutas seguras en familia y seguir avisos verificados.`,
      };
  }
}

// El saludo inicial de QVAC ya cubre "qué hacer ya" y las líneas de emergencia: las sugerencias van un paso más allá.
const PREGUNTA_POR_MEDIDA: Record<string, string> = {
  reubicar: "¿Qué significa que en mi zona se indique reubicar?",
  mitigar: "¿Qué obras o mejoras vienen para mi zona?",
  vigilar: "¿Qué vigilan las autoridades en mi zona?",
  comunicar: "¿Qué avisos oficiales debo seguir en mi zona?",
};

const SUGERENCIAS_POR_AMENAZA: Record<string, string[]> = {
  inundacion: [
    "¿Cuándo debo salir de casa si llueve fuerte?",
    "¿Cómo protejo mi casa antes de las lluvias?",
    "¿Qué hago si el agua ya entró a la casa?",
    "¿Cómo ayudo a niños, mayores o personas con discapacidad?",
    "¿Por qué mi zona tiene este nivel de riesgo?",
  ],
  deslizamiento: [
    "¿Qué grietas o señales indican que debo salir ya?",
    "¿Cómo reviso muros y taludes después de llover?",
    "¿Qué hago si escucho crujidos de noche?",
    "¿Cómo ayudo a niños, mayores o personas con discapacidad?",
    "¿Por qué mi zona tiene este nivel de riesgo?",
  ],
  incendio_forestal: [
    "¿Cómo limpio la maleza seca sin riesgo?",
    "¿A quién reporto humo o una quema cerca?",
    "¿Qué hago si el humo llega a mi casa?",
    "¿Cómo ayudo a niños, mayores o personas con discapacidad?",
    "¿Por qué mi zona está en seguimiento preventivo?",
  ],
};

const SUGERENCIAS_GENERALES = [
  "¿Cómo armamos un plan familiar de emergencia?",
  "¿Qué debe llevar la mochila de emergencia?",
  "¿Dónde veo alertas de lluvia confiables?",
  "¿Por qué mi zona tiene este nivel de riesgo?",
];

/**
 * Devuelve hasta `max` preguntas de seguimiento útiles que la familia aún no haya hecho:
 * primero la medida de su zona (si se conoce), luego las de su amenaza y al final las generales.
 */
export function sugerenciasSeguimiento(
  tipoAmenaza: string,
  yaPreguntadas: string[] = [],
  max = 3,
  medida?: string,
): string[] {
  const usadas = new Set(yaPreguntadas.map((p) => p.trim().toLowerCase()));
  const deMedida = medida && PREGUNTA_POR_MEDIDA[medida] ? [PREGUNTA_POR_MEDIDA[medida]] : [];
  const base = [...deMedida, ...(SUGERENCIAS_POR_AMENAZA[tipoAmenaza] ?? []), ...SUGERENCIAS_GENERALES];
  return [...new Set(base)].filter((s) => !usadas.has(s.toLowerCase())).slice(0, max);
}
