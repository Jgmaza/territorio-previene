"use client";

import Link from "next/link";
import type { RolAcceso } from "@/lib/acceso";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { FormLogin } from "./FormLogin";
import { Button } from "@/components/ui/button";

interface RoleGateProps {
  onSelect: (rol: RolAcceso) => void;
}

/**
 * Acceso institucional: layout de 2 columnas + login usuario/contraseña.
 */
export function RoleGate({ onSelect }: RoleGateProps) {
  return (
    <div className="tema-bn flex min-h-dvh flex-col bg-canvas-soft text-ink">
      <header className="lp-header sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 lg:h-16 lg:px-8">
          <Link href="/" aria-label="Ceiba, ir al inicio" className="flex min-w-0 items-center gap-2.5">
            <Logo className="size-8 shrink-0 mix-blend-multiply" />
            <span className="font-sans text-[17px] font-semibold leading-none tracking-[-0.025em] text-ink">Ceiba</span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <Icon name="arrow_back" size={16} />
              Página principal
            </Link>
          </Button>
        </div>
      </header>

      <main className="relative flex flex-1">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-[55%] bg-gradient-to-r from-canvas-soft via-canvas-soft/90 to-transparent lg:block"
        />

        <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <section className="lp-entrada flex flex-col justify-center px-5 py-12 lg:px-8 lg:py-20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-mute">Equipo institucional</p>
            <h1 className="mt-4 max-w-xl font-display text-[2.75rem] leading-[0.95] tracking-[-0.045em] text-ink sm:text-6xl lg:text-[4.25rem]">
              Entrar al equipo.
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-body sm:text-lg">
              Usuario y contraseña. Según tu cuenta abres Monitoreo (gestión y costos) o Campo (brigada y visitas).
            </p>
            <ul className="mt-8 max-w-md space-y-3 border-y border-hairline py-5 text-sm text-body">
              <li className="flex gap-3">
                <Icon name="map" size={18} className="mt-0.5 shrink-0 text-ink" />
                <span>
                  <strong className="font-semibold text-ink">Monitoreo</strong> — mapa, plan por zona, costos, QVAC
                  prevención
                </span>
              </li>
              <li className="flex gap-3">
                <Icon name="assignment_turned_in" size={18} className="mt-0.5 shrink-0 text-ink" />
                <span>
                  <strong className="font-semibold text-ink">Campo</strong> — cola de visitas, checklist, QVAC actuar
                </span>
              </li>
            </ul>
            <p className="mt-8 text-sm text-body">
              ¿Eres familia o dueño de un inmueble?{" "}
              <Link href="/#consulta" className="font-semibold text-ink underline underline-offset-4">
                Consulta en la página principal
              </Link>
              , sin registro.
            </p>
          </section>

          <section className="flex items-center border-t border-hairline bg-canvas px-5 py-12 lg:border-l lg:border-t-0 lg:px-10 lg:py-20">
            <div className="lp-entrada w-full max-w-md">
              <h2 className="font-display text-2xl tracking-[-0.02em] text-ink sm:text-3xl">Iniciar sesión</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">Usuario y contraseña de tu entidad.</p>
              <div className="mt-8">
                <FormLogin onValidado={onSelect} />
              </div>
              <p className="mt-10 text-xs leading-relaxed text-mute">
                Solo personal de gestión del riesgo y brigadas. Ley 1581 de 2012.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
