"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FamiliasPanel } from "./FamiliasPanel";
import { QvacDrawer } from "./QvacDrawer";
import { BotonMenu } from "./NavPrincipal";
import {
  barriosPorZona,
  cedulaValida,
  copMilMillones,
  type StatsLanding,
} from "@/lib/landingStats";
import type { PlanZona, RiesgoInmueble } from "@/lib/types";

/** Video explicativo: URL pública configurable. Sin URL o si falla la carga, queda el espacio reservado. */
const VIDEO_URL = process.env.NEXT_PUBLIC_LANDING_VIDEO_URL ?? "";

const C = {
  tinta: "#14242E",
  rio: "#0F3D3A",
  bruma: "#EEF3F1",
  linea: "#D5DFDC",
  suave: "#5B6B72",
  aviso: "#B7791F",
};

const n = (v: number) => v.toLocaleString("es-CO");

function VideoHero() {
  const [falla, setFalla] = useState(!VIDEO_URL);
  if (falla) {
    return (
      <div
        className="flex aspect-video w-full flex-col justify-end rounded-2xl p-6 text-white"
        style={{
          background: `linear-gradient(160deg, ${C.rio} 0%, #1F5A55 55%, #3C7A6F 100%)`,
        }}
      >
        <svg viewBox="0 0 48 48" className="mb-auto h-10 w-10 opacity-80" aria-hidden>
          <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M20 16l13 8-13 8z" fill="currentColor" />
        </svg>
        <p className="text-lg font-semibold [font-family:var(--font-display)]">
          Cómo usar Territorio Previene
        </p>
        <p className="mt-1 max-w-sm text-sm text-white/80">
          El video de dos minutos llega pronto. Mientras tanto, consulta tu zona aquí abajo.
        </p>
      </div>
    );
  }
  return (
    <video
      className="aspect-video w-full rounded-2xl bg-black object-cover"
      src={VIDEO_URL}
      controls
      preload="metadata"
      playsInline
      onError={() => setFalla(true)}
    >
      Tu navegador no puede reproducir este video.
    </video>
  );
}

function BarraCostos({ stats }: { stats: NonNullable<StatsLanding["proyeccion"]> }) {
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium">Prevenir con el plan</span>
          <span className="tabular-nums font-semibold">{copMilMillones(stats.costoPlanCop)}</span>
        </div>
        <div className="mt-2 h-4 rounded-full" style={{ background: C.bruma }}>
          <div
            className="landing-barra h-4 rounded-full"
            style={{ width: `${stats.pctPlan}%`, background: C.rio }}
          />
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium">Reponer lo perdido si no se actúa</span>
          <span className="tabular-nums font-semibold">{copMilMillones(stats.costoNoActuarCop)}</span>
        </div>
        <div className="mt-2 h-4 rounded-full" style={{ background: C.aviso }} />
      </div>
    </div>
  );
}

function Estadisticas({ stats, error }: { stats: StatsLanding | null; error: boolean }) {
  if (error) {
    return (
      <p className="text-sm" style={{ color: C.suave }}>
        No pudimos cargar las cifras. Recarga la página para intentarlo de nuevo.
      </p>
    );
  }
  if (!stats) {
    return (
      <p className="text-sm" style={{ color: C.suave }}>
        Cargando cifras…
      </p>
    );
  }
  const { historico: h, proyeccion: p } = stats;
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <h2 className="text-2xl leading-tight [font-family:var(--font-display)]">Lo que ya pasó en Atlántico</h2>
        {h ? (
          <>
            <p className="mt-4 text-[15px] leading-relaxed">
              Entre {h.anios.join(" y ")}, la UNGRD registró{" "}
              <strong>{n(h.eventos)} emergencias</strong> en el departamento.{" "}
              <strong>{n(h.personas)} personas</strong> y <strong>{n(h.familias)} familias</strong> resultaron
              afectadas, <strong>{n(h.viviendasAveriadas)} viviendas</strong> quedaron averiadas y{" "}
              {h.fallecidos === 1 ? "murió 1 persona" : `murieron ${n(h.fallecidos)} personas`}.
            </p>
            <p className="mt-3 text-xs leading-relaxed" style={{ color: C.suave }}>
              Fuente: Emergencias UNGRD en datos.gov.co, filtradas a Atlántico. Cada dataset cubre un año
              completo: es histórico, no una alerta en vivo.
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm" style={{ color: C.suave }}>
            El histórico de emergencias todavía no está cargado.
          </p>
        )}
      </div>

      <div>
        <h2 className="text-2xl leading-tight [font-family:var(--font-display)]">
          {p ? `Prevenir cuesta ${p.factor.toLocaleString("es-CO")} veces menos que reconstruir` : "Lo que costaría prevenir"}
        </h2>
        {p ? (
          <>
            <p className="mt-4 text-[15px] leading-relaxed">
              El plan saca de riesgo crítico a <strong>{n(p.personasEnCritico)} personas</strong>, entre ellas{" "}
              <strong>{n(p.vulnerablesEnCritico)}</strong> niños pequeños, adultos mayores y personas con
              discapacidad. La alcaldía ahorraría <strong>{copMilMillones(p.ahorroCop)}</strong>.
            </p>
            <div className="mt-6">
              <BarraCostos stats={p} />
            </div>
            <p className="mt-4 text-xs leading-relaxed" style={{ color: C.suave }}>
              Modelo {p.modelVersion} sobre los datos de muestra del reto. Plan = reubicar y mitigar las
              viviendas que lo necesitan, más visitas técnicas. No actuar = reponer cada vivienda en riesgo
              crítico o alto. Los costos unitarios son de referencia y el costo de no actuar es un techo, no
              una predicción.
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm" style={{ color: C.suave }}>
            La proyección del plan todavía no está calculada.
          </p>
        )}
      </div>
    </div>
  );
}

