"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FamiliasPanel } from "../FamiliasPanel";
import { QvacDrawer } from "../QvacDrawer";
import { Icon } from "../Icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cedulaValida } from "@/lib/landingStats";
import type { PlanZona } from "@/lib/types";

/**
 * Consulta ciudadana (#87) y chat con QVAC como actor "familias".
 * Ley 1581: la cédula se valida aquí y no se envía ni se guarda; el resultado solo muestra datos de la zona.
 */
export function ConsultaYChat({
  planes,
  barrios,
}: {
  planes: PlanZona[];
  barrios: { barrio: string; id_zona: string }[];
}) {
  const planPorZona = useMemo(() => new Map(planes.map((p) => [p.id_zona, p])), [planes]);
  const [cedula, setCedula] = useState("");
  const [barrio, setBarrio] = useState("");
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<{ barrio: string; plan: PlanZona } | null>(null);
  const [chatPlan, setChatPlan] = useState<PlanZona | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resultado) resultadoRef.current?.focus();
  }, [resultado]);

  const zonaChat = chatPlan ?? [...planes].sort((a, b) => a.orden - b.orden)[0] ?? null;

  function consultar(e: React.FormEvent) {
    e.preventDefault();
    if (cedula && !cedulaValida(cedula)) {
      setError("La cédula debe tener entre 6 y 10 números, sin letras.");
      return;
    }
    const b = barrios.find((x) => x.barrio === barrio);
    const plan = b && planPorZona.get(b.id_zona);
    if (!plan) {
      setError("Elige tu barrio de la lista.");
      return;
    }
    setError("");
    setCedula(""); // no se guarda ni se envía: en L1 solo demuestra el flujo (#68)
    setResultado({ barrio: b.barrio, plan });
  }

  function preguntar(plan: PlanZona) {
    setChatPlan(plan);
    document.getElementById("qvac")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <section id="consulta" className="scroll-mt-16 py-20 lg:py-28" aria-labelledby="consulta-titulo">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
          <div className="lp-aparece">
            <h2 id="consulta-titulo" className="font-display text-4xl leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl">
              Consulta tu barrio
            </h2>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-body">
              Mira si tu barrio está en zona de inundación, deslizamiento o incendio, qué puedes hacer desde hoy y a
              qué líneas oficiales llamar. Sin registro.
            </p>

            <form onSubmit={consultar} className="mt-8 max-w-md space-y-5" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="barrio" className="text-sm font-medium text-ink">
                  Barrio
                </Label>
                <div className="relative">
                  <select
                    id="barrio"
                    value={barrio}
                    onChange={(e) => setBarrio(e.target.value)}
                    aria-invalid={error.startsWith("Elige") ? true : undefined}
                    className="h-12 w-full appearance-none border border-input bg-canvas py-2 pl-3 pr-10 text-[15px] text-ink focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring aria-invalid:border-destructive"
                  >
                    <option value="">Elige tu barrio</option>
                    {barrios.map((b) => (
                      <option key={b.barrio} value={b.barrio}>
                        {b.barrio}
                      </option>
                    ))}
                  </select>
                  <Icon
                    name="expand_more"
                    size={20}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mute"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cedula" className="text-sm font-medium text-ink">
                  Cédula del propietario <span className="font-normal text-mute">(opcional)</span>
                </Label>
                <Input
                  id="cedula"
                  inputMode="numeric"
                  autoComplete="off"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="Ej. 1043000000"
                  aria-describedby="cedula-ayuda"
                  aria-invalid={error.startsWith("La cédula") ? true : undefined}
                  className="h-12 text-[15px]"
                />
                <p id="cedula-ayuda" className="flex gap-1.5 text-xs leading-relaxed text-mute">
                  <Icon name="lock" size={14} className="mt-px" />
                  Tu cédula no se envía ni se guarda en esta versión. La verificación del predio por cédula llega en
                  la siguiente fase.
                </p>
              </div>

              {error && (
                <p role="alert" className="flex items-center gap-1.5 text-sm text-negative-deep">
                  <Icon name="error" size={18} />
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full">
                Ver el riesgo de mi barrio
              </Button>
            </form>
          </div>

          <div ref={resultadoRef} tabIndex={-1} className="outline-none" aria-live="polite">
            {resultado ? (
              <div className="lp-resultado border border-hairline bg-canvas p-5 sm:p-7">
                <p className="flex items-center gap-1.5 text-sm text-mute">
                  <Icon name="location_on" size={18} />
                  Barrio {resultado.barrio}
                </p>
                <div className="mt-3">
                  <FamiliasPanel plan={resultado.plan} />
                </div>
                <div className="mt-6 flex flex-wrap gap-2 border-t border-hairline pt-5">
                  <Button onClick={() => preguntar(resultado.plan)}>
                    <Icon name="forum" size={18} />
                    Preguntar a QVAC sobre mi zona
                  </Button>
                  <Button asChild variant="outline">
                    <a href="/app?vista=mapa">
                      <Icon name="map" size={18} />
                      Ver el mapa de zonas
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-64 flex-col justify-center border border-dashed border-hairline-strong p-6 sm:p-10">
                <Icon name="travel_explore" size={32} className="text-mute" />
                <p className="mt-5 font-display text-xl text-ink">Aquí verás el resultado</p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-body">
                  El nivel de riesgo de tu zona, tres cosas que puedes hacer hoy y las líneas oficiales a las que
                  llamar. Nunca mostramos datos de tus vecinos.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="qvac" className="scroll-mt-16 border-y border-hairline bg-canvas py-20 lg:py-28" aria-labelledby="qvac-titulo">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
          <div className="lp-aparece">
            <h2 id="qvac-titulo" className="font-display text-4xl leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl">
              Pregúntale a QVAC
            </h2>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-body">
              QVAC es la plataforma de IA local de Tether. Aquí te explica en palabras simples el riesgo de tu zona,
              con el puntaje del modelo y la lluvia más reciente, y te dice a qué líneas oficiales llamar.
            </p>
            <ul className="mt-7 max-w-md space-y-3 text-sm leading-relaxed text-body">
              <li className="flex gap-3">
                <Icon name="dns" size={20} className="mt-px text-ink" />
                <span>
                  <strong className="font-semibold text-ink">Corre en servidores propios.</strong> Ningún dato de
                  hogares pasa por servicios de IA en la nube.
                </span>
              </li>
              <li className="flex gap-3">
                <Icon name="fact_check" size={20} className="mt-px text-ink" />
                <span>
                  <strong className="font-semibold text-ink">Explica, no decide.</strong> El puntaje lo calcula un
                  modelo auditable; QVAC lo pone en palabras para cada persona.
                </span>
              </li>
              <li className="flex gap-3">
                <Icon name="verified" size={20} className="mt-px text-ink" />
                <span>
                  <strong className="font-semibold text-ink">Solo canales verificados.</strong> Recomienda líneas
                  leídas en páginas oficiales de cada entidad.
                </span>
              </li>
            </ul>
            <p className="mt-7 flex max-w-md gap-2 border-l-[3px] border-negative bg-canvas-soft px-3.5 py-3 text-sm leading-relaxed text-body">
              <Icon name="call" size={18} className="mt-px text-negative-deep" />
              <span>
                Ante una emergencia en curso, llama al <strong className="font-semibold text-ink">123</strong>. Si el
                asistente no responde, verás una respuesta de respaldo con la misma información básica.
              </span>
            </p>
          </div>
          <div className="h-[560px] overflow-hidden border border-hairline bg-canvas">
            {zonaChat ? (
              <QvacDrawer
                key={zonaChat.id_zona}
                role="ciudadania"
                selection={{ kind: "zona", id_zona: zonaChat.id_zona, plan: zonaChat }}
                onClose={() => setChatPlan(null)}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-mute">
                Las zonas no están disponibles en este momento.
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
