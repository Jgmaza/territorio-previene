"use client";

import { useState } from "react";
import { Icon } from "../Icon";

/** Video explicativo (#87): URL pública configurable. Sin URL o si falla la carga, queda el espacio reservado. */
const VIDEO_URL = process.env.NEXT_PUBLIC_LANDING_VIDEO_URL ?? "";

export function VideoBloque() {
  const [falla, setFalla] = useState(!VIDEO_URL);
  if (falla) {
    return (
      <div className="flex aspect-video w-full flex-col border border-hairline bg-canvas p-5 sm:p-6">
        <span className="flex size-12 items-center justify-center bg-primary text-ink-deep" aria-hidden>
          <Icon name="play_arrow" filled size={28} />
        </span>
        <div className="mt-auto">
          <p className="font-display text-lg text-ink">El recorrido en video llega pronto</p>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-body">
            Dos minutos con las tres vistas de la app. Mientras tanto, baja y míralo paso a paso.
          </p>
        </div>
      </div>
    );
  }
  return (
    <video
      className="aspect-video w-full border border-hairline bg-ink object-cover"
      src={VIDEO_URL}
      controls
      preload="metadata"
      playsInline
      onError={() => setFalla(true)}
    >
      Tu navegador no puede reproducir este video.
    </video>
  );
}
