import { NextRequest, NextResponse } from "next/server";
import { autorizar } from "@/lib/autorizar";
import { cargarDatos } from "@/lib/qvacData";
import { senalesDesdeWorker } from "@/lib/senales";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/senales — estado de lluvia vs umbral e incidentes vigentes por zona (#89).
 * Solo agregados por zona. Restringido a sesión institucional (campo o monitoreo).
 */
export async function GET(req: NextRequest) {
  const denegado = autorizar(req, "campo");
  if (denegado) return denegado;
  const datos = await cargarDatos();
  return NextResponse.json(senalesDesdeWorker(datos.lluviaZonas, datos.incidentes ?? []));
}
