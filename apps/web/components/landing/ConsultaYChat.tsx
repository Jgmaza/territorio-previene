"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FamiliasPanel } from "../FamiliasPanel";
import { Icon } from "../Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { construirUrlChatCiudadano, normalizarCedula, type VinculoCiudadano } from "@/lib/ciudadano";
import { mayuscula, nombreAmenaza } from "@/lib/format";
import type { CentroBarrio } from "@/lib/landingStats";
import { EVENTO_ELEGIR_ZONA } from "@/lib/mapa3d/datos";
import type { PlanZona } from "@/lib/types";
import { SelectorMapaBarrio } from "./SelectorMapaBarrio";

function lugarDeZona(id: string, barrios: { barrio: string; id_zona: string }[]): string {
  const nombres = barrios.filter((b) => b.id_zona === id).map((b) => b.barrio);
  return nombres.length ? `Zona de ${nombres.join(", ")}` : "Tu zona";
}

/**
 * Consulta ciudadana (#87 / #101).
 * Ley 1581: la cédula se valida por hash sin mostrarse ni guardarse en claro; el resultado solo muestra agregados de la zona.
 * El chatbot QVAC no aparece en la landing: solo se abre en su página dedicada (/qvac) tras consultar una zona.
 * Si el barrio no está en la lista, el mapa de la columna derecha elige el barrio más cercano al punto que se toque.
 */
