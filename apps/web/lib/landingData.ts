import type { AppRole } from "./roles";

export interface LandingRoleCard {
  id: AppRole;
  badge: string;
  titulo: string;
  quienEs: string;
  cuandoElegir: string;
  incluye: [string, string, string];
  cta: string;
  requiereCodigo: boolean;
  acento: "teal" | "amber" | "blue";
}

export interface PasoSistema {
  numero: string;
  titulo: string;
  descripcion: string;
}

export interface GuiaInicioRol {
  titulo: string;
  pasoInicial: string;
}

/**
 * Orden pensado para personas nuevas: primero el acceso libre para familias,
 * luego brigadas de campo y finalmente coordinación/monitoreo.
 */
export const LANDING_ROLE_ORDER: AppRole[] = ["ciudadania", "campo", "monitoreo"];

export const LANDING_ROLE_CARDS: Record<AppRole, LandingRoleCard> = {
  ciudadania: {
    id: "ciudadania",
    badge: "Acceso libre · Anónimo",
    titulo: "Familias y vecinos",
    quienEs: "Cualquier persona que viva o tenga familiares en Barranquilla",
    cuandoElegir:
      "Entra aquí si quieres saber si tu zona tiene riesgo por lluvia o deslizamiento y qué canales oficiales usar.",
    incluye: [
      "Estado de riesgo por zona en el mapa",
      "Canales oficiales de atención y emergencia",
      "Guía rápida de prevención sin dar datos personales",
    ],
    cta: "Entrar sin registro",
    requiereCodigo: false,
    acento: "teal",
  },
  campo: {
    id: "campo",
    badge: "Equipo en terreno",
    titulo: "Brigadas de campo",
    quienEs: "Funcionarios y brigadistas que realizan visitas preventivas",
    cuandoElegir:
      "Entra aquí si vas a recorrer predios priorizados, llenar el checklist de visita o reportar hallazgos en sitio.",
    incluye: [
      "Cola priorizada de visitas del día",
      "Ficha de predio, checklist y registro de fotos",
      "Asistente para decidir qué hacer en cada visita",
    ],
    cta: "Ingresar a Campo",
    requiereCodigo: true,
    acento: "amber",
  },
  monitoreo: {
    id: "monitoreo",
    badge: "Centro de coordinación",
    titulo: "Monitoreo y gestión",
    quienEs: "Equipo técnico y directivo que planifica la prevención",
    cuandoElegir:
      "Entra aquí si coordinas zonas críticas, comparas costos de prevención vs. emergencia o emites alertas.",
    incluye: [
      "Mapa de predios críticos y señal de lluvia",
      "Plan preventivo con costos estimados por zona",
      "Emisión de alertas y exportación de reportes",
    ],
    cta: "Ingresar a Monitoreo",
    requiereCodigo: true,
    acento: "blue",
  },
};

export const PASOS_SISTEMA: PasoSistema[] = [
  {
    numero: "01",
    titulo: "Identificamos el riesgo",
    descripcion:
      "Reunimos mapas de amenaza, registros de lluvia y vulnerabilidad para ubicar las zonas que requieren atención primero.",
  },
  {
    numero: "02",
    titulo: "Priorizamos prevención",
    descripcion:
      "El equipo de monitoreo organiza rutas de visita y compara cuánto ahorra prevenir frente a atender una emergencia.",
  },
  {
    numero: "03",
    titulo: "Actuamos con la comunidad",
    descripcion:
      "Las brigadas visitan los predios prioritarios y las familias consultan su zona y canales oficiales sin registro.",
  },
];

export const GUIA_INICIO_ROL: Record<AppRole, GuiaInicioRol> = {
  ciudadania: {
    titulo: "Estás en la vista para Familias",
    pasoInicial:
      "Toca tu zona en el mapa para ver el nivel de riesgo, las recomendaciones y los canales oficiales. Tu consulta es anónima.",
  },
  campo: {
    titulo: "Estás en la vista de Brigadas de Campo",
    pasoInicial:
      "Empieza seleccionando un predio de la cola de visitas para completar el checklist, agregar notas o marcar si no hubo acceso.",
  },
  monitoreo: {
    titulo: "Estás en la vista de Monitoreo y Gestión",
    pasoInicial:
      "Haz clic en una zona del mapa o abre Prevención y Alertas arriba para revisar costos, prioridades y enviar avisos.",
  },
};
