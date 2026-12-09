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