function ConsultaZona({
  planes,
  inmuebles,
  datosListos,
  onPreguntar,
  onVerMapa,
}: {
  planes: PlanZona[];
  inmuebles: RiesgoInmueble[];
  datosListos: boolean;
  onPreguntar: (plan: PlanZona) => void;
  onVerMapa: () => void;
}) {
  const barrios = useMemo(() => barriosPorZona(inmuebles), [inmuebles]);
  const planPorZona = useMemo(() => new Map(planes.map((p) => [p.id_zona, p])), [planes]);
  const [cedula, setCedula] = useState("");
  const [barrio, setBarrio] = useState("");
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<{ barrio: string; plan: PlanZona } | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resultado) resultadoRef.current?.focus();
  }, [resultado]);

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

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <h2 className="text-3xl leading-tight [font-family:var(--font-display)]">Consulta tu riesgo</h2>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed">
          Si eres dueño de una vivienda, revisa si tu barrio está en zona de inundación o deslizamiento y qué
          puedes hacer desde hoy.
        </p>

        <form onSubmit={consultar} className="mt-6 max-w-md space-y-4" noValidate>
          <div>
            <label htmlFor="cedula" className="text-sm font-medium">
              Cédula del propietario <span style={{ color: C.suave }}>(opcional)</span>
            </label>
            <input
              id="cedula"
              inputMode="numeric"
              autoComplete="off"
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="Ej. 1043000000"
              aria-describedby="cedula-ayuda"
              className="landing-campo mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-[15px]"
              style={{ borderColor: C.linea }}
            />
            <p id="cedula-ayuda" className="mt-1.5 text-xs leading-relaxed" style={{ color: C.suave }}>
              En esta versión de prueba tu cédula no se envía ni se guarda. La verificación del predio por
              cédula llega en la siguiente fase.
            </p>
          </div>

          <div>
            <label htmlFor="barrio" className="text-sm font-medium">
              Barrio
            </label>
            <select
              id="barrio"
              value={barrio}
              onChange={(e) => setBarrio(e.target.value)}
              disabled={!datosListos}
              className="landing-campo mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-[15px] disabled:opacity-60"
              style={{ borderColor: C.linea }}
            >
              <option value="">{datosListos ? "Elige tu barrio" : "Cargando barrios…"}</option>
              {barrios.map((b) => (
                <option key={b.barrio} value={b.barrio}>
                  {b.barrio}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#B42318]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!datosListos}
            className="landing-boton w-full rounded-lg px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: C.rio }}
          >
            Ver el riesgo de mi zona
          </button>
        </form>
      </div>

      <div ref={resultadoRef} tabIndex={-1} className="outline-none" aria-live="polite">
        {resultado ? (
          <div className="rounded-2xl border bg-white p-5" style={{ borderColor: C.linea }}>
            <p className="text-sm" style={{ color: C.suave }}>
              Barrio {resultado.barrio}
            </p>
            <div className="mt-3">
              <FamiliasPanel plan={resultado.plan} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onPreguntar(resultado.plan)}
                className="landing-boton rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
                style={{ background: C.rio }}
              >
                Preguntar a QVAC sobre mi zona
              </button>
              <button
                type="button"
                onClick={onVerMapa}
                className="landing-boton rounded-lg border bg-white px-4 py-2.5 text-sm font-semibold"
                style={{ borderColor: C.linea }}
              >
                Ver el mapa de zonas
              </button>
            </div>
          </div>
        ) : (
          <div
            className="flex h-full min-h-56 flex-col justify-center rounded-2xl p-6"
            style={{ background: C.bruma }}
          >
            <p className="text-lg [font-family:var(--font-display)]">Aquí verás el resultado</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed" style={{ color: C.suave }}>
              Te mostramos el nivel de riesgo de tu zona, tres cosas que puedes hacer hoy y las líneas
              oficiales a las que llamar. Nunca mostramos datos de tus vecinos.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function LandingCiudadana({
  planes,
  inmuebles,
  datosListos,
  onAccesoInstitucional,
  onVerMapa,
  onAbrirMenu,
}: {
  planes: PlanZona[];
  inmuebles: RiesgoInmueble[];
  datosListos: boolean;
  onAccesoInstitucional: () => void;
  onVerMapa: () => void;
  /** Abre el drawer de navegación principal en móvil (#88). */
  onAbrirMenu: () => void;
}) {
  const [stats, setStats] = useState<StatsLanding | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [chatPlan, setChatPlan] = useState<PlanZona | null>(null);

  useEffect(() => {
    fetch("/api/landing")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setStats)
      .catch(() => setStatsError(true));
  }, []);

  const zonaChat = chatPlan ?? [...planes].sort((a, b) => a.orden - b.orden)[0] ?? null;

  function abrirChat(plan?: PlanZona) {
    setChatPlan(plan ?? null);
    document.getElementById("chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-dvh bg-white [font-family:var(--font-inter),system-ui,sans-serif]" style={{ color: C.tinta }}>
      <header className="mx-auto flex max-w-6xl items-center justify-between lg:justify-end gap-4 px-5 py-5 lg:px-8">
        <div className="flex items-center gap-2">
          <BotonMenu onClick={onAbrirMenu} />
          <p className="whitespace-nowrap text-base font-semibold lg:hidden">Territorio Previene</p>
        </div>
        <button
          type="button"
          onClick={onAccesoInstitucional}
          className="landing-boton whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium sm:px-3 sm:text-sm"
          style={{ borderColor: C.linea }}
        >
          Acceso institucional
        </button>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:px-8 lg:pt-12">
          <div>
            <h1 className="text-[2.6rem] font-medium leading-[1.05] tracking-tight [font-family:var(--font-display)] sm:text-6xl">
              Saber a tiempo que tu casa está en riesgo cambia lo que pasa después.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed" style={{ color: C.suave }}>
              Consulta si tu barrio de Barranquilla está en zona de inundación o deslizamiento, qué hacer y a qué
              líneas oficiales llamar.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#consulta"
                className="landing-boton rounded-lg px-5 py-3 text-sm font-semibold text-white"
                style={{ background: C.rio }}
              >
                Consultar mi zona
              </a>
              <button
                type="button"
                onClick={() => abrirChat()}
                className="landing-boton rounded-lg border bg-white px-5 py-3 text-sm font-semibold"
                style={{ borderColor: C.linea }}
              >
                Hablar con QVAC
              </button>
            </div>
          </div>
          <VideoHero />
        </section>

        <section className="border-y py-16" style={{ borderColor: C.linea }}>
          <div className="mx-auto max-w-6xl px-5 lg:px-8">
            <Estadisticas stats={stats} error={statsError} />
          </div>
        </section>

        <section id="consulta" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-16 lg:px-8">
          <ConsultaZona
            planes={planes}
            inmuebles={inmuebles}
            datosListos={datosListos}
            onPreguntar={abrirChat}
            onVerMapa={onVerMapa}
          />
        </section>

        <section id="chat" className="scroll-mt-6 py-16" style={{ background: C.bruma }}>
          <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-8">
            <div>
              <h2 className="text-3xl leading-tight [font-family:var(--font-display)]">Pregúntale a QVAC</h2>
              <p className="mt-3 max-w-md text-[15px] leading-relaxed">
                QVAC te explica el riesgo de tu zona con el modelo de riesgo y las lluvias más recientes, y te dice
                a qué líneas oficiales llamar. Solo recomienda canales verificados.
              </p>
              <p className="mt-3 max-w-md text-xs leading-relaxed" style={{ color: C.suave }}>
                Si el asistente no responde, verás una respuesta de respaldo con la misma información básica.
                Ante una emergencia en curso, llama al 123.
              </p>
            </div>
            <div className="h-[520px] overflow-hidden rounded-2xl border bg-white" style={{ borderColor: C.linea }}>
              {zonaChat ? (
                <QvacDrawer
                  key={zonaChat.id_zona}
                  role="ciudadania"
                  selection={{ kind: "zona", id_zona: zonaChat.id_zona, plan: zonaChat }}
                  onClose={() => setChatPlan(null)}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm" style={{ color: C.suave }}>
                  Cargando zonas…
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-xs lg:px-8" style={{ color: C.suave }}>
        <p>Tus datos personales están protegidos por la Ley 1581 de 2012.</p>
        <button type="button" onClick={onAccesoInstitucional} className="landing-enlace underline underline-offset-4">
          Soy funcionario: entrar a monitoreo o campo
        </button>
      </footer>
    </div>
  );
}
