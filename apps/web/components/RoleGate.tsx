"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LANDING_ROLE_CARDS, LANDING_ROLE_ORDER } from "@/lib/landingData";
import type { AppRole } from "@/lib/roles";
import { Icon } from "./Icon";
import { Marca } from "./NavPrincipal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RoleGateProps {
  onSelect: (role: AppRole) => void;
}

const ICONO_ROL: Record<AppRole, string> = {
  ciudadania: "home",
  campo: "assignment_turned_in",
  monitoreo: "map",
};

/** Entrada de la app (/app): elegir perfil. La landing pública ("/") es la que explica la propuesta. */
export function RoleGate({ onSelect }: RoleGateProps) {
  // Monitoreo y campo piden el código institucional (se valida en el servidor, lib/acceso.ts).
  const [abierto, setAbierto] = useState(false);
  const [pidiendo, setPidiendo] = useState<AppRole | null>(null);
  const [codigo, setCodigo] = useState("");
  const [cedula, setCedula] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/acceso")
      .then((r) => r.json())
      .then((s) => setAbierto(!!s.abierto))
      .catch(() => {});
  }, []);

  function entrar(id: AppRole) {
    if (id === "ciudadania" || abierto) {
      setCedula("");
      return onSelect(id);
    }
    setPidiendo(id);
    setCodigo("");
    setCedula("");
    setError("");
  }

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    if (!pidiendo) return;
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol: pidiendo, codigo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo validar el código");
      setCedula("");
      onSelect(pidiendo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo validar el código");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas-soft text-ink">
      <header className="border-t-[3px] border-t-[#1d4ed8] border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-16">
          <Link href="/" aria-label="Ceiba, página principal" className="min-w-0">
            <Marca compacta superficie="ciudadano" />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <Icon name="arrow_back" size={16} />
              Página principal
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <section id="perfiles" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl leading-[1.05] tracking-[-0.03em] text-ink sm:text-5xl">
              ¿Cómo vas a usar Ceiba?
            </h1>
            <p className="mt-4 text-base leading-relaxed text-body">
              Las familias entran sin registro. Campo y Monitoreo piden el código institucional de tu entidad
              {abierto ? " (en esta prueba local el acceso está abierto)" : ""}.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {LANDING_ROLE_ORDER.map((id) => {
              const card = LANDING_ROLE_CARDS[id];
              const mostrandoFormulario = pidiendo === id;
              const institucional = id !== "ciudadania";

              return (
                <article key={id} className="flex flex-col justify-between border border-hairline bg-canvas p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={institucional ? "secondary" : "default"}>{card.badge}</Badge>
                      <span className="flex size-10 items-center justify-center bg-canvas-soft text-ink">
                        <Icon name={ICONO_ROL[id]} size={20} />
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-xl text-ink">{card.titulo}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-body">{card.cuandoElegir}</p>

                    <ul className="mt-5 space-y-2 border-t border-hairline pt-4 text-sm text-body">
                      {card.incluye.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Icon name="check" size={16} className="mt-0.5 text-ink" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    <Button
                      onClick={() => entrar(id)}
                      variant={institucional ? "outline" : "default"}
                      className="w-full"
                    >
                      {institucional && !abierto && <Icon name="lock" size={16} />}
                      {card.cta}
                    </Button>

                    {mostrandoFormulario && (
                      <form onSubmit={validar} className="mt-4 flex flex-col gap-3 border border-hairline bg-canvas-soft p-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-ink" htmlFor={`codigo-${id}`}>
                            Código institucional
                          </Label>
                          <Input
                            id={`codigo-${id}`}
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={codigo}
                            onChange={(e) => setCodigo(e.target.value)}
                            placeholder="Ingresa el código del equipo"
                            aria-invalid={error ? true : undefined}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-body" htmlFor={`cedula-${id}`}>
                            Cédula <span className="font-normal text-mute">(opcional, vista previa)</span>
                          </Label>
                          <Input
                            id={`cedula-${id}`}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={12}
                            value={cedula}
                            onChange={(e) => setCedula(e.target.value.replace(/\D/g, ""))}
                            placeholder="Solo dígitos (no se guarda)"
                          />
                        </div>

                        {error && (
                          <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-negative-deep">
                            <Icon name="error" size={16} />
                            {error}
                          </p>
                        )}

                        <div className="flex items-center gap-2">
                          <Button type="submit" size="sm" disabled={!codigo || enviando} className="flex-1">
                            {enviando ? "Validando…" : "Validar e ingresar"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setPidiendo(null);
                              setCodigo("");
                              setCedula("");
                              setError("");
                            }}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-8 text-sm text-body">
            ¿Primera vez aquí?{" "}
            <Link href="/#como-funciona" className="font-semibold text-ink underline underline-offset-4">
              Mira cómo funciona en la página principal
            </Link>
            .
          </p>
        </section>
      </main>

      <footer className="border-t border-hairline bg-canvas py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs text-body sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong className="font-semibold text-ink">Privacidad primero:</strong> las familias consultan de forma
            anónima y nunca publicamos direcciones personales (Ley 1581).
          </p>
          <p className="text-mute">Asistencia apoyada en IA local (QVAC)</p>
        </div>
      </footer>
    </div>
  );
}
