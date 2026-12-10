/**
 * Tres actores del producto (nombres de demo / pitch).
 * IDs técnicos estables; etiquetas orientadas a entidad pública.
 */
export type AppRole = "monitoreo" | "campo" | "ciudadania";

/** Actor QVAC / prompts (contrato API). */
export type QvacActor = "prevencion" | "campo" | "familias";

export interface RoleDefinition {
  id: AppRole;
  /** Nombre corto en UI */
  label: string;
  /** Quién es en la vida real */
  who: string;
  /** Qué hace en la app */
  mission: string;
  /** CTA QVAC */
  qvacCta: string;
  qvacActor: QvacActor;
  /** Puede ver costos y plan operativo completo */
  canSeeCosts: boolean;
  /** Puede ver puntos de inmueble individuales */
  canSeeInmuebles: boolean;
  /** Detalle de vulnerables por inmueble (no en vista ciudadana agregada) */
  canSeeVulnerableDetail: boolean;
}

export const ROLES: Record<AppRole, RoleDefinition> = {
  monitoreo: {
    id: "monitoreo",
    label: "Monitoreo",
    who: "Agencia de riesgos, administración del monitoreo",
    mission: "Priorizar zonas, ver riesgos y costos, decidir qué prevenir",
    qvacCta: "¿Qué prevenir en esta zona?",
    qvacActor: "prevencion",
    canSeeCosts: true,
    canSeeInmuebles: true,
    canSeeVulnerableDetail: true,
  },
  campo: {
    id: "campo",
    label: "Campo",
    who: "Funcionario de campo",
    mission: "Visitas y asistencia operativa según el plan",
    qvacCta: "¿Qué actuar en esta visita?",
    qvacActor: "campo",
    canSeeCosts: false,
    canSeeInmuebles: true,
    canSeeVulnerableDetail: true,
  },
  ciudadania: {
    id: "ciudadania",
    label: "Familias",
    who: "Familias que viven en zona de amenaza",
    mission: "Consultar el riesgo de su zona y canales oficiales",
    qvacCta: "¿A qué canales debo conectarme?",
    qvacActor: "familias",
    canSeeCosts: false,
    canSeeInmuebles: false,
    canSeeVulnerableDetail: false,
  },
};

export const ROLE_ORDER: AppRole[] = ["monitoreo", "campo", "ciudadania"];

const STORAGE_KEY = "tp_role";

export function loadStoredRole(): AppRole | null {
  if (typeof window === "undefined") return null;
  const v = sessionStorage.getItem(STORAGE_KEY);
  if (v === "monitoreo" || v === "campo" || v === "ciudadania") return v;
  return null;
}

export function storeRole(role: AppRole) {
  sessionStorage.setItem(STORAGE_KEY, role);
}

export function clearStoredRole() {
  sessionStorage.removeItem(STORAGE_KEY);
}
