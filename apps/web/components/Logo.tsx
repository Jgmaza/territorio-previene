/**
 * Logo oficial de Ceiba (arte original sin modificaciones en /brand/ceiba-logo.png).
 */
export function Logo({
  className = "size-8",
  titulo = "Ceiba",
  variant = "default",
}: {
  className?: string;
  titulo?: string;
  variant?: "default" | "mono-light" | "pwa";
}) {
  return (
    <img
      src="/brand/ceiba-logo.png"
      alt={titulo}
      className={`object-contain ${variant === "mono-light" ? "invert" : ""} ${className}`}
      draggable={false}
    />
  );
}
