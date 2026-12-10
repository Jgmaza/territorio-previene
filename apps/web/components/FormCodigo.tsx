"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  const idError = `${id}-error`;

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
      />
      {error && (
        <p id={idError} role="alert" className="flex items-center gap-1.5 text-xs text-negative-deep">
          <Icon name="error" size={16} />
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <Button type="submit" disabled={!codigo || enviando} className="flex-1">
          {enviando ? "Validando…" : "Validar y entrar"}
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
