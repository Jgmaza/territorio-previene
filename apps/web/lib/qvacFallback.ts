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

const ACCIONES_RESPALDO: Record<string, string[]> = {
  inundacion: [
    "Guarda documentos, medicamentos, agua potable y linterna en una mochila impermeable en un punto alto.",
    "Ubica con tu familia la ruta segura hacia terreno alto y nunca cruces calles o arroyos con corriente.",
    "Mantén limpios los desagües, canales y rejillas frente a tu vivienda antes de lluvias fuertes.",
  ],
  deslizamiento: [
    "Revisa si aparecen grietas nuevas en muros, pisos, postes o taludes después de lluvias intensas.",
    "Ten lista una mochila de emergencia y acuerda un punto de encuentro fuera de la zona de ladera.",
    "Si notas filtraciones repentinas, crujidos o movimiento de tierra, aléjate de inmediato y llama al 123.",
  ],
  incendio_forestal: [
    "Retira hojas secas, basura y material inflamable alrededor de tu vivienda.",
    "Cierra ventanas y protege rendijas con paños húmedos si percibes humo cercano.",
    "No intentes apagar focos grandes por tu cuenta: aléjate en contra del viento y reporta al 123 o 119.",
  ],
};

function explicarMedidaRespaldo(medida: string | undefined): string {
  switch (medida) {
    case "reubicar":
      return "El plan territorial prioriza visitas técnicas y protección especial para los sectores más expuestos de esta zona.";
    case "mitigar":
      return "El plan territorial contempla obras de mitigación física y mejoras preventivas en puntos críticos del sector.";
    case "vigilar":
      return "La zona está en vigilancia preventiva y seguimiento técnico de señales tempranas.";
    default:
      return "La zona cuenta con orientación preventiva comunitaria y monitoreo de canales oficiales.";
  }
}

export function respaldoLocal(actor: QvacActor, c: Ctx, pregunta?: string | null): string {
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
  const emergencias = canales.filter((x) => x.tipo === "emergencia");
  const informativos = canales.filter((x) => x.tipo !== "emergencia");
  const amenazaLegible = String(z.tipo_amenaza ?? "amenaza").replace("_", " ");
  const sector = (z.barrios ?? []).slice(0, 3).join(", ") || `zona ${z.id_zona ?? ""}`.trim();
  const acciones = ACCIONES_RESPALDO[String(z.tipo_amenaza)] ?? [
    "Prepara una mochila con documentos, medicinas, agua y linterna.",
    "Acuerda con tu familia una ruta segura y un punto de encuentro.",
    "Atiende únicamente avisos de canales oficiales verificados.",
  ];
  const q = (pregunta ?? "").toLowerCase();

  if (q && /(canal|l[ií]nea|llamar|tel[eé]fono|acudir|contacto|emergencia|123|bombero|defensa)/.test(q)) {
    return [
      `Canales oficiales verificados para ${sector} (riesgo ${z.riesgo_zona} por ${amenazaLegible}):`,
      emergencias.length
        ? "**Para emergencias en curso:**\n" +
          emergencias
            .map((x) => `• **${x.nombre}** (${x.contacto}): ${x.para_que}${x.horario ? ` Horario: ${x.horario}.` : ""}`)
            .join("\n")
        : "En cualquier emergencia en curso, comunícate de inmediato con la línea **123**.",
      informativos.length
        ? "**Para orientación e información (no emergencias):**\n" +
          informativos
            .map((x) => `• **${x.nombre}** (${x.contacto}): ${x.para_que}${x.horario ? ` Horario: ${x.horario}.` : ""}`)
            .join("\n")
        : null,
      cola,
    ].filter(Boolean).join("\n\n");
  }

  if (q && /(lluvia|aguacero|clima|alerta|se[ñn]al|ideam|umbral)/.test(q)) {
    const incidentes = (c.senales?.incidentes ?? []) as Ctx[];
    return [
      `Estado reciente de señales en ${sector} (amenaza principal: ${amenazaLegible}, riesgo ${z.riesgo_zona}):`,
      lluvia ?? "No hay reporte de lluvia fuera de lo habitual en la última lectura disponible para tu zona.",
      incidentes.length
        ? "Avisos registrados:\n" + incidentes.map((i) => `• ${i.titulo} (${i.fuente})`).join("\n")
        : "Sin incidentes adicionales activos reportados por el monitoreo automático.",
      "Recuerda que los reportes de estación tienen ventana de actualización; si observas riesgo inmediato en tu calle o vivienda, llama al **123**.",
      cola,
    ].filter(Boolean).join("\n\n");
  }

  if (q && /(por qu[eé]|nivel|riesgo|medida|significa|plan)/.test(q)) {
    return [
      `Tu sector (${sector}) presenta **riesgo ${z.riesgo_zona}** asociado principalmente a **${amenazaLegible}**.`,
      explicarMedidaRespaldo(z.medida_plan),
      lluvia,
      "Esta valoración es agregada por zona (Ley 1581: no expone viviendas individuales). Ante una emergencia activa, comunícate con la línea **123**.",
      cola,
    ].filter(Boolean).join("\n\n");
  }

  if (q && /(qu[eé] hacer|mochila|ruta|preparar|hoy|casa|familia|grieta|humo|evacuar)/.test(q)) {
    return [
      `Pasos recomendados hoy en casa frente a **${amenazaLegible}** (${sector}, riesgo ${z.riesgo_zona}):`,
      acciones.map((a, idx) => `${idx + 1}. ${a}`).join("\n"),
      emergencias.length
        ? `Si la situación pasa a emergencia, llama primero a: ${emergencias.map((x) => `${x.nombre} (${x.contacto})`).join(" · ")}.`
        : "Ante emergencia en curso, llama al **123**.",
      cola,
    ].filter(Boolean).join("\n\n");
  }

  return [
    `Familias de ${sector}: riesgo **${z.riesgo_zona}** por **${amenazaLegible}**. ${explicarMedidaRespaldo(z.medida_plan)}`,
    lluvia,
    "**Qué preparar hoy en familia:**\n" + acciones.map((a, idx) => `${idx + 1}. ${a}`).join("\n"),
    canales.length
      ? "**Canales oficiales verificados:**\n" +
        canales.map((x) => `• ${x.nombre}${x.contacto ? ` (${x.contacto})` : ""}: ${x.para_que}`).join("\n")
      : "Para canales y números oficiales, consulten al funcionario de su zona; no usen números no verificados.",
    cola,
  ].filter(Boolean).join("\n\n");
}
