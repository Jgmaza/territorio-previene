"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RolAcceso } from "@/lib/acceso";

/** Login institucional sencillo: usuario + contraseña (BD). */
export function FormLogin({
  onValidado,
  onCancelar,
  submitLabel = "Entrar",
}: {
  onValidado: (rol: RolAcceso) => void;
  onCancelar?: () => void;
  submitLabel?: string;
}) {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function validar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo iniciar sesión");
      const rol = data.rol === "campo" || data.rol === "monitoreo" ? data.rol : null;
      if (!rol) throw new Error("El servidor no devolvió un rol válido");
      onValidado(rol);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={validar} className="flex flex-col gap-4">
      <div className="space-y-2">
        <Label htmlFor="login-usuario">Usuario</Label>
        <Input
          id="login-usuario"
          type="text"
          autoComplete="username"
          autoFocus
          value={usuario}
          onChange={(e) => setUsuario(e.target.value)}
          aria-invalid={error ? true : undefined}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="login-password">Contraseña</Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
        />
      </div>
      {error && (
        <p id="login-error" role="alert" className="flex items-center gap-1.5 text-sm text-negative-deep">
          <Icon name="error" size={18} />
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={!usuario || !password || enviando} className="flex-1">
          {enviando ? "Entrando…" : submitLabel}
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
