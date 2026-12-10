/**
 * Cola de visitas del funcionario de campo (#90). Regla de priorización alineada al score y al plan:
 *
 * 1. Entran solo inmuebles en nivel crítico o alto (ponderado-v1).
 * 2. Pendientes y "sin acceso" van antes que las visitas ya realizadas.
 * 3. Orden de intervención de la zona en el plan (plan_zonas.orden, 1 primero).
 * 4. Dentro de la zona, críticos antes que altos.
 * 5. Más personas vulnerables (menores de 5 + adultos mayores + discapacidad) primero.
 * 6. Mayor puntaje primero; empate final por id para que el orden sea estable.
 */
import type { PlanZona, RiesgoInmueble } from "./types";
import type { EstadoVisita } from "./visitas";

export interface ItemCola {
  inmueble: RiesgoInmueble;
  estado: EstadoVisita;
  ordenZona: number;
  vulnerables: number;
}

const vulnerables = (i: RiesgoInmueble) =>
  (i.menores_5 || 0) + (i.adultos_mayores || 0) + (i.personas_discapacidad || 0);

export function construirCola(
  inmuebles: RiesgoInmueble[],
  planByZona: Record<string, PlanZona>,
  estados: Record<string, EstadoVisita>,
): ItemCola[] {
  return inmuebles
    .filter((i) => i.nivel === "critico" || i.nivel === "alto")
    .map((i) => ({
      inmueble: i,
      estado: estados[i.id_inmueble] ?? "pendiente",
      ordenZona: planByZona[i.id_zona]?.orden ?? 99,
      vulnerables: vulnerables(i),
    }))
    .sort(
      (a, b) =>
        Number(a.estado === "realizada") - Number(b.estado === "realizada") ||
        a.ordenZona - b.ordenZona ||
        Number(b.inmueble.nivel === "critico") - Number(a.inmueble.nivel === "critico") ||
        b.vulnerables - a.vulnerables ||
        b.inmueble.puntaje - a.inmueble.puntaje ||
        a.inmueble.id_inmueble.localeCompare(b.inmueble.id_inmueble),
    );
}

/** Motivo corto de la posición en la cola, para mostrarlo en la tarjeta. */
export function motivoPrioridad(item: ItemCola): string {
  const partes = [`zona prioridad ${item.ordenZona}`];
  if (item.vulnerables > 0) partes.push(`${item.vulnerables} vulnerables`);
  return partes.join(" · ");
}

export function siguientePendiente(cola: ItemCola[], actualId?: string): ItemCola | undefined {
  return cola.find((c) => c.estado !== "realizada" && c.inmueble.id_inmueble !== actualId);
}

export const ETIQUETA_ESTADO: Record<EstadoVisita, string> = {
  pendiente: "Sin visita",
  realizada: "Visitado",
  no_se_pudo: "Sin acceso",
};