export function ConsultaYChat({
  planes,
  barrios,
  centros,
}: {
  planes: PlanZona[];
  barrios: { barrio: string; id_zona: string }[];
  centros: CentroBarrio[];
}) {
  const planPorZona = useMemo(() => new Map(planes.map((p) => [p.id_zona, p])), [planes]);
  const [cedula, setCedula] = useState("");
  const [barrio, setBarrio] = useState("");
  const [error, setError] = useState("");
  const [validando, setValidando] = useState(false);
  const [resultado, setResultado] = useState<{
    lugar: string;
    plan: PlanZona;
    vinculo: VinculoCiudadano;
  } | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);
  /** El mapa 3D del hero baja hasta el resultado; el mapa de la consulta solo lo encuadra si quedó fuera de vista. */
  const desplazar = useRef<"hero" | "mapa" | null>(null);

  useEffect(() => {
    const el = resultadoRef.current;
    if (!resultado || !el) return;
    const origen = desplazar.current;
    desplazar.current = null;
    if (origen) {
      const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: origen === "hero" ? "start" : "nearest" });
      el.focus({ preventScroll: true });
    } else {
      el.focus();
    }
  }, [resultado]);

  useEffect(() => {
    const alElegir = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const plan = planPorZona.get(id);
      if (!plan) return;
      setError("");
      desplazar.current = "hero";
      setResultado({ lugar: lugarDeZona(id, barrios), plan, vinculo: "mapa" });
    };
    window.addEventListener(EVENTO_ELEGIR_ZONA, alElegir);
    return () => window.removeEventListener(EVENTO_ELEGIR_ZONA, alElegir);
  }, [planPorZona, barrios]);

  // Enlace de un aviso push (/?zona=ZI-05#consulta): abre directo el resultado de esa zona.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("zona");
    const plan = id ? planPorZona.get(id) : undefined;
    if (!plan) return;
    setResultado({ lugar: lugarDeZona(plan.id_zona, barrios), plan, vinculo: "mapa" });
  }, [planPorZona, barrios]);

  function volverAlMapa() {
    setResultado(null);
    resultadoRef.current?.focus({ preventScroll: true });
  }

  function consultar(e: React.FormEvent) {
    e.preventDefault();
    void validar(barrio);
  }

  /** Desde el mapa: el barrio más cercano al punto tocado se consulta igual que si se eligiera en la lista. */
  function consultarDesdeMapa(b: string) {
    setBarrio(b);
    void validar(b, "mapa");
  }

  async function validar(barrioElegido: string, origen: "mapa" | null = null) {
    const rawCedula = cedula.trim();

    if (rawCedula && !normalizarCedula(rawCedula)) {
      setError("La cédula debe tener entre 6 y 10 números, sin letras.");
      return;
    }

    if (!rawCedula && !barrioElegido) {
      setError("Elige tu barrio de la lista o ingresa la cédula del propietario.");
      return;
    }

    setError("");
    setValidando(true);

    try {
      const res = await fetch("/api/ciudadano/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula: rawCedula || undefined,
          barrio: barrioElegido || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Elige tu barrio de la lista.");
        return;
      }

      const plan = planPorZona.get(String(data.id_zona));
      if (!plan) {
        setError("Elige tu barrio de la lista.");
        return;
      }

      setCedula("");
      desplazar.current = origen;
      setResultado({
        lugar: String(data.lugar || `Zona ${plan.id_zona}`),
        plan,
        vinculo: (data.vinculo as VinculoCiudadano) || "barrio",
      });
    } catch {
      const b = barrios.find((x) => x.barrio === barrioElegido);
      const plan = b && planPorZona.get(b.id_zona);
      if (plan && b) {
        setCedula("");
        desplazar.current = origen;
        setResultado({ lugar: `Barrio ${b.barrio}`, plan, vinculo: "barrio" });
      } else {
        setError("No pudimos validar la consulta. Intenta de nuevo.");
      }
    } finally {
      setValidando(false);
    }
  }

  return (
    <section
      id="consulta"
      className="scroll-mt-16 border-t border-hairline py-20 lg:py-28"
      aria-labelledby="consulta-titulo"
    >
      <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
        <div className="lp-aparece lg:self-center">
          <h2
            id="consulta-titulo"
            className="font-display text-4xl leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl"
          >
            Consulta tu barrio
          </h2>
          <form onSubmit={consultar} className="mt-8 max-w-md space-y-5" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="barrio" className="text-sm font-medium text-ink">
                Barrio
              </Label>
              <Select
                value={barrio}
                onValueChange={(v) => {
                  setBarrio(v);
                  if (error) setError("");
                }}
              >
                <SelectTrigger id="barrio" aria-invalid={error.startsWith("Elige") ? true : undefined}>
                  <SelectValue placeholder="Elige tu barrio" />
                </SelectTrigger>
                <SelectContent>
                  {barrios.map((b) => {
                    const tipo = planPorZona.get(b.id_zona)?.tipo_amenaza;
                    return (
                      <SelectItem key={b.barrio} value={b.barrio} detalle={tipo ? mayuscula(nombreAmenaza(tipo)) : undefined}>
                        {b.barrio}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cedula" className="text-sm font-medium text-ink">
                Cédula del propietario <span className="font-normal text-mute">(opcional)</span>
              </Label>
              <Input
                id="cedula"
                name="cedula"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={cedula}
                onChange={(e) => {
                  setCedula(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Ej. 1043000000"
                aria-describedby="cedula-ayuda"
                aria-invalid={error.startsWith("La cédula") ? true : undefined}
                className="h-12 text-[15px]"
              />
              <p id="cedula-ayuda" className="flex gap-1.5 text-xs leading-relaxed text-mute">
                <Icon name="lock" size={14} className="mt-px" />
                Tu cédula no se muestra ni se guarda en claro.
              </p>
            </div>

            {error && (
              <p role="alert" className="flex items-center gap-1.5 text-sm text-negative-deep">
                <Icon name="error" size={18} />
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={validando}>
              {validando ? "Consultando…" : "Ver el riesgo de mi barrio"}
            </Button>
          </form>
        </div>

        <div ref={resultadoRef} tabIndex={-1} className="scroll-mt-20 outline-none" aria-live="polite">
          {validando ? (
            <div
              role="status"
              aria-label="Consultando el riesgo de tu zona"
              className="border border-hairline bg-canvas p-5 sm:p-7"
            >
              <p className="text-sm font-medium text-ink">Consultando tu zona…</p>
              <div className="mt-4 space-y-2.5">
                <div className="shimmer h-3 w-3/4" />
                <div className="shimmer h-3 w-full" />
                <div className="shimmer h-3 w-2/3" />
              </div>
            </div>
          ) : resultado ? (
            <div className="lp-resultado border border-hairline bg-canvas p-5 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-1.5 text-sm text-mute">
                  <Icon name="location_on" size={18} />
                  {resultado.lugar}
                </p>
                {centros.length > 0 && (
                  <button
                    type="button"
                    onClick={volverAlMapa}
                    className="-my-1 flex shrink-0 items-center gap-1 px-1 py-1 text-xs font-semibold text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Icon name="map" size={16} />
                    Elegir en el mapa
                  </button>
                )}
              </div>
              <div className="mt-3">
                <FamiliasPanel plan={resultado.plan} maxCanales={2} />
              </div>
              <div className="mt-6 flex flex-wrap gap-2 border-t border-hairline pt-5">
                <Button asChild>
                  <Link
                    href={construirUrlChatCiudadano({
                      id_zona: resultado.plan.id_zona,
                      lugar: resultado.lugar,
                      vinculo: resultado.vinculo,
                    })}
                  >
                    <Icon name="forum" size={18} />
                    Preguntar a QVAC sobre mi zona
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="#inicio">
                    <Icon name="map" size={18} />
                    Ver el mapa de zonas
                  </a>
                </Button>
              </div>
            </div>
          ) : centros.length > 0 ? (
            <SelectorMapaBarrio
              centros={centros}
              validando={validando}
              onBarrio={(b) => {
                setBarrio(b);
                if (error) setError("");
              }}
              onConsultar={consultarDesdeMapa}
            />
          ) : (
            <p className="max-w-sm pt-2 text-sm leading-relaxed text-mute">Elige tu barrio</p>
          )}
        </div>
      </div>
    </section>
  );
}
