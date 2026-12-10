import { NextRequest, NextResponse } from "next/server";
import { autorizar } from "@/lib/autorizar";
import { COOKIE, rolDeSesion } from "@/lib/acceso";
import { vistaPlan } from "@/lib/planInmueble";
import { cargarDatos } from "@/lib/qvacData";
import { ID_INMUEBLE } from "@/lib/qvacContext";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/plan?id_inmueble=INM-00045 → plan de mejoramiento generado por el worker (docs/WORKER_COLA.md).
 * Solo monitoreo y campo (sesión del servidor); campo no ve costos. Familias no tiene acceso: es por inmueble.
 */
export async function GET(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;
  const id = req.nextUrl.searchParams.get("id_inmueble") ?? "";
  if (!ID_INMUEBLE.test(id)) return NextResponse.json({ error: "id_inmueble inválido" }, { status: 400 });
  const datos = await cargarDatos();
  const plan = datos.planesInmueble?.[id];
  if (!plan) return NextResponse.json({ error: "Plan no disponible: el worker aún no lo generó" }, { status: 404 });
  const conCostos = rolDeSesion(req.cookies.get(COOKIE)?.value) === "monitoreo";
  return NextResponse.json({ plan: vistaPlan(plan, conCostos, true), origen: datos.origen ?? "archivos" });
}
