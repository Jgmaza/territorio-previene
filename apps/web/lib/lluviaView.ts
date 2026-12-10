/** Señal de lluvia del worker (lluvia_zonas.json). Sin dependencias: se testea con node --test. */

export interface LluviaZona {
  id_zona: string;
  estado: string;
  umbral_mm_h: number | null;
  mm_1h_max_24h: number;
  estacion_nombre: string;
  distancia_km: number;
  ultima_observacion: string;
}

export interface LluviaSnapshot {
  generado_en: string;
  tiempo_real: boolean;
  retraso_horas: number | null;
  zonas: LluviaZona[];
}

export type TonoLluvia = "normal" | "alerta" | "sin_umbral" | "sin_datos";

export interface EstadoLluvia {
  tono: TonoLluvia;
  etiqueta: string;
  detalle: string;
}

/** Aviso honesto: si el dato no es en tiempo real, se dice cuántas horas tiene. */
export function avisoTiempoReal(snap: LluviaSnapshot): string {
  if (snap.tiempo_real) return "";
  if (snap.retraso_horas == null) return "Sin tiempo real";
  return `Datos con ${Math.round(snap.retraso_horas)} h de retraso (no es tiempo real)`;
}

export function estadoLluvia(snap: LluviaSnapshot | null, idZona: string): EstadoLluvia {
  const zona = snap?.zonas.find((z) => z.id_zona === idZona);
  if (!snap || !zona) {
    return { tono: "sin_datos", etiqueta: "Lluvia sin datos", detalle: "" };
  }
  const aviso = avisoTiempoReal(snap);
  const partes = [
    `Máx. 24 h: ${zona.mm_1h_max_24h} mm/h`,
    zona.umbral_mm_h != null ? `umbral ${zona.umbral_mm_h} mm/h` : null,
    `estación ${zona.estacion_nombre}`,
    aviso || null,
  ].filter(Boolean);
  const detalle = partes.join(" · ");

  if (zona.estado === "normal") {
    return { tono: "normal", etiqueta: "Lluvia normal", detalle };
  }
  if (zona.estado === "sin_umbral") {
    return { tono: "sin_umbral", etiqueta: "Sin umbral de lluvia", detalle };
  }
  return {
    tono: "alerta",
    etiqueta: `Lluvia: ${zona.estado.replace(/_/g, " ")}`,
    detalle,
  };
}
