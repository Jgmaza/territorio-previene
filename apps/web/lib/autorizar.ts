/** Guardia de las rutas /api/*: el actor pedido debe corresponder a la sesión (lib/acceso.ts). */
import { NextRequest, NextResponse } from "next/server";
import { COOKIE, puedeActuar, rolDeSesion, type ActorAcceso } from "./acceso";

/** null si se permite; si no, la respuesta 401 que hay que devolver. */
export function autorizar(req: NextRequest, actor: ActorAcceso): NextResponse | null {
  if (puedeActuar(rolDeSesion(req.cookies.get(COOKIE)?.value), actor)) return null;
  return NextResponse.json({ error: "Acceso restringido: ingresa con el código institucional" }, { status: 401 });
}
