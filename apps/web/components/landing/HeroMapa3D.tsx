"use client";

import { useEffect, useRef, useState } from "react";
import { EVENTO_ELEGIR_ZONA, NIVEL_TEXTO, nombreAmenaza, type MapaBase, type ZonaMapa } from "@/lib/mapa3d/datos";
import type { EscenaMapa } from "@/lib/mapa3d/escena";

/** Primer ancestro que hace scroll; en la landing es la ventana. */
function padreConScroll(el: HTMLElement | null): HTMLElement | Window {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return window;
}

const ES_ANCHO = "(min-width: 1024px)";

/** Avisa qué zona tocó el visitante; ConsultaYChat muestra esa zona y baja hasta el resultado. */
function elegirZona(idZona: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENTO_ELEGIR_ZONA, { detail: idZona }));
}

/**
 * Maqueta 3D de las zonas de amenaza sobre el mapa de Barranquilla. Llena a su padre.
 * three.js y el mapa base se cargan aparte, solo cuando el hero se monta; sin WebGL queda `respaldo` (el plano 2D).
 */
export function HeroMapa3D({ zonas, respaldo }: { zonas: ZonaMapa[]; respaldo: React.ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<EscenaMapa | null>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "fallo">("cargando");
  const [hover, setHover] = useState<{ zona: ZonaMapa; x: number; y: number } | null>(null);
  const zonasRef = useRef(zonas);

  useEffect(() => {
    zonasRef.current = zonas;
    escena.current?.setZonas(zonas);
  }, [zonas]);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let vivo = true;
    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ancho = window.matchMedia(ES_ANCHO);
    let limpiar = () => {};

    Promise.all([
      import("@/lib/mapa3d/escena"),
      fetch("/data/mapa_base.json")
        .then((r) => (r.ok ? (r.json() as Promise<MapaBase>) : null))
        .catch(() => null),
    ])
      .then(([m, base]) => {
        if (!vivo) return;
        let e: EscenaMapa;
        try {
          e = m.crearEscena({
            contenedor: el,
            reducirMovimiento: reducir,
            desplazamiento: ancho.matches ? 0.22 : 0,
            onHover: (zona, x, y) => setHover(zona ? { zona, x, y } : null),
            onElegir: (zona) => elegirZona(zona.id_zona),
            onFallo: () => setEstado("fallo"),
          });
        } catch {
          setEstado("fallo");
          return;
        }
        escena.current = e;
        if (base) e.setBase(base);
        if (zonasRef.current.length) e.setZonas(zonasRef.current);
        setEstado("listo");

        // Solo dibuja mientras el hero está en pantalla.
        const io = new IntersectionObserver(([x]) => e.setActiva(x.isIntersecting), { threshold: 0 });
        io.observe(el);

        // Al bajar la página la cámara se inclina hacia la vista de plano.
        const seccion = (el.closest("section") as HTMLElement | null) ?? el;
        const fuente = padreConScroll(el);
        const alScroll = () => {
          const r = seccion.getBoundingClientRect();
          e.setScroll(-r.top / Math.max(r.height, 1));
        };
        fuente.addEventListener("scroll", alScroll, { passive: true });
        alScroll();

        const alCambiarAncho = () => e.setDesplazamiento(ancho.matches ? 0.22 : 0);
        ancho.addEventListener("change", alCambiarAncho);

        limpiar = () => {
          io.disconnect();
          fuente.removeEventListener("scroll", alScroll);
          ancho.removeEventListener("change", alCambiarAncho);
        };
      })
      .catch(() => vivo && setEstado("fallo"));

    return () => {
      vivo = false;
      limpiar();
      escena.current?.destruir();
      escena.current = null;
    };
  }, []);

  const ficha = hover && caja.current ? posicionFicha(hover.x, hover.y, caja.current) : null;

  return (
    <div
      ref={caja}
      role="img"
      aria-label={`Maqueta 3D de Barranquilla con las ${zonas.length} zonas de amenaza: la altura de cada bloque es el riesgo promedio de la zona y el color, su nivel de riesgo.`}
      className="relative h-full w-full overflow-hidden"
    >
      {estado === "fallo" && (
        <div className="absolute inset-0 flex items-center justify-center p-5 lg:left-auto lg:w-1/2 lg:p-10">
          <div className="w-full max-w-md border border-hairline bg-canvas p-3 sm:p-4">{respaldo}</div>
        </div>
      )}
      {estado === "cargando" && <div aria-hidden className="mapa-cuadricula absolute inset-0" />}
      {hover && ficha && (
        <div
          className="pointer-events-none absolute z-10 w-64 bg-ink px-3.5 py-3 text-white shadow-lg"
          style={{ left: ficha.left, top: ficha.top }}
        >
          <p className="text-sm font-semibold leading-snug">{hover.zona.nombre}</p>
          <p className="mt-1 text-xs text-white/75">
            {nombreAmenaza(hover.zona.amenaza)}
            {hover.zona.nivel ? ` · ${NIVEL_TEXTO[hover.zona.nivel]}` : ""}
          </p>
          {hover.zona.barrios.length > 0 && (
            <p className="mt-1.5 text-xs leading-relaxed text-white/60">{hover.zona.barrios.join(", ")}</p>
          )}
          <p className="mt-2 text-[11px] font-medium text-white">Clic para ver qué hacer en esta zona</p>
        </div>
      )}
    </div>
  );
}

function posicionFicha(x: number, y: number, el: HTMLElement) {
  const W = 256;
  const H = 120;
  const left = x + 16 + W > el.clientWidth ? x - W - 16 : x + 16;
  const top = Math.min(Math.max(y + 16, 8), el.clientHeight - H - 8);
  return { left: Math.max(8, left), top };
}
