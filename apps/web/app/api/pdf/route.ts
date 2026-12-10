import { NextRequest, NextResponse } from "next/server";
import { autorizar } from "@/lib/autorizar";
import { cargarDatos } from "@/lib/qvacData";
import { armarFicha, type TipoPdf } from "@/lib/pdfFicha";
import { renderizarPdf } from "@/lib/pdfRender";
import type { QvacActor } from "@/lib/roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIPOS: TipoPdf[] = ["inmueble", "zona", "familia"];
const ACTORES: QvacActor[] = ["prevencion", "campo", "familias"];

/**
 * POST /api/pdf  { tipo: "inmueble"|"zona"|"familia", actor, id_zona?, id_inmueble?, visita? }
 * Devuelve un PDF armado con una plantilla y los datos del modelo (lib/pdfFicha.ts). No usa IA.
 * La privacidad por rol se aplica en el servidor, igual que en /api/qvac.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const tipo = body.tipo as TipoPdf;
  const actor = (body.actor ?? "prevencion") as QvacActor;
  if (!TIPOS.includes(tipo)) return NextResponse.json({ error: "tipo inválido" }, { status: 400 });
  if (!ACTORES.includes(actor)) return NextResponse.json({ error: "actor inválido" }, { status: 400 });
  const denegado = autorizar(req, actor);
  if (denegado) return denegado;

  const datos = await cargarDatos();
  if (!datos.planes.length) return NextResponse.json({ error: "Datos del modelo no disponibles" }, { status: 503 });

  const r = armarFicha(tipo, actor, datos, {
    id_zona: typeof body.id_zona === "string" ? body.id_zona : undefined,
    id_inmueble: typeof body.id_inmueble === "string" ? body.id_inmueble : undefined,
    visita: body.visita,
  });
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });

  const pdf = await renderizarPdf(r.ficha);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${r.ficha.archivo}"`,
      "Cache-Control": "no-store",
    },
  });
}
