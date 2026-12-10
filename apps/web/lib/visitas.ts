/**
 * Visita de campo: checklist por tipo de amenaza y persistencia local (funciona sin conexión).
 * El registro vive en el navegador del funcionario; solo se envía a QVAC la visita del inmueble consultado.
 */
export type EstadoVisita = "pendiente" | "realizada" | "no_se_pudo";

export interface ItemChecklist {
  id: string;
  label: string;
}

export const MAX_FOTOS = 3;

export const MOTIVOS_SIN_ACCESO = [
  "Vía inundada",
  "Predio cerrado",
  "Riesgo activo en el acceso",
] as const;

export interface VisitaLocal {
  estado: EstadoVisita;
  /** id del ítem → true (cumple / confirmado), false (problema), null (sin revisar) */
  checklist: Record<string, boolean | null>;
  notas: string;
  /** Motivo cuando estado === "no_se_pudo" (predio sin acceso). */
  motivoSinAcceso?: string;
  /** Cantidad de fotos de evidencia tomadas (0..MAX_FOTOS). */
  fotos: number;
  actualizada?: string;
}

const COMUN: ItemChecklist[] = [
  { id: "estructura", label: "Estado estructural y material confirmados" },
  { id: "vulnerables", label: "Conteo de menores, mayores y discapacidad confirmado" },
  { id: "socializacion", label: "Socialización de la medida de zona con la familia" },
  { id: "foto", label: "Foto de evidencia tomada" },
];

const POR_AMENAZA: Record<string, ItemChecklist[]> = {
  inundacion: [
    { id: "drenaje", label: "Drenaje y cauce cercano revisados" },
    { id: "marcas_agua", label: "Marcas de nivel de agua en muros" },
  ],
  deslizamiento: [
    { id: "grietas", label: "Grietas en muros, piso o terreno" },
    { id: "muro_drenaje", label: "Muro de contención y drenaje de ladera" },
  ],
  incendio_forestal: [
    { id: "vegetacion", label: "Vegetación seca junto a la vivienda" },
    { id: "acceso", label: "Acceso para vehículos de emergencia" },
  ],
};

export function checklistPara(tipoAmenaza: string): ItemChecklist[] {
  return [...(POR_AMENAZA[tipoAmenaza] ?? []), ...COMUN];
}

export const visitaVacia = (): VisitaLocal => ({
  estado: "pendiente",
  checklist: {},
  notas: "",
  motivoSinAcceso: "",
  fotos: 0,
});

export function actualizarFotos(v: VisitaLocal, delta: number): VisitaLocal {
  const fotos = Math.max(0, Math.min(MAX_FOTOS, (v.fotos ?? 0) + delta));
  return {
    ...v,
    fotos,
    checklist: {
      ...v.checklist,
      foto: fotos > 0 ? true : null,
    },
  };
}

export function progresoChecklist(v: VisitaLocal, items: ItemChecklist[]): { completados: number; total: number } {
  const completados = items.filter((it) => v.checklist[it.id] === true || v.checklist[it.id] === false).length;
  return { completados, total: items.length };
}

const key = (id: string) => `tp_visita_${id}`;

export function cargarVisita(id: string): VisitaLocal {
  try {
    const raw = localStorage.getItem(key(id));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...visitaVacia(),
        ...parsed,
        fotos: Math.max(0, Math.min(MAX_FOTOS, Number(parsed.fotos) || 0)),
      };
    }
  } catch {
    /* sin almacenamiento: se trabaja en memoria */
  }
  return visitaVacia();
}

export function guardarVisita(id: string, v: VisitaLocal): void {
  try {
    localStorage.setItem(key(id), JSON.stringify({ ...v, actualizada: new Date().toISOString() }));
  } catch {
    /* modo privado o cuota llena: no se rompe la visita */
  }
}

export function estadoGuardado(id: string): EstadoVisita {
  return cargarVisita(id).estado;
}

/** Forma que acepta /api/qvac. */
export function visitaParaQvac(v: VisitaLocal, items: ItemChecklist[]) {
  const prefijo =
    v.estado === "no_se_pudo" && v.motivoSinAcceso?.trim()
      ? `[Sin acceso: ${v.motivoSinAcceso.trim()}] `
      : "";
  const notas = `${prefijo}${v.notas}`.trim().slice(0, 500);
  return {
    estado: v.estado,
    checklist: items.map((i) => ({ id: i.id, ok: v.checklist[i.id] ?? null })),
    notas,
  };
}
