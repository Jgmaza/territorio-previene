import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { cargarDatos } from "@/lib/qvacData";
import { barriosPorZona } from "@/lib/landingStats";
import { hashCedula, normalizarCedula, resolverConsultaCiudadana } from "@/lib/ciudadano";
import { ID_ZONA } from "@/lib/qvacContext";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ciudadano/validar  { cedula?: string, barrio?: string }
 *
 * Valida la consulta ciudadana por cédula del dueño del inmueble (#101, cableado a #105 / #112):
 *  - Si `CEDULA_PEPPER` (≥ 16 caracteres) y Supabase están configurados, busca `usuario` por `cedula_hash`
 *    (HMAC-SHA256) y resuelve su `id_zona` (directa o vía `inmueble_base`).
 *  - Mientras el padrón real no esté poblado, cae de forma transparente al mock determinista documentado.
 *  - Ley 1581: nunca registra la cédula en logs, nunca devuelve `id_inmueble` ni PII, y nunca emite
 *    cookies de sesión institucional (`tp_sesion`).
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }

  const datos = await cargarDatos();
  const zonasValidas = datos.planes.map((p) => p.id_zona).filter((z) => ID_ZONA.test(z));
  const barrios = barriosPorZona(
    datos.inmuebles.map((i) => ({ barrio: i.barrio ?? "", id_zona: i.id_zona ?? "" })),
  );

  let zonaDesdeBd: string | null = null;
  let modoBdActivo = false;

  const cedulaNorm = normalizarCedula(body.cedula);
  const pepper = (process.env.CEDULA_PEPPER ?? "").trim();
  const db = getDb();

  if (cedulaNorm && pepper.length >= 16 && db) {
    try {
      const cedulaHash = hashCedula(cedulaNorm, pepper);
      const { data: usr, error } = await db
        .from("usuario")
        .select("id_zona, id_inmueble, app_rol, activo")
        .eq("cedula_hash", cedulaHash)
        .eq("activo", true)
        .limit(1)
        .maybeSingle();

      if (!error) {
        modoBdActivo = true;
        if (usr?.id_zona && ID_ZONA.test(String(usr.id_zona))) {
          zonaDesdeBd = String(usr.id_zona);
        } else if (usr?.id_inmueble) {
          const idInm = String(usr.id_inmueble);
          const localMatch = datos.inmuebles.find((i) => i.id_inmueble === idInm);
          if (localMatch?.id_zona && ID_ZONA.test(localMatch.id_zona)) {
            zonaDesdeBd = localMatch.id_zona;
          } else {
            const { data: inm } = await db
              .from("inmueble_base")
              .select("id_zona")
              .eq("id_inmueble", idInm)
              .limit(1)
              .maybeSingle();
            if (inm?.id_zona && ID_ZONA.test(String(inm.id_zona))) {
              zonaDesdeBd = String(inm.id_zona);
            }
          }
        }
      }
    } catch {
      // Sin loguear jamás la cédula; si la tabla aún no está lista cae al mock local.
      zonaDesdeBd = null;
    }
  }

  const res = resolverConsultaCiudadana(
    { cedula: body.cedula, barrio: body.barrio },
    { zonasValidas, barrios, zonaDesdeBd, modoBdActivo },
  );

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json(res, {
    headers: { "Cache-Control": "no-store" },
  });
}
