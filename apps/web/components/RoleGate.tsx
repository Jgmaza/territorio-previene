"use client";

import { useEffect, useState } from "react";
import {
  LANDING_ROLE_CARDS,
  LANDING_ROLE_ORDER,
  PASOS_SISTEMA,
  type LandingRoleCard,
} from "@/lib/landingData";
import type { AppRole } from "@/lib/roles";

interface RoleGateProps {
  onSelect: (role: AppRole) => void;
  /** Vuelve a la landing ciudadana (#87). */
  onVolver?: () => void;
  zonasCount?: number;
  prediosCount?: number;
}

const ACCENT_STYLES: Record<
  LandingRoleCard["acento"],
  {
    badge: string;
    iconBg: string;
    borderHover: string;
    button: string;
    bulletDot: string;
  }
> = {
  teal: {
    badge: "bg-[#e6f2f0] text-[#0f3d3a]",
    iconBg: "bg-[#0f3d3a] text-white",
    borderHover: "hover:border-[#0f3d3a]",
    button: "bg-[#0f3d3a] text-white hover:bg-[#0b2f2d]",
    bulletDot: "bg-[#0f3d3a]",
  },
  amber: {
    badge: "bg-[#fef3c7] text-[#92400e]",
    iconBg: "bg-[#b45309] text-white",
    borderHover: "hover:border-[#b45309]",
    button: "bg-[#1c1917] text-white hover:bg-[#292524]",
    bulletDot: "bg-[#b45309]",
  },
  blue: {
    badge: "bg-[#dbeafe] text-[#1e40af]",
    iconBg: "bg-[#1d4ed8] text-white",
    borderHover: "hover:border-[#1d4ed8]",
    button: "bg-[#1c1917] text-white hover:bg-[#292524]",
    bulletDot: "bg-[#1d4ed8]",
  },
};

function RoleIcon({ role }: { role: AppRole }) {
  if (role === "ciudadania") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    );
  }
  if (role === "campo") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
        <rect x="9" y="3" width="6" height="4" rx="1" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 14 2 2 4-4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 6.75 9 4.5l6 2.25 6-2.25v12.75l-6 2.25-6-2.25-6 2.25V6.75Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 4.5v12.75M15 6.75V19.5" />
    </svg>
  );
}

