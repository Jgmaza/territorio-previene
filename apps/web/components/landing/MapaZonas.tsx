import type { MapaLanding } from "@/lib/landingMapa";

const NIVEL_ATRIBUTO = { Crítico: "critico", Alto: "alto", Medio: "medio" } as const;

/**
 * Las zonas de amenaza dibujadas como plano: mismos colores que el mapa de la app (alta naranja, media ámbar,
 * cauces azules). En la landing es SVG puro: no carga Leaflet ni teselas.
 * Entrada escalonada en el orden de prioridad del plan. En el hero queda de respaldo si el navegador no tiene WebGL.
 */
export function MapaZonas({
  mapa,
  idBase,
  titulo,
}: {
  mapa: MapaLanding;
  idBase: string;
  titulo: string;
}) {
  const { ancho, alto, zonas, cauces, resumen } = mapa;
  const orden = new Map(resumen.map((z, i) => [z.id, i]));
  const nivel = new Map(resumen.map((z) => [z.id, NIVEL_ATRIBUTO[z.nivel]]));
  const primera = resumen[0]?.id;

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      role="img"
      aria-labelledby={`${idBase}-titulo`}
      className="mz mz-hero block h-auto w-full"
    >
      <title id={`${idBase}-titulo`}>{titulo}</title>
      <defs>
        <pattern id={`${idBase}-reticula`} width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" fill="none" stroke="#e2e4dd" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={ancho} height={alto} fill={`url(#${idBase}-reticula)`} />

      <g>
        {zonas.map((z, i) => (
          <path
            key={`${z.id}-${z.nivelAmenaza}-${i}`}
            d={z.d}
            className="mz-zona"
            data-amenaza={z.nivelAmenaza}
            data-nivel={nivel.get(z.id) ?? "medio"}
            data-destacada={z.id === primera ? "" : undefined}
            style={{ "--i": orden.get(z.id) ?? 0 } as React.CSSProperties}
          />
        ))}
      </g>

      <g>
        {cauces.map((c, i) => (
          <path key={`${c.id}-${i}`} d={c.d} pathLength={1} className="mz-cauce" />
        ))}
      </g>

      <g className="mz-etiquetas" aria-hidden>
          {resumen.map((z) => {
            const derecha = z.cx + z.rx + 52 < ancho;
            return (
              <text
                key={z.id}
                x={derecha ? z.cx + z.rx + 6 : z.cx - z.rx - 6}
                y={z.cy}
                textAnchor={derecha ? "start" : "end"}
                dominantBaseline="central"
                style={{ "--i": orden.get(z.id) ?? 0 } as React.CSSProperties}
              >
                {z.id}
              </text>
            );
          })}
        </g>

    </svg>
  );
}
