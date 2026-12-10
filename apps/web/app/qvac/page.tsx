import type { Metadata } from "next";
import { ChatFamilias, type ZonaCiudadana } from "@/components/familias/ChatFamilias";
import { cargarDatos } from "@/lib/qvacData";
import { ID_ZONA, senalLluvia } from "@/lib/qvacContext";
import { barriosPorZona } from "@/lib/landingStats";
import { CANALES_OFICIALES_VERIFICADOS, nivelZonaFamilias, type CanalOficial } from "@/lib/familiasView";
import type { VinculoCiudadano } from "@/lib/ciudadano";
import type { PlanMedida } from "@/lib/types";

const MEDIDAS_VALIDAS: PlanMedida[] = ["reubicar", "mitigar", "vigilar", "comunicar"];

export const metadata: Metadata = {
  title: "Orientación ciudadana QVAC | Territorio Previene",
  description:
    "Consulta el diagnóstico preventivo de tu zona en Barranquilla, conversa con la IA local QVAC y conoce los canales oficiales verificados.",
};

export const dynamic = "force-dynamic";

const VINCULOS_VALIDOS: VinculoCiudadano[] = ["cedula_bd", "cedula_mock", "barrio", "mapa"];

/**
 * Página ciudadana dedicada (/qvac) — Issue #101.
 *
 * Ley 1581: aquí se filtran los datos en el SERVIDOR antes de enviar props al navegador.
 * Solo viajan agregados por zona (nivel ciudadano, amenaza, medida, lluvia reciente y canales verificados);
 * jamás viajan predios individuales, coordenadas, hogares, costos COP ni cédulas.
 */
export default async function PaginaQvacFamilias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawZona = typeof sp.zona === "string" ? sp.zona.trim() : "";
  const rawLugar = typeof sp.lugar === "string" ? sp.lugar.trim().slice(0, 80) : undefined;
  const rawVinculo = typeof sp.vinculo === "string" ? sp.vinculo.trim() : "";

  const datos = await cargarDatos();
  const barrios = barriosPorZona(
    datos.inmuebles.map((i) => ({ barrio: i.barrio ?? "", id_zona: i.id_zona ?? "" })),
  );

  const zonas: ZonaCiudadana[] = datos.planes
    .filter((p) => ID_ZONA.test(p.id_zona ?? ""))
    .map((p) => {
      const nCriticos = Number(p.n_criticos) || 0;
      const nInmuebles = Number(p.n_inmuebles) || 0;
      const medida: PlanMedida = MEDIDAS_VALIDAS.includes(p.medida as PlanMedida)
        ? (p.medida as PlanMedida)
        : "comunicar";
      const lluviaRaw = senalLluvia(datos, p.id_zona);
      const barriosZona = barrios.filter((b) => b.id_zona === p.id_zona).map((b) => b.barrio);

      return {
        id_zona: p.id_zona,
        tipo_amenaza: p.tipo_amenaza || "inundacion",
        medida,
        orden: Number(p.orden) || 99,
        nivel: nivelZonaFamilias({ n_criticos: nCriticos, n_inmuebles: nInmuebles, medida }),
        barrios: barriosZona,
        lluvia: lluviaRaw
          ? {
              estado: String(lluviaRaw.estado ?? "normal"),
              mm_1h_max: Number.isFinite(Number(lluviaRaw.mm_1h_max)) ? Number(lluviaRaw.mm_1h_max) : null,
              umbral_mm_h: Number.isFinite(Number(lluviaRaw.umbral_mm_h)) ? Number(lluviaRaw.umbral_mm_h) : null,
              retraso_horas: Number.isFinite(Number(lluviaRaw.retraso_horas)) ? Number(lluviaRaw.retraso_horas) : null,
              tiempo_real: Boolean(lluviaRaw.tiempo_real),
            }
          : null,
      };
    })
    .sort((a, b) => a.orden - b.orden);

  const canalesArchivo = ((datos.canales?.canales ?? []) as Record<string, unknown>[])
    .filter((c) => c.verificado === true)
    .map(
      (c): CanalOficial => ({
        id: String(c.id ?? ""),
        nombre: String(c.nombre ?? ""),
        entidad: String(c.entidad ?? ""),
        tipo: c.tipo === "emergencia" ? "emergencia" : "informacion",
        contacto: String(c.contacto ?? ""),
        para_que: String(c.para_que ?? ""),
        horario: typeof c.horario === "string" ? c.horario : undefined,
        amenazas: Array.isArray(c.amenazas) ? c.amenazas.map(String) : ["todas"],
        verificado: true,
      }),
    );

  const canales = canalesArchivo.length > 0 ? canalesArchivo : CANALES_OFICIALES_VERIFICADOS;
  const zonaInicialId = ID_ZONA.test(rawZona) && zonas.some((z) => z.id_zona === rawZona) ? rawZona : undefined;
  const vinculoInicial = VINCULOS_VALIDOS.includes(rawVinculo as VinculoCiudadano)
    ? (rawVinculo as VinculoCiudadano)
    : undefined;

  return (
    <ChatFamilias
      zonas={zonas}
      barrios={barrios}
      canales={canales}
      zonaInicialId={zonaInicialId}
      lugarInicial={rawLugar}
      vinculoInicial={vinculoInicial}
    />
  );
}
