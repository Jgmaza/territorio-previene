"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RolAcceso } from "@/lib/acceso";

/**
 * Un solo formulario institucional (#112): el código decide el rol (monitoreo | campo).
 * Cookie httpOnly vía POST /api/acceso.
 */
export function FormCodigo({
  onValidado,
  onCancelar,
  submitLabel = "Validar y entrar",
}: {
  onValidado: (rol: RolAcceso) => void;
  onCancelar?: () => void;
  submitLabel?: string;
}) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const id = "codigo-institucional";
  const idError = `${id}-error`;

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo validar el código");
      const rol = data.rol === "campo" || data.rol === "monitoreo" ? data.rol : null;
      if (!rol) throw new Error("El servidor no devolvió un rol válido");
      onValidado(rol);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo validar el código");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={validar} className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-xs font-semibold text-body">
        Código institucional
      </Label>
      <Input
        id={id}
        type="password"
        autoComplete="off"
        autoFocus
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        placeholder="El código de tu entidad"
      />
      {error && (
        <p id={idError} role="alert" className="flex items-center gap-1.5 text-xs text-negative-deep">
          <Icon name="error" size={16} />
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button type="submit" disabled={!codigo || enviando} className="flex-1">
          {enviando ? "Validando…" : submitLabel}
        </Button>
        {onCancelar && (
          <Button type="button" variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
