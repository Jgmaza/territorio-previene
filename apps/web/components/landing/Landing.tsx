import type { DatosLanding } from "@/lib/landingServidor";
import { copMilMillones } from "@/lib/landingStats";
import { LANDING_ROLE_CARDS } from "@/lib/landingData";
import { Icon } from "../Icon";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { MapaZonas } from "./MapaZonas";
import { HeroMapa3D } from "./HeroMapa3D";
import { COLOR_CAUCE, COLOR_NIVEL } from "@/lib/mapa3d/datos";
import { Contador } from "./Contador";
import { ConsultaYChat } from "./ConsultaYChat";

const n = (v: number) => v.toLocaleString("es-CO");

const SECCIONES = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#para-quien", label: "Para quién" },
  { href: "#privacidad", label: "Privacidad" },
  { href: "#preguntas", label: "Preguntas" },
];

function Titulo({ id, children, claro = false }: { id: string; children: React.ReactNode; claro?: boolean }) {
  return (
    <h2
      id={id}
      className={`font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl ${claro ? "text-white" : "text-ink"}`}
    >
      {children}
    </h2>
  );
}

function Nombre() {
  return (
    <span className="flex items-center gap-2.5">
      <Logo className="size-8 shrink-0 mix-blend-multiply" />
      <span className="font-sans text-[17px] font-semibold leading-none tracking-[-0.025em] text-ink">Ceiba</span>
      <span className="rounded-md border border-[#1d4ed8]/20 bg-[#eff6ff] px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tracking-[0.06em] text-[#1d4ed8]">
        CIUDADANÍA
      </span>
    </span>
  );
}

