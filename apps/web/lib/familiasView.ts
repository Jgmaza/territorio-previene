import type { PlanZona } from "./types";

export type NivelZonaCiudadano = "alto" | "medio" | "bajo";

export interface CanalOficial {
  id: string;
  nombre: string;
  entidad: string;
  tipo: "emergencia" | "informacion";
  contacto: string;
  para_que: string;
  horario?: string;
  amenazas: string[];
  verificado: boolean;
}

/** Canales verificados alineados a prompts/canales_verificados.json (Ley 1581 / sin números no oficiales). */
export const CANALES_OFICIALES_VERIFICADOS: CanalOficial[] = [
  {
    id: "123",
    nombre: "Línea 123 (Emergencias)",
    entidad: "Policía Nacional",
    tipo: "emergencia",
    contacto: "123",
    para_que: "Reportar una emergencia en curso: inundación, deslizamiento o incendio.",
    amenazas: ["todas"],
    verificado: true,
  },
  {
    id: "defensa-civil-144",
    nombre: "Defensa Civil · Línea 144",
    entidad: "Defensa Civil Colombiana",
    tipo: "emergencia",
    contacto: "144",
    para_que: "Rescate y atención de emergencias por inundación o deslizamiento.",
    amenazas: ["inundacion", "deslizamiento"],
    verificado: true,
  },
  {
    id: "ungrd-portal",
    nombre: "UNGRD · Portal oficial",
    entidad: "UNGRD",
    tipo: "informacion",
    contacto: "portal.gestiondelriesgo.gov.co",
    para_que: "Avisos y alertas oficiales de gestión del riesgo.",
    amenazas: ["todas"],
    verificado: true,
  },
  {
    id: "cruz-roja-atlantico",
    nombre: "Cruz Roja Atlántico",
    entidad: "Cruz Roja Colombiana",
    tipo: "informacion",
    contacto: "(605) 369 5320",
    para_que: "Ayuda humanitaria y consultas después de un evento.",
    amenazas: ["todas"],
    verificado: true,
  },
];

const ACCIONES_POR_AMENAZA: Record<string, string[]> = {
  inundacion: [
    "Ten lista una mochila con documentos, agua y linterna en un lugar alto.",
    "Identifica la ruta segura hacia zona alta y evita cruzar calles o arroyos crecidos.",
    "Mantén despejados los drenajes y rejillas frente a tu vivienda.",
  ],
  deslizamiento: [
    "Revisa grietas nuevas en muros, pisos o taludes después de lluvias fuertes.",
    "Prepara tu mochila de emergencia y acuerda un punto de encuentro familiar.",
    "Si escuchas crujidos o ves hundimientos, evacúa de inmediato y llama al 123.",
  ],
  incendio_forestal: [
    "Retira maleza seca y residuos inflamables alrededor de tu vivienda.",
    "Mantén agua almacenada y ventanas cerradas si hay humo cercano.",
    "Ante cualquier foco de fuego, aléjate del humo y reporta al 123.",
  ],
};

const ACCIONES_GENERALES = [
  "Ten lista una mochila básica con documentos y agua.",
  "Acuerda con tu familia una ruta segura y un punto de encuentro.",
  "Sigue únicamente avisos de canales oficiales y del funcionario de tu zona.",
];

export function nivelZonaFamilias(plan: Pick<PlanZona, "n_criticos" | "n_inmuebles" | "medida">): NivelZonaCiudadano {
  if (plan.n_criticos > 0) return "alto";
  if (plan.medida === "vigilar" || plan.medida === "mitigar") return "medio";
  return "bajo";
}

export function accionesPreparacion(tipoAmenaza: string): string[] {
  return ACCIONES_POR_AMENAZA[tipoAmenaza] ?? ACCIONES_GENERALES;
}

export function canalesParaAmenaza(
  tipoAmenaza: string,
  lista: CanalOficial[] = CANALES_OFICIALES_VERIFICADOS,
): CanalOficial[] {
  return lista.filter(
    (c) => c.verificado && (c.amenazas.includes("todas") || c.amenazas.includes(tipoAmenaza)),
  );
}
