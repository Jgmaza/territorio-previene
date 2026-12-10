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

const SUPERFICIE_ESTILO: Record<
  Destino,
  { label: string; color: string; bg: string; border: string }
> = {
  ciudadano: { label: "CIUDADANÍA", color: "#1d4ed8", bg: "#eff6ff", border: "rgba(29, 78, 216, 0.18)" },
  monitoreo: { label: "MONITOREO", color: "#5235a8", bg: "#f3f0ff", border: "rgba(82, 53, 168, 0.18)" },
  campo: { label: "CAMPO", color: "#0e7490", bg: "#ecfeff", border: "rgba(14, 116, 144, 0.2)" },
};

/** Marca Ceiba: isotipo + wordmark en Inter + pill opcional de superficie en Geist Mono. */
export function Marca({
  compacta = false,
  superficie,
}: {
  compacta?: boolean;
  superficie?: Destino;
}) {
  const pill = superficie ? SUPERFICIE_ESTILO[superficie] : null;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Logo className="size-9 shrink-0 mix-blend-multiply" />
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="truncate font-sans text-[17px] font-semibold leading-none tracking-[-0.025em] text-ink">
            Ceiba
          </span>
          {pill && (
            <span
              className="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tracking-[0.06em]"
              style={{ color: pill.color, backgroundColor: pill.bg, borderColor: pill.border }}
            >
              {pill.label}
            </span>
          )}
        </span>
        {!compacta && (
          <span className="mt-1 block truncate font-sans text-[11.5px] font-normal leading-none tracking-[-0.005em] text-mute">
            Barranquilla, Atlántico
          </span>
        )}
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
  const acento = SUPERFICIE_ESTILO[actual].color;
  return (
    <div className="flex h-full flex-col border-t-[3px]" style={{ borderTopColor: acento }}>
      <div className="px-4 pb-5 pt-5">
        <Link href="/" aria-label="Ceiba, página principal" className="block">
          <Marca superficie={actual} />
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

/** Diálogo para entrar a un destino institucional sin sesión. */
export function DialogoCodigo({
  destino,
  onValidado,
  onCancelar,
}: {
  destino: "monitoreo" | "campo";
  onValidado: () => void;
  onCancelar: () => void;
}) {
  const def = DESTINOS.find((d) => d.id === destino)!;
  return (
    <Dialog open onOpenChange={(v) => !v && onCancelar()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <span className="mb-1 flex size-10 items-center justify-center bg-canvas-soft text-ink">
            <Icon name="lock" size={22} />
          </span>
          <DialogTitle>Entrar a {def.label}</DialogTitle>
          <DialogDescription>
            {def.descripcion}. Es solo para personal institucional: escribe el código que te dio tu entidad.
          </DialogDescription>
        </DialogHeader>
        <FormCodigo rol={destino} onValidado={onValidado} onCancelar={onCancelar} />
      </DialogContent>
    </Dialog>
  );
}