export function RoleGate({ onSelect, onVolver, zonasCount, prediosCount }: RoleGateProps) {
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

  function abrirPerfilDesdeHero(id: AppRole) {
    if (id === "ciudadania" || abierto) {
      return entrar(id);
    }
    entrar(id);
    document.getElementById("perfiles")?.scrollIntoView({ behavior: "smooth" });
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
    <div className="min-h-dvh bg-[#f5f1ea] text-[#1c1917]">
      {/* Navegación superior */}
      <header className="sticky top-0 z-20 border-b border-[#e5dfd5] bg-[#f5f1ea]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f3d3a] text-white shadow-xs">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4.5 6.5v5.2c0 4.6 3.2 8.7 7.5 9.8 4.3-1.1 7.5-5.2 7.5-9.8V6.5L12 3Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.2 12.2 11 14l4-4.2" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-bold leading-tight text-[#1c1917]">Territorio Previene</p>
              <p className="text-[11px] text-[#57534e]">Gestión preventiva · Barranquilla</p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm text-[#57534e] md:flex" aria-label="Secciones de bienvenida">
            <a href="#como-funciona" className="transition hover:text-[#1c1917]">
              Cómo funciona
            </a>
            <a href="#perfiles" className="transition hover:text-[#1c1917]">
              Elegir perfil
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {onVolver && (
              <button
                type="button"
                onClick={onVolver}
                className="rounded-lg border border-[#d6cfc3] bg-white px-3.5 py-2 text-xs font-semibold text-[#1c1917] transition hover:border-[#1c1917]"
              >
                Volver
              </button>
            )}
            <button
              type="button"
              onClick={() => entrar("ciudadania")}
              className="rounded-lg bg-[#0f3d3a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0b2f2d]"
            >
              Entrar como familia
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d6cfc3] bg-white px-3 py-1 text-xs font-semibold text-[#0f3d3a]">
                <span className="h-2 w-2 rounded-full bg-[#0f3d3a]" />
                Plataforma preventiva para Barranquilla
              </span>

              <h1 className="font-serif mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-[#1c1917] sm:text-5xl">
                Anticipamos el riesgo antes de que llegue la emergencia
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#57534e] sm:text-lg">
                Un solo lugar para que las familias consulten si su zona está en alerta, las
                brigadas prioricen sus visitas en campo y el equipo técnico planifique la prevención.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => entrar("ciudadania")}
                  className="rounded-xl bg-[#0f3d3a] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0b2f2d]"
                >
                  Soy familia o vecino · Entrar gratis
                </button>
                <a
                  href="#perfiles"
                  className="rounded-xl border border-[#cfc7ba] bg-white px-5 py-3 text-sm font-semibold text-[#1c1917] transition hover:border-[#1c1917]"
                >
                  Soy parte del equipo técnico ↓
                </a>
              </div>

              <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-[#e5dfd5] pt-6">
                <div>
                  <p className="font-serif text-2xl font-semibold text-[#1c1917]">
                    {zonasCount && zonasCount > 0 ? zonasCount : "14"}
                  </p>
                  <p className="text-xs text-[#57534e]">Zonas monitoreadas</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-semibold text-[#1c1917]">
                    {prediosCount && prediosCount > 0 ? prediosCount : "100+"}
                  </p>
                  <p className="text-xs text-[#57534e]">Predios evaluados</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-semibold text-[#0f3d3a]">Anónimo</p>
                  <p className="text-xs text-[#57534e]">Acceso para familias</p>
                </div>
              </div>
            </div>

            {/* Tarjeta de acceso rápido para orientar en 5 segundos */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0f3d3a]">
                  ¿Primera vez aquí?
                </p>
                <h2 className="font-serif mt-1.5 text-xl font-semibold text-[#1c1917]">
                  Elige según lo que necesitas hacer hoy
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                  No necesitas conocer el sistema. Selecciona tu perfil y la aplicación se adapta a ti.
                </p>

                <div className="mt-5 flex flex-col gap-2.5">
                  {LANDING_ROLE_ORDER.map((id) => {
                    const card = LANDING_ROLE_CARDS[id];
                    const style = ACCENT_STYLES[card.acento];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => abrirPerfilDesdeHero(id)}
                        className={`group flex items-start gap-3.5 rounded-xl border border-[#e7e2d9] bg-[#faf8f5] p-3.5 text-left transition ${style.borderHover} hover:bg-white`}
                      >
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}
                        >
                          <RoleIcon role={id} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#1c1917]">{card.titulo}</span>
                            <span className="text-xs font-semibold text-[#57534e] transition group-hover:translate-x-0.5 group-hover:text-[#1c1917]">
                              Entrar →
                            </span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-[#57534e]">
                            {card.quienEs}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Cómo funciona */}
        <section id="como-funciona" className="border-y border-[#e5dfd5] bg-white py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0f3d3a]">
                Cómo funciona
              </p>
              <h2 className="font-serif mt-2 text-2xl font-semibold text-[#1c1917] sm:text-3xl">
                Tres pasos simples para prevenir en lugar de reaccionar tarde
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {PASOS_SISTEMA.map((paso) => (
                <div
                  key={paso.numero}
                  className="rounded-2xl border border-[#ece6dc] bg-[#faf8f5] p-6"
                >
                  <span className="font-serif text-2xl font-semibold text-[#0f3d3a]">
                    {paso.numero}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#1c1917]">{paso.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#57534e]">{paso.descripcion}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Selector detallado de perfiles */}
        <section id="perfiles" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0f3d3a]">
              Perfiles de acceso
            </p>
            <h2 className="font-serif mt-2 text-2xl font-semibold text-[#1c1917] sm:text-3xl">
              Elige tu perfil para comenzar
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
              Las familias entran libremente sin registro. Las vistas de brigadas y monitoreo
              usan acceso institucional{abierto ? " (abierto en modo de prueba local)" : ""}.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {LANDING_ROLE_ORDER.map((id) => {
              const card = LANDING_ROLE_CARDS[id];
              const style = ACCENT_STYLES[card.acento];
              const mostrandoFormulario = pidiendo === id;

              return (
                <article
                  key={id}
                  className={`flex flex-col justify-between rounded-2xl border border-[#e5dfd5] bg-white p-6 shadow-xs transition ${style.borderHover}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.badge}`}
                      >
                        {card.badge}
                      </span>
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${style.iconBg}`}
                      >
                        <RoleIcon role={id} />
                      </span>
                    </div>

                    <h3 className="font-serif mt-4 text-xl font-semibold text-[#1c1917]">
                      {card.titulo}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#57534e]">
                      {card.cuandoElegir}
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-[#f0ebe2] pt-4 text-xs text-[#44403c]">
                      {card.incluye.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.bulletDot}`}
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => entrar(id)}
                      className={`w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition ${style.button}`}
                    >
                      {card.cta}
                    </button>

                    {mostrandoFormulario && (
                      <form
                        onSubmit={validar}
                        className="mt-4 flex flex-col gap-2.5 rounded-xl border border-[#e5dfd5] bg-[#faf8f5] p-3.5"
                      >
                        <div>
                          <label
                            className="block text-xs font-semibold text-[#292524]"
                            htmlFor={`codigo-${id}`}
                          >
                            Código institucional
                          </label>
                          <input
                            id={`codigo-${id}`}
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={codigo}
                            onChange={(e) => setCodigo(e.target.value)}
                            placeholder="Ingresa el código del equipo"
                            className="mt-1 w-full rounded-lg border border-[#d6cfc3] bg-white px-3 py-2 text-sm text-[#1c1917]"
                          />
                        </div>

                        <div>
                          <label
                            className="block text-[11px] font-semibold text-[#44403c]"
                            htmlFor={`cedula-${id}`}
                          >
                            Cédula ·{" "}
                            <span className="font-normal text-[#78716c]">
                              opcional (vista previa)
                            </span>
                          </label>
                          <input
                            id={`cedula-${id}`}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={12}
                            value={cedula}
                            onChange={(e) => setCedula(e.target.value.replace(/\D/g, ""))}
                            placeholder="Solo dígitos (no se guarda)"
                            className="mt-1 w-full rounded-lg border border-[#d6cfc3] bg-white px-3 py-1.5 text-xs text-[#1c1917]"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={!codigo || enviando}
                            className="flex-1 rounded-lg bg-[#1c1917] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#292524] disabled:opacity-40"
                          >
                            {enviando ? "Validando…" : "Validar e ingresar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPidiendo(null);
                              setCodigo("");
                              setCedula("");
                              setError("");
                            }}
                            className="rounded-lg border border-[#d6cfc3] bg-white px-3 py-2 text-xs font-medium text-[#57534e] hover:text-[#1c1917]"
                          >
                            Cancelar
                          </button>
                        </div>

                        {error && (
                          <p role="alert" className="text-xs font-medium text-red-700">
                            {error}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {/* Pie de página de confianza */}
      <footer className="border-t border-[#e5dfd5] bg-white/80 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-[#57534e] sm:flex-row sm:px-6 sm:text-left">
          <p>
            <strong className="font-semibold text-[#1c1917]">Privacidad primero:</strong> las
            familias consultan de forma anónima y nunca publicamos direcciones personales (Ley 1581).
          </p>
          <p className="text-[11px] text-[#78716c]">
            Territorio Previene · Asistencia apoyada en IA local (QVAC)
          </p>
        </div>
      </footer>
    </div>
  );
}
