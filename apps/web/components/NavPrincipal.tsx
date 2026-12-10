"use client";

import { useEffect, useRef } from "react";
import { FormCodigo } from "./FormCodigo";
import {
  DESTINOS,
  etiquetaSesion,
  puedeEntrar,
  type Destino,
  type SesionAcceso,
} from "@/lib/navegacion";

function IconoDestino({ id }: { id: Destino }) {
  const p = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (id === "ciudadano")
    return (
      <svg {...p}>
        <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z" />
      </svg>
    );
  if (id === "monitoreo")
    return (
      <svg {...p}>
        <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
        <path d="M9 4v14M15 6v14" />
      </svg>
    );
  return (
    <svg {...p}>
      <path d="M9 5h6M9 3h6v4H9z" />
      <path d="M7 5H5v16h14V5h-2" />
      <path d="M9 13l2 2 4-4" />
    </svg>
  );
}

function Candado() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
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
      <div className="px-4 pb-4 pt-5">
        <p className="text-base font-semibold text-[#111827]">Territorio Previene</p>
        <p className="text-xs text-[#6B7280]">Prevención del riesgo · Barranquilla</p>
      </div>

      <ul className="flex flex-col gap-1 px-2">
        {DESTINOS.map((d, i) => {
          const activo = d.id === actual;
          const bloqueado = !puedeEntrar(d.id, sesion);
          return (
            <li key={d.id}>
              {i === 1 && (
                <p className="mb-1 mt-4 px-2 text-xs font-medium text-[#6B7280]">Equipo institucional</p>
              )}
              <button
                type="button"
                onClick={() => onIr(d.id)}
                aria-current={activo ? "page" : undefined}
                className={`nav-destino flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left ${
                  activo ? "bg-white text-[#111827] shadow-[inset_3px_0_0_#0F3D3A]" : "text-[#374151] hover:bg-white/70"
                }`}
              >
                <span className={`mt-0.5 ${activo ? "text-[#0F3D3A]" : "text-[#6B7280]"}`}>
                  <IconoDestino id={d.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {d.label}
                    {bloqueado && (
                      <span className="text-[#9CA3AF]" title="Requiere código institucional">
                        <Candado />
                        <span className="sr-only">(requiere código institucional)</span>
                      </span>
                    )}
                  </span>
                  <span className="block text-xs text-[#6B7280]">{d.descripcion}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto border-t border-[#E5E7EB] px-4 py-4">
        <p className="text-xs text-[#6B7280]">{etiquetaSesion(sesion)}</p>
        {sesion.rol && !sesion.abierto && (
          <button
            type="button"
            onClick={onCerrarSesion}
            className="nav-destino mt-2 rounded-md text-xs font-semibold text-[#374151] underline underline-offset-4 hover:text-[#111827]"
          >
            Cerrar sesión institucional
          </button>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-[#9CA3AF]">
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
    <nav
      aria-label="Navegación principal"
      className="hidden h-dvh w-60 shrink-0 border-r border-[#E5E7EB] bg-[#F7F8F8] lg:block"
    >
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
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abierto, onCerrar]);

  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Navegación principal">
      <button type="button" aria-label="Cerrar menú" onClick={onCerrar} className="absolute inset-0 bg-[#111827]/40" />
      <div ref={panel} className="nav-drawer absolute inset-y-0 left-0 w-[min(20rem,85vw)] bg-[#F7F8F8] shadow-xl">
        <ListaDestinos
          {...props}
          onIr={(d) => {
            onCerrar();
            props.onIr(d);
          }}
        />
      </div>
    </div>
  );
}

/** Botón de menú para los encabezados en móvil. */
export function BotonMenu({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir menú"
      className="nav-destino -ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#111827] hover:bg-[#F3F4F6] lg:hidden"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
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
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancelar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancelar]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="dialogo-codigo-titulo">
      <button type="button" aria-label="Cancelar" onClick={onCancelar} className="absolute inset-0 bg-[#111827]/40" />
      <div className="relative w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
        <h2 id="dialogo-codigo-titulo" className="text-base font-bold text-[#111827]">
          Entrar a {def.label}
        </h2>
        <p className="mb-4 mt-1 text-xs leading-relaxed text-[#6B7280]">
          {def.descripcion}. Es solo para personal institucional: escribe el código que te dio tu entidad.
        </p>
        <FormCodigo rol={destino} onValidado={onValidado} onCancelar={onCancelar} />
      </div>
    </div>
  );
}
