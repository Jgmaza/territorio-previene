"use client";

import { ROLE_ORDER, ROLES, type AppRole } from "@/lib/roles";

/** Selector de rol (agencia monitoreo / campo / familias). */
export function ModeSwitcher({
  role,
  onChange,
}: {
  role: AppRole;
  onChange: (r: AppRole) => void;
}) {
  return (
    <div className="flex gap-1 rounded-lg bg-stone-100/15 p-1" role="tablist">
      {ROLE_ORDER.map((id) => {
        const r = ROLES[id];
        const active = role === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`flex-1 rounded-md px-2 py-2 text-left transition ${
              active
                ? "bg-white text-teal-900 shadow-sm"
                : "text-teal-50/90 hover:bg-white/10"
            }`}
          >
            <div className="text-xs font-semibold tracking-wide">{r.label}</div>
            <div
              className={`text-[10px] leading-snug ${
                active ? "text-teal-700" : "text-teal-100/70"
              }`}
            >
              {id === "monitoreo"
                ? "Agencia"
                : id === "campo"
                  ? "Funcionario"
                  : "Ciudadanía"}
            </div>
          </button>
        );
      })}
    </div>
  );
}
