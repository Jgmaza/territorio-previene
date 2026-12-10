/**
 * Navegación principal de la PWA (#88): tres destinos y quién puede entrar a cada uno.
 * La decisión real la toma el servidor (lib/acceso.ts → puedeActuar en /api/*); esto solo decide
 * qué muestra la UI, con la misma regla, a partir de lo que responde GET /api/acceso.
 */

export type Destino = "ciudadano" | "monitoreo" | "campo";

export interface SesionAcceso {
  /** Rol de la sesión institucional (cookie firmada), o null si no hay. */
  rol: "monitoreo" | "campo" | null;
  /** Desarrollo sin códigos configurados: todo abierto. */
  abierto: boolean;
}

export interface DefDestino {
  id: Destino;
  label: string;
  descripcion: string;
  /** Requiere sesión institucional (usuario + contraseña) validada por el servidor. */
  institucional: boolean;
}

export const DESTINOS: DefDestino[] = [
  {
    id: "ciudadano",
    label: "Consulta ciudadana",
    descripcion: "Riesgo de tu barrio y líneas oficiales",
    institucional: false,
  },
  {
    id: "monitoreo",
    label: "Monitoreo",
    descripcion: "Mapa, plan por zona, alertas y costos",
    institucional: true,
  },
  {
    id: "campo",
    label: "Campo",
    descripcion: "Cola de visitas y checklist",
    institucional: true,
  },
];

export const SIN_SESION: SesionAcceso = { rol: null, abierto: false };

/** Ciudadano siempre; monitoreo solo con sesión de monitoreo; campo con sesión de campo o de monitoreo. */
export function puedeEntrar(destino: Destino, sesion: SesionAcceso): boolean {
  if (destino === "ciudadano") return true;
  if (sesion.abierto) return true;
  if (destino === "campo") return sesion.rol === "campo" || sesion.rol === "monitoreo";
  return sesion.rol === "monitoreo";
}

export function etiquetaSesion(sesion: SesionAcceso): string {
  if (sesion.abierto) return "Modo desarrollo: acceso abierto";
  if (sesion.rol === "monitoreo") return "Sesión institucional: Monitoreo";
  if (sesion.rol === "campo") return "Sesión institucional: Campo";
  return "Sin sesión institucional";
}

export function normalizarSesion(raw: unknown): SesionAcceso {
  const r = (raw ?? {}) as { rol?: unknown; abierto?: unknown };
  const rol = r.rol === "monitoreo" || r.rol === "campo" ? r.rol : null;
  return { rol, abierto: r.abierto === true };
}
