import type { MapaLanding } from "@/lib/landingMapa";
import { rutaPrioridad } from "@/lib/landingMapa";

const NIVEL_ATRIBUTO = { Crítico: "critico", Alto: "alto", Medio: "medio" } as const;

/**
 * Las zonas de amenaza dibujadas como plano: mismos colores que el mapa de la app (alta naranja, media ámbar,
 * cauces azules). En la landing es SVG puro: no carga Leaflet ni teselas.
 * modo "hero": entrada escalonada en el orden de prioridad del plan.
 * modo "recorrido": el contenedor con data-paso (1 a 5) cambia lo que se resalta; lo maneja Recorrido.
 */
export function MapaZonas({
  mapa,
  modo,
  idBase,
  titulo,
  rutaCuantas = 5,
}: {
  mapa: MapaLanding;
  modo: "hero" | "recorrido";
  idBase: string;
  titulo: string;
  rutaCuantas?: number;
}) {
  const { ancho, alto, zonas, cauces, resumen } = mapa;
  const orden = new Map(resumen.map((z, i) => [z.id, i]));
  const nivel = new Map(resumen.map((z) => [z.id, NIVEL_ATRIBUTO[z.nivel]]));
  const primera = resumen[0]?.id;
  const enRuta = new Set(resumen.slice(0, rutaCuantas).map((z) => z.id));

  return (
    <svg
      viewBox={`0 0 ${ancho} ${alto}`}
      role="img"
      aria-labelledby={`${idBase}-titulo`}
      className={`mz block w-full ${modo === "hero" ? "mz-hero h-auto" : "h-full"}`}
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

      {modo === "hero" && (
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
      )}

      {modo === "recorrido" && (
        <>
          <path d={rutaPrioridad(resumen, rutaCuantas)} pathLength={1} className="mz-ruta" />
          <g>
            {resumen.map((z) => (
              <g
                key={z.id}
                className="mz-insignia"
                data-ruta={enRuta.has(z.id) ? "" : undefined}
                data-primera={z.id === primera ? "" : undefined}
                transform={`translate(${z.cx} ${z.cy})`}
              >
                <rect x={-11} y={-11} width={22} height={22} />
                <text textAnchor="middle" dominantBaseline="central">
                  {z.orden}
                </text>
              </g>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}
