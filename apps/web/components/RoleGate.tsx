"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { RolAcceso } from "@/lib/acceso";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { FormCodigo } from "./FormCodigo";
import { Button } from "@/components/ui/button";

interface RoleGateProps {
  onSelect: (rol: RolAcceso) => void;
}

/**
 * Acceso institucional unificado (#112).
 * Misma piel que la landing: canvas, hairlines, Manrope display, CTA negro.
 */
export function RoleGate({ onSelect }: RoleGateProps) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    fetch("/api/acceso")
      .then((r) => r.json())
      .then((s) => setAbierto(!!s.abierto))
      .catch(() => {});
  }, []);

  return (
    <div className="tema-bn flex min-h-dvh flex-col bg-canvas-soft text-ink">
      <header className="lp-header sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 lg:h-16 lg:px-8">
          <Link href="/" aria-label="Territorio Previene, ir al inicio" className="flex min-w-0 items-center gap-2.5">
            <Logo className="size-8 shrink-0" />
            <span className="font-display text-lg tracking-tight text-ink">Territorio Previene</span>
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
              Un código. Según tu rol abres Monitoreo (gestión y costos) o Campo (brigada y visitas).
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
              <h2 className="font-display text-2xl tracking-[-0.02em] text-ink sm:text-3xl">Código de acceso</h2>
              <p className="mt-2 text-sm leading-relaxed text-body">
                El que te dio tu entidad.
                {abierto ? " En esta prueba local el acceso está abierto." : ""}
              </p>

              {abierto ? (
                <div className="mt-8 flex flex-col gap-3">
                  <Button type="button" size="lg" onClick={() => onSelect("monitoreo")} className="w-full justify-between">
                    Entrar a Monitoreo
                    <Icon name="arrow_forward" size={18} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => onSelect("campo")}
                    className="w-full justify-between"
                  >
                    Entrar a Campo
                    <Icon name="arrow_forward" size={18} />
                  </Button>
                  <p className="text-xs text-mute">Visible solo sin códigos en el entorno (desarrollo).</p>
                </div>
              ) : (
                <div className="mt-8">
                  <FormCodigo onValidado={onSelect} submitLabel="Entrar" size="lg" />
                </div>
              )}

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
