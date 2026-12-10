"use client";

import { AvisosZona } from "./AvisosZona";
import { Icon } from "./Icon";
import { nombreAmenaza } from "@/lib/format";
import {
  accionesPreparacion,
  canalesParaAmenaza,
  nivelZonaFamilias,
} from "@/lib/familiasView";
import type { PlanZona } from "@/lib/types";

// Color = semántica de riesgo de Territorio (no la marca). El amarillo de "medio" solo va en barra y punto.
const NIVEL_STYLE = {
  alto: { barra: "border-riesgo-critico", punto: "bg-riesgo-critico", label: "Riesgo alto en tu zona" },
  medio: { barra: "border-riesgo-medio", punto: "bg-riesgo-medio", label: "Riesgo medio: toma precauciones" },
  bajo: { barra: "border-riesgo-bajo", punto: "bg-riesgo-bajo", label: "Riesgo bajo: en seguimiento" },
} as const;

/** Vista ciudadana L3: alerta simple, 3 acciones de preparación y canales oficiales verificados (Ley 1581). */
export function FamiliasPanel({
  plan,
  maxCanales,
}: {
  plan: PlanZona;
  /** Recorta la lista de canales (la landing muestra solo las dos líneas de emergencia). */
  maxCanales?: number;
}) {
  const nivel = nivelZonaFamilias(plan);
  const style = NIVEL_STYLE[nivel];
  const acciones = accionesPreparacion(plan.tipo_amenaza);
  const canales = canalesParaAmenaza(plan.tipo_amenaza).slice(0, maxCanales);

  return (
    <div className="space-y-5 text-sm">
      <div className={`border-l-4 bg-canvas-soft py-3 pl-4 pr-3 ${style.barra}`}>
        <p className="flex items-center gap-2 font-display text-lg leading-tight text-ink">
          <span className={`size-2.5 shrink-0 rounded-full ${style.punto}`} aria-hidden />
          {style.label}
        </p>
        <p className="mt-1.5 text-sm text-body">
          Amenaza principal: <span className="font-semibold text-ink">{nombreAmenaza(plan.tipo_amenaza)}</span>.
          Acción de la autoridad: <span className="font-semibold text-ink">{plan.medida}</span>.
        </p>
      </div>

      <AvisosZona idZona={plan.id_zona} tipoAmenaza={plan.tipo_amenaza} />

      <div>
        <h3 className="text-sm font-semibold text-ink">Tres cosas que puedes hacer hoy</h3>
        <ol className="mt-2 space-y-2">
          {acciones.map((acc, i) => (
            <li key={acc} className="flex gap-3 text-sm leading-relaxed text-body">
              <span className="cifra flex size-6 shrink-0 items-center justify-center bg-primary-pale text-xs font-semibold text-ink-deep">
                {i + 1}
              </span>
              <span className="pt-0.5">{acc}</span>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-ink">Canales oficiales verificados</h3>
        <ul className="mt-2 divide-y divide-hairline border border-hairline">
          {canales.map((c) => (
            <li key={c.id} className="flex items-start gap-3 px-3 py-2.5">
              <Icon name="call" size={18} className="mt-0.5 text-mute" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-sm font-semibold text-ink">{c.nombre}</span>
                  <span className="cifra font-display text-base text-ink">{c.contacto}</span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-mute">{c.para_que}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-mute">
          <Icon name="visibility_off" size={14} />
          Consulta anónima (Ley 1581). No se muestran predios individuales ni datos de vecinos.
        </p>
      </div>
    </div>
  );
}
