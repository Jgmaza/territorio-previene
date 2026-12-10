/**
 * Storyboard pitch 5′ (+ Q&A con tecla Q).
 * Ruta: /pitch — scroll horizontal.
 */
export type PitchLayout = "hero" | "pain" | "bullets" | "stats" | "flow" | "roles" | "ask";

export type PitchStat = { value: string; label: string; source?: string };

export type PitchSlide = {
  id: string;
  eyebrow: string;
  title: string;
  segundos: number;
  layout: PitchLayout;
  bullets?: string[];
  quote?: string;
  /** Solo guion / ensayo — no se muestra en pantalla */
  note?: string;
  footer?: string;
  stats?: PitchStat[];
  flow?: { from: string[]; mid: string; to: string[] };
  roles?: { name: string; line: string }[];
};

export const PITCH_SLIDES: PitchSlide[] = [
  {
    id: "portada",
    eyebrow: "Ceiba",
    title: "Un plan que une lo que hoy está separado.",
    segundos: 15,
    layout: "hero",
    bullets: ["Prevención de riesgo · Barranquilla / Caribe", "5 minutos · la idea  ·  2 minutos · lo técnico"],
    footer: "Ley 1523 · interoperabilidad",
  },
  {
    id: "manga",
    eyebrow: "14 de septiembre de 2022 · La Manga",
    title: "La tierra se movió. El riesgo no era un secreto.",
    segundos: 50,
    layout: "pain",
    bullets: [
      "~30 familias sin techo",
      ">50 viviendas al borde",
      "Casas ya reubicadas… y otra vez ahí",
      "Esa noche: a la intemperie",
    ],
    quote: "«Crónica de una muerte anunciada» — el estudio de la ladera de 2011 ya marcaba el peligro.",
    note: "Cerrar: en 2025 el temor sigue (El Tiempo). Transición: ¿por qué, si el dato existía?",
  },
  {
    id: "porque",
    eyebrow: "Por qué pasó",
    title: "El dato existía. No llegó a quien decide, visita y vive.",
    segundos: 40,
    layout: "bullets",
    bullets: [
      "Amenaza en estudios · predio en catastro · familia en el territorio",
      "Cada entidad en su silo — tres actores, tres verdades distintas",
      "Hubo desalojo previo. No hubo un plan vivo que lo sostuviera.",
    ],
  },
  {
    id: "costos",
    eyebrow: "Lo que ya cuesta no prevenir",
    title: "Actuar tarde ya tiene factura.",
    segundos: 35,
    layout: "stats",
    stats: [
      { value: "$11,2 B", label: "La Niña 2010–11 (~2 % PIB)", source: "CEPAL/BID" },
      { value: ">$1,2 B", label: "Arroyos Barranquilla", source: "Distrito / prensa" },
      { value: "2,5×", label: "Vivienda: lo recurrente vs lo catastrófico", source: "BM/GFDRR" },
    ],
    note: "No ahorros inventados de La Manga. No mito 1:7.",
    footer: "La ciudad ya invierte en prevenir. Falta la capa de información.",
  },
  {
    id: "solucion",
    eyebrow: "Cómo se hubiera enfrentado",
    title: "No otra app: un plan interoperable que se recalcula.",
    segundos: 40,
    layout: "bullets",
    bullets: [
      "Fórmula explicable (Ley 1523) alimentada por cada entidad",
      "Un plan por zona: mitigar · reubicar · vigilar · comunicar + orden",
      "El mismo plan llega a gestión, a campo y a la familia",
    ],
  },
  {
    id: "flujo",
    eyebrow: "Interoperabilidad",
    title: "Cada entidad que se suma mejora la prevención.",
    segundos: 45,
    layout: "flow",
    flow: {
      from: ["IDEAM", "POT", "Catastro", "SISBÉN", "UNGRD", "Socorro"],
      mid: "Fórmula → plan por zona",
      to: ["Gestión prioriza", "Campo visita", "Familia se orienta"],
    },
    footer: "La app es el vehículo. El producto es el plan.",
  },
  {
    id: "roles",
    eyebrow: "Tres frentes · mismo plan",
    title: "Así interactúa cada rol.",
    segundos: 20,
    layout: "roles",
    roles: [
      { name: "Gestión", line: "Dónde, orden, costo de no actuar, qué prevenir" },
      { name: "Campo", line: "Cola, visita, checklist, qué actuar" },
      { name: "Familia", line: "Consulta sin registro · canales oficiales" },
    ],
    footer: "Siguiente: demo en vivo → /app",
  },
  {
    id: "cierre",
    eyebrow: "Lo que pedimos",
    title: "90 días · Suroccidente · tres capas.",
    segundos: 35,
    layout: "ask",
    bullets: [
      "POT amenaza + catastro + mesa con Gestión del Riesgo",
      "Éxito: plan en <5 min · mismo orden en tablero y campo",
    ],
    footer: "La siguiente obra de Barranquilla es de información.",
  },
];

export const PITCH_QA_BACKUP: PitchSlide[] = [
  {
    id: "qa-formula",
    eyebrow: "Q&A · 2 minutos",
    title: "Fórmula explicable, no caja negra.",
    segundos: 0,
    layout: "bullets",
    bullets: [
      "Amenaza × vulnerabilidad × exposición",
      "Cada punto del puntaje tiene una razón auditable",
      "Con reportes de daño se calibran los pesos",
    ],
  },
  {
    id: "qa-loop",
    eyebrow: "Q&A · 2 minutos",
    title: "Loop: dato → score → plan → actores.",
    segundos: 0,
    layout: "bullets",
    bullets: [
      "Sample hoy · capas oficiales mañana",
      "Cron / IDEAM sin reescribir la app",
      "QVAC traduce el plan; no inventa el ranking",
    ],
  },
  {
    id: "qa-privacidad",
    eyebrow: "Q&A · 2 minutos",
    title: "Ley 1581 y roles.",
    segundos: 0,
    layout: "bullets",
    bullets: [
      "Mapa público agregado",
      "Sin PII en el contexto de QVAC",
      "Avisos a hogar solo con consentimiento",
    ],
  },
];
