"use client";

import { useState } from "react";

/**
 * Pide el código institucional y lo valida en el servidor (POST /api/acceso → cookie httpOnly firmada).
 * Lo usan RoleGate y el diálogo de la navegación principal (#88).
 */
export function FormCodigo({
  rol,
  onValidado,
  onCancelar,
}: {
  rol: "monitoreo" | "campo";
  onValidado: () => void;
  onCancelar?: () => void;
}) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const id = `codigo-${rol}`;

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol, codigo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo validar el código");
      onValidado();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo validar el código");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={validar} className="flex flex-col gap-2">
      <label className="text-xs font-semibold text-[#374151]" htmlFor={id}>
        Código institucional
      </label>
      <input
        id={id}
        type="password"
        autoComplete="off"
        autoFocus
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
      />
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!codigo || enviando}
          className="flex-1 rounded-lg bg-[#111827] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
        >
          {enviando ? "Validando…" : "Validar y entrar"}
        </button>
        {onCancelar && (
          <button
            type="button"
            onClick={onCancelar}
            className="rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs font-semibold text-[#374151]"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
