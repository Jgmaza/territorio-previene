import { NextResponse } from "next/server";
import { cargarDatos } from "@/lib/qvacData";
import { statsLanding } from "@/lib/landingStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/landing — estadísticas públicas de la landing ciudadana (#87).
 * Solo agregados territoriales (score + histórico UNGRD): ningún dato de inmuebles ni hogares.
 */
export async function GET() {
  const datos = await cargarDatos();
  return NextResponse.json(statsLanding(datos.meta, datos.ungrd));
}
