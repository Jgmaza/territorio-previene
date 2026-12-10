"use client";

import Link from "next/link";
import { FormCodigo } from "./FormCodigo";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  DESTINOS,
  etiquetaSesion,
  puedeEntrar,
  type Destino,
  type SesionAcceso,
} from "@/lib/navegacion";

const ICONO_DESTINO: Record<Destino, string> = {
  ciudadano: "home",
  monitoreo: "map",
  campo: "assignment_turned_in",
};

/** Marca: el logo (techo sobre curvas de nivel) y el nombre en Manrope. */
export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Logo className="size-8 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate font-display text-[15px] leading-tight text-ink">Territorio Previene</span>
        {!compacta && <span className="block truncate text-xs text-mute">Barranquilla, Atlántico</span>}
      </span>
    </span>
  );
}

/** Contenido común de sidebar (escritorio) y drawer (móvil). */
function ListaDestinos({
  actual,
  sesion,
  onIr,
  onCerrarSesion,
}: {
  actual: Destino;
  sesion: SesionAcceso;
  onIr: (d: Destino) => void;
  onCerrarSesion: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-5 pt-5">
        <Link href="/" aria-label="Territorio Previene, página principal" className="block">
          <Marca />
        </Link>
      </div>

      <ul className="flex flex-col gap-0.5 px-2">
        {DESTINOS.map((d, i) => {
          const activo = d.id === actual;
          const bloqueado = !puedeEntrar(d.id, sesion);
          return (
            <li key={d.id}>
              {i === 1 && <p className="mb-1.5 mt-5 px-2.5 text-xs font-medium text-mute">Equipo institucional</p>}
              <button
                type="button"
                onClick={() => onIr(d.id)}
                aria-current={activo ? "page" : undefined}
                className={`flex w-full items-start gap-3 border-l-[3px] px-2.5 py-2.5 text-left transition-colors ${
                  activo
                    ? "border-primary bg-primary-pale text-ink"
                    : "border-transparent text-body hover:bg-canvas-soft hover:text-ink"
                }`}
              >
                <Icon
                  name={ICONO_DESTINO[d.id]}
                  filled={activo}
                  size={20}
                  className={activo ? "text-ink-deep" : "text-mute"}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {d.label}
                    {bloqueado && (
                      <span className="inline-flex text-mute-soft" title="Requiere código institucional">
                        <Icon name="lock" size={14} />
                        <span className="sr-only">(requiere código institucional)</span>
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-mute">{d.descripcion}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto px-2 pb-2">
        <Link
          href="/"
          className="flex items-center gap-3 px-2.5 py-2.5 text-sm font-medium text-body transition-colors hover:bg-canvas-soft hover:text-ink"
        >
          <Icon name="arrow_back" size={20} className="text-mute" />
          Página principal
        </Link>
      </div>

      <div className="border-t border-hairline px-4 py-4">
        <p className="flex items-center gap-2 text-xs font-medium text-body">
          <span
            className={`size-2 shrink-0 rounded-full ${sesion.rol || sesion.abierto ? "bg-positive" : "bg-mute-soft"}`}
            aria-hidden
          />
          {etiquetaSesion(sesion)}
        </p>
        {sesion.rol && !sesion.abierto && (
          <Button variant="link" size="xs" onClick={onCerrarSesion} className="mt-2 text-xs">
            Cerrar sesión institucional
          </Button>
        )}
        <p className="mt-3 text-xs leading-relaxed text-mute">
          La consulta ciudadana nunca muestra costos ni la cola de visitas.
        </p>
      </div>
    </div>
  );
}

export function NavLateral(props: {
  actual: Destino;
  sesion: SesionAcceso;
  onIr: (d: Destino) => void;
  onCerrarSesion: () => void;
}) {
  return (
    <nav aria-label="Navegación principal" className="hidden h-dvh w-64 shrink-0 border-r border-hairline bg-canvas lg:block">
      <ListaDestinos {...props} />
    </nav>
  );
}

export function NavDrawer({
  abierto,
  onCerrar,
  ...props
}: {
  abierto: boolean;
  onCerrar: () => void;
  actual: Destino;
  sesion: SesionAcceso;
  onIr: (d: Destino) => void;
  onCerrarSesion: () => void;
}) {
  return (
    <Sheet open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <SheetContent side="left" className="w-[min(20rem,85vw)] gap-0 p-0 lg:hidden">
        <SheetTitle className="sr-only">Navegación principal</SheetTitle>
        <SheetDescription className="sr-only">Elige a qué parte de la aplicación ir.</SheetDescription>
        <nav aria-label="Navegación principal" className="h-full pb-[env(safe-area-inset-bottom)]">
          <ListaDestinos
            {...props}
            onIr={(d) => {
              onCerrar();
              props.onIr(d);
            }}
          />
        </nav>
      </SheetContent>
    </Sheet>
  );
}

/** Botón de menú para los encabezados en móvil. */
export function BotonMenu({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" onClick={onClick} aria-label="Abrir menú" className="-ml-2 text-ink lg:hidden">
      <Icon name="menu" size={22} />
    </Button>
  );
}

/** Diálogo de login institucional único (#112): el código decide monitoreo | campo. */
export function DialogoCodigo({
  onValidado,
  onCancelar,
}: {
  onValidado: (rol: "monitoreo" | "campo") => void;
  onCancelar: () => void;
}) {
  return (
    <Dialog open onOpenChange={(v) => !v && onCancelar()}>
      <DialogContent className="tema-bn max-w-md gap-0 border-hairline p-0 sm:rounded-none">
        <DialogHeader className="space-y-2 border-b border-hairline px-6 py-5 text-left">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Equipo institucional</p>
          <DialogTitle className="font-display text-2xl tracking-[-0.02em] text-ink">Código de acceso</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-body">
            Un código. Según tu rol entras a Monitoreo o a Campo.
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 py-5">
          <FormCodigo onValidado={onValidado} onCancelar={onCancelar} submitLabel="Entrar" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
