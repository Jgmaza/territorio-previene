/**
 * Storyboard pitch 5′ (+ Q&A con tecla Q).
 * Ruta: /pitch — sin diapo de ask/cierre.
 */
export type PitchLayout =
  | "hero"
  | "pain"
  | "bullets"
  | "stats"
  | "pipeline"
  | "valor"
  | "entities"
  | "roles";

export type PitchStat = { value: string; label: string; source?: string };
export type PitchEntity = { name: string; icon: string };
export type PitchValor = { name: string; line: string; icon: string; highlight?: boolean };

export type PitchSlide = {
  id: string;
  eyebrow: string;
  title: string;
  segundos: number;
  layout: PitchLayout;
  bullets?: string[];
  quote?: string;
  note?: string;
  footer?: string;
  stats?: PitchStat[];
  pipeline?: { step: string; detail: string; icon: string }[];
  valor?: PitchValor[];
  entitiesNow?: PitchEntity[];
  entitiesNext?: PitchEntity[];
  roles?: { name: string; line: string }[];
  painYear?: string;
  painPlace?: string;
};

const HOY: PitchEntity[] = [
  { name: "IDEAM", icon: "rainy" },
  { name: "UNGRD", icon: "emergency" },
  { name: "Sample reto", icon: "database" },
];

const ESCALA: PitchEntity[] = [
  { name: "POT / Planeación", icon: "map" },
  { name: "Catastro / IGAC", icon: "home_work" },
  { name: "SISBÉN", icon: "groups" },
  { name: "Bomberos / DC", icon: "local_fire_department" },
  { name: "Canales alerta", icon: "notifications_active" },
];

export const PITCH_SLIDES: PitchSlide[] = [
  {
    id: "portada",
    eyebrow: "Ceiba",
    title: "Raíz firme para prevenir antes de reconstruir.",
    segundos: 15,
    layout: "hero",
    bullets: ["Esta es la historia de una ladera que ya sabía que se iba a caer."],
    footer: "La Manga · septiembre de 2022",
  },
  {
    id: "manga",
    eyebrow: "Gancho",
    title: "La tierra se movió. El peligro ya estaba escrito.",
    segundos: 50,
    layout: "pain",
    painYear: "2022",
    painPlace: "LA MANGA",
    bullets: [
      "~30 familias sin techo · >50 viviendas al borde",
      "Casas de tabla ya reubicadas… y otra vez ahí",
      "Esa noche: a la intemperie",
    ],
    quote: "«Crónica de una muerte anunciada» — estudio de la ladera de 2011.",
  },
  {
    id: "porque",
    eyebrow: "Por qué pasó",
    title: "El dato existía. No llegó a quien decide, visita y vive.",
    segundos: 35,
    layout: "bullets",
    bullets: [
      "Amenaza en estudios · predio en catastro · familia en el territorio",
      "Cada entidad en su silo — tres actores, tres verdades",
      "Hubo desalojo previo. No hubo un plan vivo que lo sostuviera.",
    ],
  },
  {
    id: "costos",
    eyebrow: "Sobrecostos de actuar tarde",
    title: "No prevenir ya tiene factura — y se paga varias veces.",
    segundos: 40,
    layout: "stats",
    stats: [
      { value: "$11,2 B", label: "La Niña 2010–11: atención + reconstrucción (~2 % PIB)", source: "CEPAL/BID" },
      { value: ">$1,2 B", label: "Arroyos BQ: obras después de décadas de daño", source: "Distrito" },
      { value: "2,5×", label: "En vivienda, lo chico y repetido supera a lo catastrófico", source: "BM/GFDRR" },
    ],
    footer: "Sobrecosto = emergencia + reconstruir + repetir el mismo fallo.",
  },
  {
    id: "valor",
    eyebrow: "Propuesta de valor",
    title: "Tres piezas. Una promesa: prevenir con cero fricción.",
    segundos: 45,
    layout: "valor",
    valor: [
      {
        name: "Admin · riesgo → costos",
        line: "El score deja de ser un número: QVAC lo traduce a costo de no actuar, medida y prioridad en la vista de gestión.",
        icon: "payments",
        highlight: true,
      },
      {
        name: "PWA · sin fricción",
        line: "Una sola web instalable: ciudadano, brigada y monitoreo sin instalar tres apps ni perder el hilo.",
        icon: "install_mobile",
      },
      {
        name: "SDK · campo sin internet",
        line: "QVAC on-device / local para el funcionario: dictado y apoyo aunque la red falle en terreno.",
        icon: "wifi_off",
      },
    ],
    footer: "Lo más importante para la ciudad: ver el riesgo en pesos — y actuar.",
  },
  {
    id: "pipeline",
    eyebrow: "El motor",
    title: "Dato vivo → score explicable → QVAC lo interpreta.",
    segundos: 40,
    layout: "pipeline",
    pipeline: [
      {
        step: "Worker / señales",
        detail: "Tiempo real (o casi): lluvia IDEAM, eventos, ingestas",
        icon: "sync",
      },
      {
        step: "Modelo ponderado",
        detail: "Fórmula explicable → score / plan por zona",
        icon: "balance",
      },
      {
        step: "QVAC (LLM)",
        detail: "Ancla en el score: en admin convierte riesgo en análisis de costos y qué prevenir",
        icon: "psychology",
      },
    ],
    footer: "El modelo rankea. QVAC explica — y en gestión, pone precio a no actuar.",
  },
  {
    id: "entidades",
    eyebrow: "Entidades · hoy y escala",
    title: "Lo que ya alimenta el motor — y lo que lo hace más preciso.",
    segundos: 45,
    layout: "entities",
    entitiesNow: HOY,
    entitiesNext: ESCALA,
    footer: "Espacio / E = revelar escala  ·  → = seguir",
    note: "Interactiva: flotando las de hoy; al revelar aparecen POT, catastro, SISBÉN…",
  },
  {
    id: "roles",
    eyebrow: "Tres frentes · mismo plan",
    title: "Así lo vive cada rol — ahora en vivo.",
    segundos: 20,
    layout: "roles",
    roles: [
      { name: "Gestión", line: "Mapa + costo de no actuar + QVAC “¿Qué prevenir?”" },
      { name: "Campo", line: "Cola, visita, SDK/voz aunque no haya red" },
      { name: "Familia", line: "Landing sin registro · canales oficiales" },
    ],
    footer: "Demo → landing /  (tecla D) · admin para costos",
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
      "Cada punto del puntaje tiene razón auditable",
      "Con daño real se calibran los pesos",
    ],
  },
  {
    id: "qa-loop",
    eyebrow: "Q&A · 2 minutos",
    title: "Worker → modelo → QVAC.",
    segundos: 0,
    layout: "bullets",
    bullets: [
      "Worker trae la señal en tiempo (casi) real",
      "El modelo ponderado saca el score",
      "QVAC solo interpreta con ese ancla",
    ],
  },
  {
    id: "qa-privacidad",
    eyebrow: "Q&A · 2 minutos",
    title: "Ley 1581 y roles.",
    segundos: 0,
    layout: "bullets",
    bullets: ["Mapa público agregado", "Sin PII en contexto QVAC", "Avisos solo con consentimiento"],
  },
];
