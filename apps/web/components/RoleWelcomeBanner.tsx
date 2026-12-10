"use client";

import { useEffect, useState } from "react";
import { GUIA_INICIO_ROL } from "@/lib/landingData";
import type { AppRole } from "@/lib/roles";

export function RoleWelcomeBanner({ role }: { role: AppRole }) {
  const storageKey = `tp_welcome_${role}`;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(storageKey) !== "1") {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, [storageKey]);

  if (!visible) return null;

  const guia = GUIA_INICIO_ROL[role];

  function cerrar() {
    setVisible(false);
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] bg-[#faf7f2] px-4 py-2 text-xs text-[#292524]"
    >
      <p className="leading-snug">
        <span className="font-semibold text-[#0f3d3a]">{guia.titulo}:</span>{" "}
        <span className="text-[#57534e]">{guia.pasoInicial}</span>
      </p>
      <button
        type="button"
        onClick={cerrar}
        className="shrink-0 rounded-md border border-[#d6cfc3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1c1917] transition hover:bg-[#f5f1ea]"
      >
        Entendido
      </button>
    </div>
  );
}
