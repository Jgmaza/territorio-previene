"use client";

import type { ActorMode } from "@/lib/types";

const MODES: { id: ActorMode; label: string; hint: string }[] = [
  { id: "prevencion", label: "Prevención", hint: "Qué prevenir" },
  { id: "campo", label: "Campo", hint: "Qué actuar" },
  { id: "familias", label: "Familias", hint: "Canales" },
];

export function ModeSwitcher({
  mode,
  onChange,
}: {
  mode: ActorMode;
  onChange: (m: ActorMode) => void;
}) {
  return (
    <div className="flex gap-1 rounded-lg bg-stone-100 p-1" role="tablist">
      {MODES.map((m) => {
        const active = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(m.id)}
            className={`flex-1 rounded-md px-2 py-2 text-left transition ${
              active
                ? "bg-teal-800 text-white shadow-sm"
                : "text-stone-700 hover:bg-stone-200"
            }`}
          >
            <div className="text-xs font-semibold tracking-wide">{m.label}</div>
            <div className={`text-[10px] ${active ? "text-teal-100" : "text-stone-500"}`}>
              {m.hint}
            </div>
          </button>
        );
      })}
    </div>
  );
}
