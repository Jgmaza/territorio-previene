"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { RolAcceso } from "@/lib/acceso";
import { Icon } from "./Icon";
import { Marca } from "./NavPrincipal";
import { FormCodigo } from "./FormCodigo";
import { Button } from "@/components/ui/button";

interface RoleGateProps {
  /** Tras validar, el servidor ya eligió monitoreo | campo según el código. */
  onSelect: (rol: RolAcceso) => void;
}

/**
 * Acceso institucional unificado (#112): un solo login.
 * La ciudadanía no entra aquí — vive en la landing (`/` / `#consulta`).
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
    <div className="flex min-h-dvh flex-col bg-canvas-soft text-ink">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-4 px-4 sm:px-6 lg:h-16">
          <Link href="/" aria-label="Territorio Previene, página principal" className="min-w-0">
            <Marca compacta />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <Icon name="arrow_back" size={16} />
              Página principal
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-12 sm:px-6 lg:py-20">
        <section className="w-full max-w-md border border-hairline bg-canvas p-6 sm:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mute">Equipo institucional</p>
          <h1 className="mt-2 font-display text-3xl leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
            Un solo acceso
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-body">
            Escribe el código que te dio tu entidad. Según tu rol entrarás a{" "}
            <strong className="font-semibold text-ink">Monitoreo</strong> (gestión) o a{" "}
            <strong className="font-semibold text-ink">Campo</strong> (brigada)
            {abierto ? ". En esta prueba local el acceso está abierto: puedes entrar sin código." : "."}
          </p>

          {abierto ? (
            <div className="mt-6 flex flex-col gap-2">
              <Button type="button" onClick={() => onSelect("monitoreo")} className="w-full">
                Entrar como Monitoreo
              </Button>
              <Button type="button" variant="outline" onClick={() => onSelect("campo")} className="w-full">
                Entrar como Campo
              </Button>
              <p className="mt-1 text-xs text-mute">Solo visible porque no hay códigos configurados (modo desarrollo).</p>
            </div>
          ) : (
            <div className="mt-6">
              <FormCodigo onValidado={onSelect} submitLabel="Entrar" />
            </div>
          )}

          <p className="mt-8 border-t border-hairline pt-5 text-sm text-body">
            ¿Eres familia o dueño de un inmueble?{" "}
            <Link href="/#consulta" className="font-semibold text-ink underline underline-offset-4">
              Consulta en la página principal
            </Link>
            {" "}
            — sin registro ni login.
          </p>
        </section>
      </main>

      <footer className="border-t border-hairline bg-canvas py-5">
        <p className="mx-auto max-w-lg px-4 text-xs text-mute sm:px-6">
          Este acceso es solo para personal de gestión del riesgo y brigadas. Ley 1581.
        </p>
      </footer>
    </div>
  );
}
