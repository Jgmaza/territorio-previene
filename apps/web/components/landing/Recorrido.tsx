"use client";

import { useEffect, useRef, useState } from "react";
import type { MapaLanding } from "@/lib/landingMapa";
import { MapaZonas } from "./MapaZonas";

export interface PasoRecorrido {
  titulo: string;
  contenido: React.ReactNode;
}

const LEYENDA: Record<number, string> = {
  1: "Zonas de amenaza y cauces, sin calificar",
  2: "Color de cada zona según su nivel de riesgo",
  3: "Número de cada zona según su orden en el plan",
  4: "Ruta de la brigada por las cinco zonas prioritarias",
  5: "Lo que ve una familia de la zona prioritaria",
};

/**
 * "Cómo funciona" en cinco pasos: el plano de la derecha (arriba en móvil) queda fijo y cambia según el paso
 * que está en el centro de la pantalla. El cambio de estado lo hace IntersectionObserver; las transiciones son
 * CSS y se apagan con movimiento reducido (el estado cambia igual). Sin JS se ve el paso 1 y todo el texto.
 */
export function Recorrido({
  mapa,
  pasos,
  tarjetaFamilia,
}: {
  mapa: MapaLanding;
  pasos: PasoRecorrido[];
  tarjetaFamilia: { zona: string; nivel: string; acciones: string[] };
}) {
  const [paso, setPaso] = useState(1);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const i = refs.current.indexOf(e.target as HTMLLIElement);
          if (i >= 0) setPaso(i + 1);
        }
      },
      // Una franja delgada en el centro de la pantalla decide el paso activo.
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const el of refs.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="sticky top-14 z-10 -mx-5 border-b border-hairline bg-canvas-soft px-5 py-3 lg:order-2 lg:top-24 lg:mx-0 lg:h-[calc(100dvh-8rem)] lg:border-0 lg:bg-transparent lg:p-0">
        <div className="mz-recorrido relative mx-auto flex h-[34dvh] max-w-md flex-col lg:h-full lg:max-w-none" data-paso={paso}>
          <div className="relative min-h-0 flex-1">
            <div className="absolute inset-0 flex items-center justify-center border border-hairline bg-canvas p-2 lg:p-4">
              <div className="size-full">
                <MapaZonas
                  mapa={mapa}
                  modo="recorrido"
                  idBase="mz-recorrido"
                  titulo="Plano de las zonas que cambia con cada paso del recorrido"
                />
              </div>
            </div>

            <div
              aria-hidden
              className="lp-tarjeta-familia absolute bottom-3 left-3 right-3 max-w-[17rem] border border-hairline-strong bg-canvas p-3 text-left sm:bottom-4 sm:left-4"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span className="size-2 rounded-full bg-[#b42318]" />
                Tu zona: riesgo {tarjetaFamilia.nivel.toLowerCase()}
              </p>
              <p className="mt-0.5 text-[11px] text-mute">{tarjetaFamilia.zona}</p>
              <ol className="mt-2 space-y-1 text-[11px] leading-snug text-body">
                {tarjetaFamilia.acciones.map((a, i) => (
                  <li key={a} className="flex gap-1.5">
                    <span className="cifra font-semibold text-ink">{i + 1}.</span>
                    {a}
                  </li>
                ))}
              </ol>
              <p className="mt-2 border-t border-hairline pt-2 text-[11px] font-semibold text-negative-deep">
                Emergencia en curso: llama al 123
              </p>
            </div>
          </div>
          <p className="mt-2 flex items-center justify-between gap-3 text-xs text-mute" aria-live="polite">
            <span>{LEYENDA[paso]}</span>
            <span className="cifra shrink-0 font-semibold text-ink">
              {paso} de {pasos.length}
            </span>
          </p>
        </div>
      </div>

      <ol className="lp-pasos relative lg:order-1">
        <span aria-hidden className="absolute bottom-0 left-[17px] top-0 w-0.5 bg-hairline">
          <span className="lp-riel-relleno block h-full w-full bg-ink-deep" />
        </span>
        {pasos.map((p, i) => {
          const activo = paso === i + 1;
          return (
            <li
              key={p.titulo}
              ref={(el) => {
                refs.current[i] = el;
              }}
              className="relative flex min-h-[62dvh] items-center py-10 pl-14 lg:min-h-[78dvh]"
              aria-current={activo ? "step" : undefined}
            >
              <div className="relative max-w-md">
                <span
                  aria-hidden
                  className={`cifra absolute -left-14 top-0 flex size-9 items-center justify-center border font-display text-sm transition-colors duration-300 ${
                    activo ? "border-ink-deep bg-primary text-ink-deep" : "border-hairline-strong bg-canvas text-mute"
                  }`}
                >
                  {i + 1}
                </span>
                <h3 className="font-display text-2xl leading-tight text-ink sm:text-[1.75rem]">{p.titulo}</h3>
                <div className="mt-3 text-[15px] leading-relaxed text-body">{p.contenido}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
