/**
 * Logo de Territorio Previene: un techo (el refugio, lo que se protege) sobre dos curvas de nivel (el
 * territorio y el agua que sube). Cuadro lime y trazo verde profundo, los colores de la marca.
 * El mismo dibujo está en app/icon.svg (favicon) y en public/icons (PWA).
 */
export function Logo({ className, titulo }: { className?: string; titulo?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      focusable="false"
    >
      <rect width="32" height="32" fill="#9fe870" />
      <g fill="none" stroke="#163300" strokeLinecap="round">
        <path d="M6.5 15.5 16 7l9.5 8.5" strokeWidth="3.4" strokeLinecap="square" />
        <path d="M7.5 20.5c2.8-1.2 5.7 1.2 8.5 0s5.7-1.2 8.5 0" strokeWidth="2.2" />
        <path d="M10.5 25c1.8-.9 3.7.9 5.5 0s3.7-.9 5.5 0" strokeWidth="2.2" />
      </g>
    </svg>
  );
}
