"use client";

import { useState } from "react";
import { ROLE_ORDER, ROLES, type AppRole } from "@/lib/roles";

const ROLE_META: Record<AppRole, { tag: string; cta: string }> = {
  monitoreo: { tag: "L1 · Admin / Gestión", cta: "Ingresar como Admin" },
  campo: { tag: "L2 · Funcionario de campo", cta: "Ingresar a Campo" },
  ciudadania: { tag: "L3 · Familias (Anónimo)", cta: "Entrar sin registro" },
};

export function RoleGate({ onSelect }: { onSelect: (role: AppRole) => void }) {
  // Mock de demo (#53): solo UI. No valida, no hashea, no guarda ni envía la cédula.
  // La autenticación real por cédula (hash HMAC + usuario/sesión) vive en #68.
  const [cedulaDemo, setCedulaDemo] = useState("");

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F9FAFB] px-4 py-12 text-[#111827]">
      <div className="w-full max-w-4xl">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2563EB]">
            Territorio Previene
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111827]">
            Selecciona tu perfil de acceso
          </h1>
          <p className="mt-2 text-sm text-[#6B7280]">
            Plataforma PWA de gestión preventiva del riesgo por rol · Sin login institucional para demo
          </p>
        </div>

        <div className="mx-auto mt-6 max-w-sm">
          <label htmlFor="cedula-demo" className="block text-xs font-semibold text-[#374151]">
            Cédula (demo, opcional)
          </label>
          <input
            id="cedula-demo"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            value={cedulaDemo}
            onChange={(e) => setCedulaDemo(e.target.value.replace(/\D/g, ""))}
            placeholder="Solo números"
            className="mt-1.5 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm outline-none focus:border-[#111827]"
          />
          <p className="mt-1.5 text-[11px] leading-snug text-[#6B7280]">
            Solo demo: no se valida, no se guarda y no se envía. La autenticación real llega con el
            issue #68.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {ROLE_ORDER.map((id) => {
            const r = ROLES[id];
            const meta = ROLE_META[id];
            return (
              <div
                key={id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-xs transition hover:border-[#111827]"
              >
                <div>
                  <span className="inline-block rounded-md bg-[#F3F4F6] px-2.5 py-1 text-[11px] font-semibold text-[#374151]">
                    {meta.tag}
                  </span>
                  <h2 className="mt-3 text-lg font-bold text-[#111827]">{r.label}</h2>
                  <p className="mt-1 text-xs text-[#6B7280]">{r.who}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">{r.mission}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(id)}
                  className="mt-6 w-full rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1F2937]"
                >
                  {meta.cta}
                </button>
              </div>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs text-[#6B7280]">
          Datos personales protegidos bajo Ley 1581 · Inferencia IA local / Fabric vía QVAC
        </p>
      </div>
    </div>
  );
}