function Encabezado() {
  return (
    <header className="lp-header sticky top-0 z-30 border-t-[3px] border-t-[#1d4ed8]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 lg:h-16 lg:px-8">
        <a href="#inicio" aria-label="Ceiba, ir al inicio">
          <Nombre />
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-7 text-sm text-body md:flex">
          {SECCIONES.map((s) => (
            <a key={s.href} href={s.href} className="transition-colors hover:text-ink">
              {s.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <a href="/app">Acceso institucional</a>
          </Button>
          <Button asChild size="sm">
            <a href="#consulta">Consultar mi barrio</a>
          </Button>
        </div>
      </div>
      <span aria-hidden className="lp-progreso absolute inset-x-0 bottom-0 h-0.5 bg-ink-deep" />
    </header>
  );
}

const LEYENDA_3D = [
  [COLOR_NIVEL.alto, "Riesgo alto"],
  [COLOR_NIVEL.medio, "Medio"],
  [COLOR_NIVEL.bajo, "Bajo"],
] as const;

function Hero({ datos }: { datos: DatosLanding }) {
  const { mapa, conteos, zonas3d } = datos;
  const nZonas = conteos?.zonas ?? zonas3d.length;
  // El plano 2D queda de respaldo para cuando el navegador no tiene WebGL.
  const plano =
    mapa && mapa.zonas.length > 0 ? (
      <MapaZonas
        mapa={mapa}
        idBase="mz-hero"
        titulo={`Plano de las ${nZonas} zonas de amenaza de Barranquilla usadas en el reto`}
      />
    ) : null;

  return (
    <section id="inicio" className="relative isolate flex flex-col overflow-hidden border-b border-hairline lg:block">
      {zonas3d.length > 0 && (
        <div className="relative order-first h-[38svh] min-h-64 lg:absolute lg:inset-0 lg:order-none lg:h-auto">
          <HeroMapa3D zonas={zonas3d} respaldo={plano} />
          <div className="pointer-events-none absolute bottom-4 right-4 z-10 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-4 gap-y-1 border border-hairline bg-canvas/90 px-3 py-2 text-[11px] text-body backdrop-blur-sm lg:bottom-8 lg:right-8">
            {LEYENDA_3D.map(([color, texto]) => (
              <span key={texto} className="flex items-center gap-1.5">
                <span className="size-2.5" style={{ background: color }} aria-hidden />
                {texto}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5" style={{ background: COLOR_CAUCE }} aria-hidden />
              Cauce
            </span>
            <span className="text-mute">
              <span className="hidden sm:inline">Altura = riesgo promedio</span>
            </span>
          </div>
        </div>
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 z-[5] hidden w-[66%] bg-gradient-to-r from-canvas-soft from-50% via-canvas-soft/85 to-transparent lg:block"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-6xl flex-col justify-center px-5 pb-20 pt-8 lg:min-h-[calc(100dvh-4rem)] lg:px-8 lg:py-24">
        <div className="lp-entrada pointer-events-auto max-w-2xl">
          <h1 className="font-display text-[3.25rem] leading-[0.95] tracking-[-0.045em] text-ink sm:text-7xl lg:text-[5.75rem]">
            Prevenir antes de que llueva.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-body sm:text-xl">
            Qué casas atender primero, qué revisar en cada visita y qué debe hacer cada familia hoy, para Barranquilla.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#consulta">Consultar mi barrio</a>
            </Button>
            <Button asChild variant="outline" size="lg" className="bg-white/70">
              <a href="#como-funciona">Ver cómo funciona</a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Seccion({
  id,
  titulo,
  tituloId,
  children,
  oscura = false,
}: {
  id?: string;
  titulo: React.ReactNode;
  tituloId: string;
  children: React.ReactNode;
  oscura?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={tituloId}
      className={`scroll-mt-16 py-20 lg:py-28 ${oscura ? "bg-ink-deep text-white" : "border-t border-hairline"}`}
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-8">
        <Titulo id={tituloId} claro={oscura}>
          {titulo}
        </Titulo>
        <div>{children}</div>
      </div>
    </section>
  );
}

function Problema({ datos }: { datos: DatosLanding }) {
  const h = datos.stats.historico;
  const cifras = h
    ? [
        { valor: h.eventos, label: "emergencias registradas" },
        { valor: h.personas, label: "personas afectadas" },
        { valor: h.viviendasAveriadas, label: "viviendas averiadas" },
        { valor: h.fallecidos, label: h.fallecidos === 1 ? "persona fallecida" : "personas fallecidas" },
      ]
    : [];
  return (
    <Seccion titulo="La ayuda suele llegar cuando el agua ya entró a la casa." tituloId="problema-titulo">
      <div className="max-w-xl space-y-4 text-[17px] leading-relaxed text-body">
        <p>
          La información existe pero está repartida entre planeación, catastro y Sisbén. Nadie la cruza casa por casa,
          y por eso cada temporada de lluvias se atiende igual: después.
        </p>
      </div>
      {h ? (
        <>
          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-4">
            {cifras.map((c) => (
              <div key={c.label} className="flex flex-col">
                <dt className="mt-1 text-sm text-body">{c.label}</dt>
                <dd className="order-first font-display text-4xl leading-none text-ink">
                  <Contador valor={c.valor} className="cifra" />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-mute">UNGRD, Atlántico, {h.anios.join(" y ")}. Histórico, no una alerta en vivo.</p>
        </>
      ) : null}
    </Seccion>
  );
}

function Costos({ datos }: { datos: DatosLanding }) {
  const p = datos.stats.proyeccion;
  if (!p) return null;
  return (
    <Seccion
      oscura
      tituloId="costos-titulo"
      titulo={<>Prevenir cuesta {p.factor.toLocaleString("es-CO")} veces menos que reconstruir.</>}
    >
      <p className="max-w-lg text-[17px] leading-relaxed text-white/80">
        Con el plan, {n(p.personasEnCritico)} personas salen del riesgo crítico. El ahorro estimado es de{" "}
        <strong className="cifra font-semibold text-white">{copMilMillones(p.ahorroCop)}</strong>.
      </p>
      <div className="mt-10 space-y-6">
        <div>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-white/85">Prevenir con el plan</span>
            <span className="cifra font-display text-xl">{copMilMillones(p.costoPlanCop)}</span>
          </div>
          <div className="mt-3 h-3 bg-white/10">
            <div className="lp-crece h-full bg-white" style={{ width: `${p.pctPlan}%` }} />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-white/85">Reponer lo perdido si no se actúa</span>
            <span className="cifra font-display text-xl">{copMilMillones(p.costoNoActuarCop)}</span>
          </div>
          <div className="mt-3 h-3 bg-white/10">
            <div className="lp-crece h-full bg-white/35" style={{ width: "100%" }} />
          </div>
        </div>
      </div>
      <p className="mt-6 max-w-lg text-xs leading-relaxed text-white/65">
        Modelo {p.modelVersion}, datos de muestra del reto. No actuar es un techo, no una predicción.
      </p>
    </Seccion>
  );
}

function ComoFunciona({ datos }: { datos: DatosLanding }) {
  const { conteos } = datos;
  const pasos = [
    {
      titulo: "Juntamos lo que ya existe",
      texto: `Amenaza, estado de cada vivienda, quién vive en ella e histórico de emergencias.${
        conteos ? ` En la muestra: ${conteos.zonas} zonas, ${n(conteos.predios)} predios, ${conteos.barrios} barrios.` : ""
      }`,
    },
    {
      titulo: "Calculamos un puntaje de 0 a 100 por predio",
      texto: "Amenaza por vulnerabilidad por exposición (Ley 1523 de 2012). Cada predio muestra los factores que más pesan.",
    },
    {
      titulo: "Armamos el plan por zona",
      texto: "Qué medida le toca a cada predio y en qué orden se atiende.",
    },
    {
      titulo: "Las brigadas verifican en terreno",
      texto: "Cola de visitas por prioridad y un checklist distinto para cada amenaza, que funciona sin señal.",
    },
    {
      titulo: "Cada familia sabe qué hacer",
      texto: "Consulta su barrio sin registro y recibe su nivel de riesgo, tres acciones y las líneas oficiales.",
    },
  ];
  return (
    <Seccion id="como-funciona" titulo="De los datos a la puerta de cada casa." tituloId="como-titulo">
      <ol className="divide-y divide-hairline border-y border-hairline">
        {pasos.map((p, i) => (
          <li key={p.titulo} className="grid gap-x-6 gap-y-1 py-6 sm:grid-cols-[2.5rem_minmax(0,1fr)]">
            <span className="cifra font-display text-lg text-mute">{i + 1}</span>
            <div>
              <h3 className="font-display text-xl text-ink">{p.titulo}</h3>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-body">{p.texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </Seccion>
  );
}

const PERFILES = [
  {
    id: "ciudadania" as const,
    href: "#consulta",
    cta: "Consultar mi barrio",
    icono: "family_home",
    acceso: "Sin registro",
    texto: "El riesgo de tu barrio y qué hacer hoy.",
  },
  {
    id: "campo" as const,
    href: "/app",
    cta: "Acceso institucional",
    icono: "engineering",
    acceso: "Con cuenta",
    texto: "Visitas por prioridad y checklist sin señal.",
  },
  {
    id: "monitoreo" as const,
    href: "/app",
    cta: "Acceso institucional",
    icono: "monitoring",
    acceso: "Con cuenta",
    texto: "Plan, costos y alertas por zona.",
  },
];

function ParaQuien() {
  return (
    <Seccion id="para-quien" titulo="Una sola herramienta. Cada quien ve lo que le toca." tituloId="quien-titulo">
      <ul className="grid gap-3 sm:grid-cols-3">
        {PERFILES.map((p, i) => {
          // La tarjeta de familias va en negro: es la entrada pública y la única sin cuenta.
          const destacada = i === 0;
          return (
            <li key={p.id} className="flex">
              <a
                href={p.href}
                className={`group flex w-full flex-col border p-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  destacada
                    ? "border-ink-deep bg-ink-deep text-white hover:bg-ink/90"
                    : "border-hairline bg-canvas text-ink hover:border-ink"
                }`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span
                    className={`flex size-10 items-center justify-center transition-colors ${
                      destacada ? "bg-white text-ink" : "bg-primary-pale text-ink group-hover:bg-ink group-hover:text-white"
                    }`}
                  >
                    <Icon name={p.icono} size={22} />
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 text-[11px] font-medium ${
                      destacada ? "border-white/25 text-white/75" : "border-hairline text-mute"
                    }`}
                  >
                    {p.acceso}
                  </span>
                </span>
                <span className="mt-8 font-display text-xl leading-tight">{LANDING_ROLE_CARDS[p.id].titulo}</span>
                <span className={`mt-2 text-sm leading-relaxed ${destacada ? "text-white/75" : "text-body"}`}>
                  {p.texto}
                </span>
                {/* La flecha va pegada a la última palabra para que nunca quede sola en otra línea. */}
                <span className="mt-auto pt-6 text-sm font-semibold">
                  {p.cta.split(" ").slice(0, -1).join(" ")}{" "}
                  <span className="whitespace-nowrap">
                    {p.cta.split(" ").at(-1)}
                    <Icon
                      name="arrow_forward"
                      size={18}
                      className="ml-1 inline-block align-[-4px] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}

const COMPROMISOS = [
  ["Consulta anónima", "No pedimos nombre, dirección ni registro."],
  ["Tu cédula protegida", "Se valida por hash criptográfico: nunca se muestra ni se guarda en claro."],
  ["IA sin nube ajena", "QVAC corre en servidores propios."],
  ["Cada rol ve lo suyo", "Familias sin predios ni vecinos; brigadas sin costos."],
  ["Fotos sin rostros", "La evidencia de cada visita no incluye rostros ni documentos."],
];

function Privacidad() {
  return (
    <Seccion id="privacidad" titulo="Los datos de los hogares se quedan en el territorio." tituloId="privacidad-titulo">
      <dl className="divide-y divide-hairline border-y border-hairline">
        {COMPROMISOS.map(([t, x]) => (
          <div key={t} className="grid gap-1 py-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
            <dt className="font-semibold text-ink">{t}</dt>
            <dd className="text-sm text-body">{x}</dd>
          </div>
        ))}
      </dl>
    </Seccion>
  );
}

const PREGUNTAS: { q: string; a: React.ReactNode }[] = [
  {
    q: "¿Esto reemplaza a la oficina de gestión del riesgo?",
    a: "No. Ordena la información y propone un plan; las decisiones siguen siendo de las personas responsables.",
  },
  {
    q: "¿Los datos del mapa son reales?",
    a: "Son datos de muestra del reto, sintéticos, y el histórico real de la UNGRD. Con datos oficiales el mismo proceso se recalcula sin cambiar la app.",
  },
  {
    q: "¿Qué hago si hay una emergencia ahora?",
    a: (
      <>
        Llama al <strong className="font-semibold text-ink">123</strong>. Para inundación o deslizamiento también
        está la Defensa Civil en el <strong className="font-semibold text-ink">144</strong> y para incendios los
        Bomberos de Barranquilla en el <strong className="font-semibold text-ink">119</strong>.
      </>
    ),
  },
];

function Preguntas() {
  return (
    <Seccion id="preguntas" titulo="Preguntas frecuentes" tituloId="preguntas-titulo">
      <div className="lp-faq border-t border-hairline">
        {PREGUNTAS.map((p) => (
          <details key={p.q}>
            <summary>
              <Icon name="expand_more" size={22} className="lp-faq-icono text-mute" />
              {p.q}
            </summary>
            <div className="pb-6 pl-[34px] pr-2 text-[15px] leading-relaxed text-body">{p.a}</div>
          </details>
        ))}
      </div>
    </Seccion>
  );
}

function Pie() {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-body lg:flex-row lg:items-start lg:justify-between lg:px-8">
        <div className="max-w-sm">
          <Nombre />
          
        </div>
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <span className="text-mute">En una emergencia:</span>
          <a href="tel:123" className="font-semibold text-negative-deep hover:underline">
            123
          </a>
          <a href="tel:144" className="hover:text-ink hover:underline">
            Defensa Civil 144
          </a>
          <a href="tel:119" className="hover:text-ink hover:underline">
            Bomberos 119
          </a>
        </p>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-xs leading-relaxed text-mute lg:px-8">
        Prototipo del Tether Caribe Hack 2026. Datos de muestra del reto y de la UNGRD. Ley 1581 de 2012.
      </p>
    </footer>
  );
}

export function Landing({ datos }: { datos: DatosLanding }) {
  return (
    <div className="tema-bn min-h-dvh bg-canvas text-ink">
      <a
        href="#contenido"
        className="sr-only z-50 bg-ink px-4 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Saltar al contenido
      </a>
      <Encabezado />
      <main id="contenido">
        <Hero datos={datos} />
        <Problema datos={datos} />
        <Costos datos={datos} />
        <ComoFunciona datos={datos} />
        <ParaQuien />
        <ConsultaYChat planes={datos.planes} barrios={datos.barrios} centros={datos.centrosBarrio} />
        <Privacidad />
        <Preguntas />
      </main>
      <Pie />
    </div>
  );
}
