"use client";

import { useEffect, useState } from "react";
import { ROLE_ORDER, ROLES, type AppRole } from "@/lib/roles";

const ROLE_META: Record<AppRole, { tag: string; cta: string }> = {
  monitoreo: { tag: "L1 · Admin / Gestión", cta: "Ingresar como Admin" },
  campo: { tag: "L2 · Funcionario de campo", cta: "Ingresar a Campo" },
  ciudadania: { tag: "L3 · Familias (Anónimo)", cta: "Entrar sin registro" },
};

export function RoleGate({ onSelect }: { onSelect: (role: AppRole) => void }) {
  // Monitoreo y campo piden el código institucional (se valida en el servidor, lib/acceso.ts).
  const [abierto, setAbierto] = useState(false);
  const [pidiendo, setPidiendo] = useState<AppRole | null>(null);
  const [codigo, setCodigo] = useState("");
  const [cedulas, setCedulas] = useState<Partial<Record<AppRole, string>>>({});
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/acceso").then((r) => r.json()).then((s) => setAbierto(!!s.abierto)).catch(() => {});
  }, []);

  function entrar(id: AppRole) {
    if (id === "ciudadania" || abierto) {
      setCedulas({});
      return onSelect(id);
    }
    setPidiendo(id);
    setCodigo("");
    setError("");
  }

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    if (!pidiendo) return;
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/acceso", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol: pidiendo, codigo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo validar el código");
      setCedulas({});
      onSelect(pidiendo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo validar el código");
    } finally {
      setEnviando(false);
    }
  }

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
            Plataforma PWA de gestión preventiva del riesgo por rol · Monitoreo y campo con código institucional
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

                {id !== "ciudadania" && (
                  <div className="mt-5">
                    <label
                      htmlFor={`cedula-${id}`}
                      className="block text-[11px] font-semibold text-[#374151]"
                    >
                      Cédula · <span className="font-normal text-[#6B7280]">opcional (vista previa #68)</span>
                    </label>
                    <input
                      id={`cedula-${id}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={12}
                      placeholder="Solo dígitos (no se guarda)"
                      value={cedulas[id] ?? ""}
                      onChange={(e) => {
                        const soloDigitos = e.target.value.replace(/\D/g, "");
                        setCedulas((prev) => ({ ...prev, [id]: soloDigitos }));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs text-[#111827] placeholder:text-[#9CA3AF]"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => entrar(id)}
                  className="mt-4 w-full rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1F2937]"
                >
                  {meta.cta}
                </button>

                {pidiendo === id && (
                  <form onSubmit={validar} className="mt-3 flex flex-col gap-2">
                    <label className="text-xs font-semibold text-[#374151]" htmlFor={`codigo-${id}`}>
                      Código institucional
                    </label>
                    <input
                      id={`codigo-${id}`} type="password" autoComplete="off" autoFocus value={codigo}
                      onChange={(e) => setCodigo(e.target.value)}
                      className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                    <button
                      type="submit" disabled={!codigo || enviando}
                      className="rounded-lg border border-[#111827] px-3 py-2 text-xs font-semibold text-[#111827] disabled:opacity-40"
                    >
                      {enviando ? "Validando…" : "Validar"}
                    </button>
                    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
                  </form>
                )}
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
