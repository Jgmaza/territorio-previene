"use client";

import { useEffect, useState } from "react";
import { GUIA_INICIO_ROL } from "@/lib/landingData";
import type { AppRole } from "@/lib/roles";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";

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
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hairline bg-primary-pale/50 px-4 py-2.5 text-[13px] text-ink lg:px-5"
    >
      <p className="flex min-w-0 items-start gap-2 leading-snug">
        <Icon name="tips_and_updates" size={18} className="mt-px text-ink-deep" />
        <span>
          <span className="font-semibold text-ink">{guia.titulo}:</span> <span className="text-body">{guia.pasoInicial}</span>
        </span>
      </p>
      <Button variant="outline" size="xs" onClick={cerrar} className="shrink-0 bg-canvas">
        Entendido
      </Button>
    </div>
  );
}
