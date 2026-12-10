import type { RiskLevel } from "./types";

export function formatCop(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n);
}

export function levelColor(nivel: RiskLevel | string): string {
  switch (nivel) {
    case "critico":
      return "#b42318";
    case "alto":
      return "#e67e22";
    case "medio":
      return "#ca8a04";
    case "bajo":
      return "#0f766e";
    default:
      return "#64748b";
  }
}

export function levelLabel(nivel: string): string {
  const map: Record<string, string> = {
    critico: "Crítico",
    alto: "Alto",
    medio: "Medio",
    bajo: "Bajo",
  };
  return map[nivel] ?? nivel;
}

const NOMBRE_AMENAZA: Record<string, string> = {
  inundacion: "inundación",
  deslizamiento: "deslizamiento",
  incendio_forestal: "incendio forestal",
  incendio: "incendio",
};

/** Nombre legible del tipo de amenaza ("inundacion" → "inundación"), en minúscula. */
export function nombreAmenaza(tipo: string): string {
  return NOMBRE_AMENAZA[tipo] ?? tipo.replace(/_/g, " ");
}

/** "inundación" → "Inundación". */
export function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "amenaza alta +20|15 personas +9" → [{ texto: "Amenaza alta", puntos: "+20" }, …] (factores_top del modelo). */
export function factoresLegibles(raw: string): { texto: string; puntos: string }[] {
  return (raw || "")
    .split("|")
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => {
      const m = f.match(/^(.*?)\s*([+-]\d+(?:[.,]\d+)?)$/);
      const texto = (m ? m[1] : f).trim();
      return { texto: texto.charAt(0).toUpperCase() + texto.slice(1), puntos: m ? m[2] : "" };
    });
}
