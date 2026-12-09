"use client";

import { ROLE_ORDER, ROLES, type AppRole } from "@/lib/roles";

export function RoleGate({ onSelect }: { onSelect: (role: AppRole) => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#0f3d3a] px-4 py-10 text-stone-50">
      <div className="w-full max-w-lg">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-200/90">
          Territorio Previene
        </p>
        <h1 className="mt-2 font-serif text-3xl leading-tight">
          ¿Quién usa la plataforma?
        </h1>
        <p className="mt-2 text-sm text-teal-100/85">
          Demo de roles (sin login institucional). Elige el perfil para ver el mapa
          y las acciones que le corresponden.
        </p>

        <div className="mt-8 flex flex-col gap-3">
          {ROLE_ORDER.map((id) => {
            const r = ROLES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                className="rounded-xl border border-teal-700/60 bg-teal-950/40 px-4 py-4 text-left transition hover:border-teal-400 hover:bg-teal-900/50"
              >
                <div className="text-sm font-semibold text-white">{r.label}</div>
                <div className="mt-0.5 text-xs text-teal-200/90">{r.who}</div>
                <div className="mt-2 text-sm text-stone-200">{r.mission}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
