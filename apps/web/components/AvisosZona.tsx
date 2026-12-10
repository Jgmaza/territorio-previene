"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { activarPush, desactivarPush, estadoPush, type EstadoPush } from "@/lib/pushCliente";

/**
 * Opt-in de avisos push de lluvia para una zona (#68). Solo zonas con umbral de lluvia (inundación y
 * deslizamiento): las de incendio no generan alertas de lluvia. Si el servidor no tiene push, no se muestra.
 */
export function AvisosZona({ idZona, tipoAmenaza }: { idZona: string; tipoAmenaza: string }) {
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    estadoPush().then((e) => vivo && setEstado(e)).catch(() => vivo && setEstado({ tipo: "no_soportado" }));
    return () => {
      vivo = false;
    };
  }, []);

  if (tipoAmenaza === "incendio_forestal" || !estado) return null;
  if (estado.tipo === "no_disponible" || estado.tipo === "no_soportado") return null;

  async function activar() {
    setOcupado(true);
    setError("");
    try {
      const r = await activarPush(idZona);
      if (r.ok) setEstado({ tipo: "activo", idZona });
      else setError(r.error);
      if (!r.ok && Notification.permission === "denied") setEstado({ tipo: "bloqueado" });
    } catch {
      setError("No se pudo activar los avisos en este navegador.");
    } finally {
      setOcupado(false);
    }
  }

  async function desactivar() {
    setOcupado(true);
    setError("");
    try {
      await desactivarPush();
      setEstado({ tipo: "inactivo" });
    } catch {
      setError("No se pudo desactivar; inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="border border-hairline px-3 py-3">
      {estado.tipo === "instalar_ios" && (
        <p className="flex gap-2 text-xs leading-relaxed text-body">
          <Icon name="ios_share" size={18} className="shrink-0 text-mute" />
          Para recibir avisos de lluvia en iPhone, agrega Previene a tu pantalla de inicio (Compartir → Agregar a
          inicio) y ábrela desde ahí.
        </p>
      )}

      {estado.tipo === "bloqueado" && (
        <p className="flex gap-2 text-xs leading-relaxed text-body">
          <Icon name="notifications_off" size={18} className="shrink-0 text-mute" />
          Las notificaciones de este sitio están bloqueadas. Actívalas en los ajustes del navegador para recibir avisos de
          lluvia.
        </p>
      )}

      {estado.tipo === "activo" && estado.idZona === idZona && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="notifications_active" filled size={18} className="text-ink-deep" />
            Avisos de lluvia activos para esta zona
          </p>
          <Button variant="link" size="sm" onClick={desactivar} disabled={ocupado}>
            Desactivar
          </Button>
        </div>
      )}

      {(estado.tipo === "inactivo" || (estado.tipo === "activo" && estado.idZona !== idZona)) && (
        <div className="space-y-2">
          {estado.tipo === "activo" && (
            <p className="text-xs text-mute">Ya recibes avisos de otra zona. Puedes cambiarlos a esta.</p>
          )}
          <Button variant="outline" size="sm" onClick={activar} disabled={ocupado}>
            <Icon name="notifications" size={16} />
            {estado.tipo === "activo" ? "Cambiar mis avisos a esta zona" : "Avisarme si llueve fuerte en esta zona"}
          </Button>
          <p className="text-xs leading-relaxed text-mute">
            Solo guardamos el identificador de este navegador y la zona: sin cédula, nombre ni ubicación. Puedes
            desactivarlo cuando quieras. La lluvia del IDEAM llega con cerca de un día de retraso: es un aviso preventivo,
            no una alarma de emergencia.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-negative-deep">
          <Icon name="error" size={16} />
          {error}
        </p>
      )}
    </div>
  );
}
