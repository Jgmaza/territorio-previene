/** Respuesta local cuando Fabric no está disponible: plantillas sobre el mismo contexto (sin IA). */
import type { QvacActor } from "./roles";

type Ctx = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const cop = (v: number) => `$${Math.round(v / 1e6).toLocaleString("es-CO")} M`;

function lineaLluvia(l: Ctx | null | undefined): string | null {
  if (!l) return null;
  const cuando = l.tiempo_real ? "en este momento" : `en la última ventana publicada (hace ~${Math.round(l.retraso_horas)} h)`;
  if (l.estado === "sin_umbral") return null;
  return `Lluvia ${cuando}: ${l.mm_1h_max} mm/h frente al umbral de ${l.umbral_mm_h} mm/h (${String(l.estado).replace("_", " ")}).`;
}

export function respaldoLocal(actor: QvacActor, c: Ctx): string {
  const z = c.zona ?? {};
  const lluvia = lineaLluvia(c.senales?.lluvia);
  const cola = "(Respuesta local de respaldo, sin IA: QVAC Fabric no respondió.)";

  if (actor === "prevencion") {
    if (!z.id_zona) return `Selecciona una zona para ver qué prevenir.\n${cola}`;
    const cob = z.cobertura_inmuebles ?? {};
    return [
      `Zona ${z.id_zona} (${String(z.tipo_amenaza).replace("_", " ")}): intervención #${z.orden}, medida «${z.medida}».`,
      `${z.n_criticos} críticos y ${z.n_altos} altos de ${z.n_inmuebles} inmuebles; ${z.vulnerables_criticos} menores/mayores/discapacidad en crítico.`,
      `La medida de la zona es la más intensa que necesita un crítico; por inmueble: reubicar ${cob.reubicar}, mitigar ${cob.mitigar}, vigilar ${cob.vigilar}, comunicar ${cob.comunicar}.`,
      `Meta: ${z.meta?.criticos_salen_de_critico} críticos (${z.meta?.personas_salen_de_critico} personas) salen de crítico; ${z.meta?.inmuebles_bajan_nivel} inmuebles bajan de nivel.`,
      `Costo del plan ${cop(z.costos_cop?.plan)} frente a ${cop(z.costos_cop?.no_actuar)} de no actuar.`,
      lluvia,
      cola,
    ].filter(Boolean).join("\n");
  }

  if (actor === "campo") {
    const i = c.inmueble;
    return [
      i ? `Visita ${i.id_inmueble} (${i.barrio}): ${i.nivel}, ${i.puntaje} pts, prioridad #${i.rank}.` : `Visita en zona ${z.id_zona}.`,
      i ? `Qué subió el puntaje: ${String(i.factores_top).split("|").join("; ")}.` : null,
      `Medida del plan: «${i?.medida ?? z.medida}»: verifica material y estado estructural, y según la amenaza el drenaje, el muro o la vegetación.`,
      i && i.vulnerables.menores_5 + i.vulnerables.adultos_mayores + i.vulnerables.discapacidad > 0
        ? `Registrados: ${i.vulnerables.menores_5} menores de 5, ${i.vulnerables.adultos_mayores} mayores, ${i.vulnerables.discapacidad} con discapacidad. Confírmalo y anota cambios.`
        : null,
      lluvia,
      "Documenta con foto y reporta cambios. No cambia el nivel oficial.",
      cola,
    ].filter(Boolean).join("\n");
  }

  const canales = (c.canales_verificados ?? []) as Ctx[];
  return [
    `Familias de ${(z.barrios ?? []).slice(0, 3).join(", ") || "su zona"}: riesgo ${z.riesgo_zona} por ${String(z.tipo_amenaza).replace("_", " ")}.`,
    lluvia,
    "Preparen: documentos y medicinas a mano, ruta y punto alto acordados en familia, y atención a las indicaciones oficiales.",
    canales.length
      ? "Canales oficiales:\n" + canales.map((x) => `• ${x.nombre}${x.contacto ? ` (${x.contacto})` : ""}: ${x.para_que}`).join("\n")
      : "Para canales y números oficiales, consulten al funcionario de su zona; no usen números no verificados.",
    cola,
  ].filter(Boolean).join("\n");
}
