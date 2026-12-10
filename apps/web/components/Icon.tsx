import type { CSSProperties } from "react";

/**
 * Material Symbols Rounded. `filled` = relleno (FILL 1); sin él, contorno (FILL 0).
 * Nombres en https://fonts.google.com/icons (p. ej. "home", "warning", "water_drop").
 */
export function Icon({
  name,
  filled = false,
  size = 24,
  className = "",
  style,
}: {
  name: string;
  filled?: boolean;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-rounded ${className}`}
      style={{ fontSize: size, fontVariationSettings: `"FILL" ${filled ? 1 : 0}`, ...style }}
    >
      {name}
    </span>
  );
}
