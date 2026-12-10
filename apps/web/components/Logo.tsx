/**
 * Isotipo de Ceiba: copa amplia y raíces firmes (prevención antes de reconstruir).
 * Variantes:
 *  - "default": trazo tinta (#0A0A0A) sobre fondo transparente (headers claros)
 *  - "mono-light": trazo blanco sobre fondo transparente (headers oscuros)
 *  - "pwa": icono cuadrado redondeado azul marca (#1D4ED8) con isotipo blanco
 */
export function Logo({
  className,
  titulo,
  variant = "default",
}: {
  className?: string;
  titulo?: string;
  variant?: "default" | "mono-light" | "pwa";
}) {
  const isPwa = variant === "pwa";
  const strokeColor = variant === "default" ? "#0a0a0a" : "#ffffff";

  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      focusable="false"
    >
      {isPwa && <rect width="32" height="32" rx="7" fill="#1d4ed8" />}
      <g fill="none" stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
        {/* Copa amplia de la ceiba */}
        <path
          d="M8.5 15.5c-2.2 0-3.8-1.5-3.8-3.4 0-1.7 1.2-3 2.9-3.3.5-2.5 2.7-4.3 5.4-4.3 1.2 0 2.3.4 3.2 1 .9-.6 2-.9 3.1-.9 2.6 0 4.8 1.8 5.2 4.2 1.6.4 2.8 1.7 2.8 3.3 0 1.9-1.6 3.4-3.8 3.4H8.5Z"
          strokeWidth="2"
        />
        {/* Ramas principales */}
        <path d="M16 15.5V24.5" strokeWidth="2.3" />
        <path d="M16 18.2 11.5 14.5M16 18.2l4.5-3.7" strokeWidth="1.9" />
        {/* Raíces firmes */}
        <path d="M16 24.5c-1.8 1.4-4.2 2.2-7 2.4M16 24.5c1.8 1.4 4.2 2.2 7 2.4M16 24.5v2.6" strokeWidth="2" />
      </g>
    </svg>
  );
}
