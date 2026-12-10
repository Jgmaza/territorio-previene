/**
 * Visita de campo: checklist por tipo de amenaza y persistencia local (funciona sin conexión).
 * El registro vive en el navegador del funcionario; solo se envía a QVAC la visita del inmueble consultado.
 */
export type EstadoVisita = "pendiente" | "realizada" | "no_se_pudo";

export interface ItemChecklist {
  id: string;
  label: string;
}

export interface VisitaLocal {
  estado: EstadoVisita;
  /** id del ítem → true (cumple / confirmado), false (problema), null (sin revisar) */
  checklist: Record<string, boolean | null>;
  notas: string;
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

export const visitaVacia = (): VisitaLocal => ({ estado: "pendiente", checklist: {}, notas: "" });

const key = (id: string) => `tp_visita_${id}`;

export function cargarVisita(id: string): VisitaLocal {
  try {
    const raw = localStorage.getItem(key(id));
    if (raw) return { ...visitaVacia(), ...JSON.parse(raw) };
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
  return {
    estado: v.estado,
    checklist: items.map((i) => ({ id: i.id, ok: v.checklist[i.id] ?? null })),
    notas: v.notas,
  };
}
