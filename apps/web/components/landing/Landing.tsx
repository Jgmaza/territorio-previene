import Image from "next/image";
import type { DatosLanding } from "@/lib/landingServidor";
import { copMilMillones } from "@/lib/landingStats";
import { accionesPreparacion } from "@/lib/familiasView";
import { LANDING_ROLE_CARDS } from "@/lib/landingData";
import { Marca } from "../NavPrincipal";
import { Icon } from "../Icon";
import { Button } from "@/components/ui/button";
import { MapaZonas } from "./MapaZonas";
import { Contador } from "./Contador";
import { Recorrido, type PasoRecorrido } from "./Recorrido";
import { ConsultaYChat } from "./ConsultaYChat";
import { VideoBloque } from "./VideoBloque";

const n = (v: number) => v.toLocaleString("es-CO");

const NIVELES = [
  { id: "critico", label: "Crítico", color: "#b42318" },
  { id: "alto", label: "Alto", color: "#e67e22" },
  { id: "medio", label: "Medio", color: "#ca8a04" },
  { id: "bajo", label: "Bajo", color: "#0f766e" },
] as const;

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

function Encabezado() {
  return (
    <header className="lp-header sticky top-0 z-30">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 lg:h-16 lg:px-8">
        <a href="#inicio" className="min-w-0" aria-label="Territorio Previene, ir al inicio">
          <Marca compacta />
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
            <a href="/app">
              <Icon name="lock" size={16} />
              Acceso institucional
            </a>
          </Button>
          <Button asChild size="sm">
            <a href="/app">Abrir la app</a>
          </Button>
        </div>
      </div>
      <span aria-hidden className="lp-progreso absolute inset-x-0 bottom-0 h-0.5 bg-ink-deep" />
    </header>
  );
}

function Hero({ datos }: { datos: DatosLanding }) {
  const { mapa, conteos } = datos;
  return (
    <section id="inicio" className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:px-8 lg:pb-28 lg:pt-20">
      <div className="lp-entrada">
        <h1 className="font-display text-[3.25rem] leading-[0.95] tracking-[-0.045em] text-ink sm:text-7xl lg:text-[5.75rem]">
          Prevenir antes de que llueva.
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-relaxed text-body sm:text-xl">
          Territorio Previene cruza la amenaza del terreno, el estado de cada vivienda y quién vive en ella para que
          Barranquilla sepa qué casas atender primero, qué revisar en cada visita y qué debe hacer cada familia hoy.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <a href="#consulta">Consultar mi barrio</a>
          </Button>
          <Button asChild variant="outline" size="lg" className="bg-transparent">
            <a href="#como-funciona">Ver cómo funciona</a>
          </Button>
        </div>
        <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-body">
          <li className="flex items-center gap-2">
            <Icon name="neurology" size={18} className="text-ink" />
            IA local con QVAC
          </li>
          <li className="flex items-center gap-2">
            <Icon name="visibility_off" size={18} className="text-ink" />
            Consulta anónima
          </li>
          <li className="flex items-center gap-2">
            <Icon name="calculate" size={18} className="text-ink" />
            Puntaje que se puede auditar
          </li>
        </ul>
      </div>

      {mapa && mapa.zonas.length > 0 && (
        <figure className="mx-auto w-full max-w-sm lg:max-w-none">
          <div className="border border-hairline bg-canvas p-3 sm:p-4">
            <MapaZonas
              mapa={mapa}
              modo="hero"
              idBase="mz-hero"
              titulo={`Plano de las ${conteos?.zonas ?? mapa.resumen.length} zonas de amenaza de Barranquilla usadas en el reto`}
            />
          </div>
          <figcaption className="mt-3 text-xs leading-relaxed text-mute">
            <span className="flex flex-wrap gap-x-4 gap-y-1.5 text-body">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 border border-[#9a3412] bg-[#ea580c]/60" aria-hidden />
                Amenaza alta
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 border border-[#a16207] bg-[#fbbf24]/50" aria-hidden />
                Amenaza media
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-[#1d4ed8]" aria-hidden />
                Cauce
              </span>
            </span>
            <span className="mt-1.5 block">
              Las {conteos?.zonas ?? mapa.resumen.length} zonas del reto: inundación, deslizamiento e incendio de
              cobertura vegetal. Datos de muestra, no el mapa oficial.
            </span>
          </figcaption>
        </figure>
      )}
    </section>
  );
}

function Problema({ datos }: { datos: DatosLanding }) {
  const h = datos.stats.historico;
  const cifras = h
    ? [
        { valor: h.eventos, label: "emergencias registradas" },
        { valor: h.personas, label: "personas afectadas" },
        { valor: h.familias, label: "familias afectadas" },
        { valor: h.viviendasAveriadas, label: "viviendas averiadas" },
        { valor: h.fallecidos, label: h.fallecidos === 1 ? "persona fallecida" : "personas fallecidas" },
      ]
    : [];
  return (
    <section className="border-y border-hairline bg-canvas py-20 lg:py-28" aria-labelledby="problema-titulo">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="lp-aparece grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <Titulo id="problema-titulo">La ayuda suele llegar cuando el agua ya entró a la casa.</Titulo>
          <div className="space-y-4 text-[17px] leading-relaxed text-body lg:pt-2">
            <p>
              La información para anticiparse existe, pero está repartida: el mapa de amenaza en planeación, el estado
              de las viviendas en catastro y los hogares vulnerables en el Sisbén. Nadie la cruza casa por casa.
            </p>
            <p>Por eso cada temporada de lluvias se atiende igual: después.</p>
          </div>
        </div>

        {h ? (
          <>
            <dl className="mt-14 grid grid-cols-2 border-t border-ink sm:grid-cols-3 lg:grid-cols-5">
              {cifras.map((c, i) => (
                <div
                  key={c.label}
                  className={`flex flex-col border-b border-hairline py-6 pr-4 lg:border-b-0 ${i > 0 ? "lg:border-l lg:pl-6" : ""}`}
                >
                  <dt className="mt-1 text-sm text-body">{c.label}</dt>
                  <dd className="order-first font-display text-4xl leading-none text-ink sm:text-5xl">
                    <Contador valor={c.valor} className="cifra" />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 max-w-3xl text-xs leading-relaxed text-mute">
              Emergencias en Atlántico entre {h.anios.join(" y ")}, según la UNGRD (datos.gov.co). Es histórico, no
              una alerta en vivo.
            </p>
          </>
        ) : (
          <p className="mt-10 text-sm text-mute">El histórico de emergencias todavía no está cargado.</p>
        )}
      </div>
    </section>
  );
}

function Costos({ datos }: { datos: DatosLanding }) {
  const p = datos.stats.proyeccion;
  if (!p) return null;
  return (
    <section className="bg-ink-deep py-20 text-white lg:py-28" aria-labelledby="costos-titulo">
      <div className="mx-auto grid max-w-6xl gap-14 px-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-16 lg:px-8">
        <div className="lp-aparece">
          <Titulo id="costos-titulo" claro>
            Prevenir cuesta {p.factor.toLocaleString("es-CO")} veces menos que reconstruir.
          </Titulo>
          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-white/80">
            Con el plan, {n(p.personasEnCritico)} personas salen del riesgo crítico; {n(p.vulnerablesEnCritico)} de
            ellas son niños menores de cinco años, adultos mayores o personas con discapacidad.
            {p.criticosDespues === 0 ? " Después del plan, ninguna vivienda queda en nivel crítico." : ""}
          </p>
          <p className="mt-10 text-sm text-white/70">Ahorro estimado para la ciudad</p>
          <p className="cifra mt-1 font-display text-5xl leading-none text-primary sm:text-6xl">
            {copMilMillones(p.ahorroCop)}
          </p>
        </div>

        <div className="flex flex-col justify-end gap-8">
          <div>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium text-white/85">Prevenir con el plan</span>
              <span className="cifra font-display text-xl">{copMilMillones(p.costoPlanCop)}</span>
            </div>
            <div className="mt-3 h-4 bg-white/10">
              <div className="lp-crece h-full bg-primary" style={{ width: `${p.pctPlan}%` }} />
            </div>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium text-white/85">Reponer lo perdido si no se actúa</span>
              <span className="cifra font-display text-xl">{copMilMillones(p.costoNoActuarCop)}</span>
            </div>
            <div className="mt-3 h-4 bg-white/10">
              <div className="lp-crece h-full bg-warning" style={{ width: "100%" }} />
            </div>
          </div>
          <p className="text-xs leading-relaxed text-white/65">
            Modelo {p.modelVersion} sobre los datos de muestra del reto. El plan reubica y mitiga las viviendas que lo
            necesitan e incluye las visitas técnicas. No actuar es reponer cada vivienda en riesgo crítico o alto: es
            un techo, no una predicción.
          </p>
        </div>
      </div>
    </section>
  );
}

function ComoFunciona({ datos }: { datos: DatosLanding }) {
  const { mapa, conteos, planes } = datos;
  const primera = mapa?.resumen[0];
  const planPrimera = planes.find((p) => p.id_zona === primera?.id);
  const totalNivel = conteos
    ? conteos.porNivel.critico + conteos.porNivel.alto + conteos.porNivel.medio + conteos.porNivel.bajo
    : 0;

  const pasos: PasoRecorrido[] = [
    {
      titulo: "Juntamos lo que ya existe",
      contenido: (
        <>
          <p>
            El mapa de amenaza por inundación, deslizamiento e incendio; el material y el estado de cada vivienda;
            quién vive en ella, con atención a menores de cinco años, adultos mayores y personas con discapacidad; y
            el histórico de emergencias de la UNGRD.
          </p>
          {conteos && (
            <p className="mt-4 text-sm text-mute">
              En la muestra del reto: {conteos.zonas} zonas, {n(conteos.predios)} predios, {conteos.barrios} barrios y{" "}
              {n(conteos.personas)} personas.
            </p>
          )}
        </>
      ),
    },
    {
      titulo: "Calculamos un puntaje de 0 a 100 por predio",
      contenido: (
        <>
          <p>
            Riesgo es amenaza por vulnerabilidad por exposición, como lo define la Ley 1523 de 2012. Cada predio
            muestra los cuatro factores que más pesan en su puntaje: cualquiera puede revisar por qué quedó donde
            quedó.
          </p>
          {conteos && totalNivel > 0 && (
            <div className="mt-5">
              <div className="flex h-2.5 w-full" aria-hidden>
                {NIVELES.map((nv) => (
                  <span
                    key={nv.id}
                    style={{ width: `${(conteos.porNivel[nv.id] / totalNivel) * 100}%`, background: nv.color }}
                  />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-4">
                {NIVELES.map((nv) => (
                  <li key={nv.id} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: nv.color }} aria-hidden />
                    <span className="text-ink">{nv.label}</span>
                    <span className="cifra text-mute">{n(conteos.porNivel[nv.id])}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-mute">
                Crítico desde {conteos.cortes.critico} puntos, alto desde {conteos.cortes.alto} y medio desde{" "}
                {conteos.cortes.medio}.
              </p>
            </div>
          )}
        </>
      ),
    },
    {
      titulo: "Armamos el plan por zona",
      contenido: (
        <>
          <p>Para cada zona: qué medida le toca a cada predio, en qué orden se atiende y cuánto baja el riesgo.</p>
          {conteos && (
            <dl className="mt-5 grid grid-cols-2 border-l border-t border-hairline text-sm">
              {[
                { id: "reubicar", label: "Reubicar", nota: "ninguna obra baja el riesgo lo suficiente" },
                { id: "mitigar", label: "Mitigar", nota: "obras en la vivienda o el entorno" },
                { id: "vigilar", label: "Vigilar", nota: "seguimiento cada vez que llueve" },
                { id: "comunicar", label: "Comunicar", nota: "la familia sabe qué hacer" },
              ].map((m) => (
                <div key={m.id} className="flex flex-col border-b border-r border-hairline p-3">
                  <dt className="font-semibold text-ink">{m.label}</dt>
                  <dd className="order-first cifra font-display text-2xl leading-none text-ink">
                    {n(conteos.medidas[m.id as keyof typeof conteos.medidas])}
                  </dd>
                  <dd className="mt-0.5 text-xs leading-snug text-mute">{m.nota}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      ),
    },
    {
      titulo: "Las brigadas verifican en terreno",
      contenido: (
        <ul className="space-y-2.5">
          <li className="flex gap-2.5">
            <Icon name="format_list_numbered" size={20} className="mt-0.5 text-ink" />
            La cola de visitas llega en orden de prioridad, con las zonas críticas primero.
          </li>
          <li className="flex gap-2.5">
            <Icon name="checklist" size={20} className="mt-0.5 text-ink" />
            Un checklist distinto para inundación, deslizamiento o incendio.
          </li>
          <li className="flex gap-2.5">
            <Icon name="smartphone" size={20} className="mt-0.5 text-ink" />
            Las notas y fotos se guardan en el teléfono mientras se llena la visita.
          </li>
          <li className="flex gap-2.5">
            <Icon name="visibility_off" size={20} className="mt-0.5 text-ink" />
            Campo no ve costos: su trabajo es revisar la casa, no el presupuesto.
          </li>
        </ul>
      ),
    },
    {
      titulo: "Cada familia sabe qué hacer",
      contenido: (
        <p>
          Sin registro y sin dar su nombre, cualquier persona consulta su barrio y recibe el nivel de riesgo de su zona,
          tres acciones concretas y las líneas oficiales verificadas. Nunca ve datos de sus vecinos.
        </p>
      ),
    },
  ];

  return (
    <section id="como-funciona" className="scroll-mt-16 py-20 lg:py-28" aria-labelledby="como-titulo">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="lp-aparece grid items-end gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <div>
            <Titulo id="como-titulo">De los datos a la puerta de cada casa.</Titulo>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-body">
              Cinco pasos, un mismo plan. El equipo de gestión del riesgo decide con números, las brigadas saben a qué
              casa ir y las familias reciben instrucciones claras. Baja para recorrerlo.
            </p>
          </div>
          <VideoBloque />
        </div>

        <div className="mt-12 lg:mt-4">
          {mapa && mapa.zonas.length > 0 ? (
            <Recorrido
              mapa={mapa}
              pasos={pasos}
              tarjetaFamilia={{
                zona: primera?.nombre ?? "",
                nivel: primera?.nivel ?? "Crítico",
                acciones: accionesPreparacion(planPrimera?.tipo_amenaza ?? primera?.tipo ?? "").slice(0, 2),
              }}
            />
          ) : (
            <ol className="mt-10 space-y-10">
              {pasos.map((p, i) => (
                <li key={p.titulo} className="max-w-xl">
                  <h3 className="font-display text-2xl text-ink">
                    {i + 1}. {p.titulo}
                  </h3>
                  <div className="mt-3 text-[15px] leading-relaxed text-body">{p.contenido}</div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

const PERFILES = [
  {
    id: "ciudadania" as const,
    icono: "home",
    noVe: "No ve predios, costos ni datos de vecinos.",
    captura: "/landing/familias.webp",
    alt: "Vista de familias en el celular: mapa de Barranquilla con las zonas de amenaza",
    href: "/app?vista=mapa",
    cta: "Ver el mapa de zonas",
  },
  {
    id: "campo" as const,
    icono: "assignment_turned_in",
    noVe: "No ve costos. Entra con el código de su entidad.",
    captura: "/landing/campo.webp",
    alt: "Vista de campo en el celular: alerta de la zona prioritaria y cola de predios por visitar",
    href: "/app",
    cta: "Entrar a Campo",
  },
  {
    id: "monitoreo" as const,
    icono: "map",
    noVe: "Ve el plan completo. Entra con código institucional.",
    captura: "/landing/monitoreo.webp",
    alt: "Vista de monitoreo en el celular: zonas del plan con puntaje, costo del plan y costo de no actuar",
    href: "/app",
    cta: "Entrar a Monitoreo",
  },
];

function ParaQuien() {
  return (
    <section id="para-quien" className="scroll-mt-16 border-y border-hairline bg-canvas py-20 lg:py-28" aria-labelledby="quien-titulo">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="lp-aparece max-w-2xl">
          <Titulo id="quien-titulo">Una sola herramienta. Cada quien ve lo que le toca.</Titulo>
          <p className="mt-5 text-[17px] leading-relaxed text-body">
            Las tres vistas comparten el mismo plan, pero cada una muestra solo lo necesario para su trabajo.
          </p>
        </div>
        <div className="mt-14 grid gap-px border border-hairline bg-hairline md:grid-cols-3">
          {PERFILES.map((p) => {
            const card = LANDING_ROLE_CARDS[p.id];
            return (
              <article key={p.id} className="flex flex-col bg-canvas p-6 lg:p-8">
                <div className="lp-captura overflow-hidden border border-hairline bg-canvas-soft px-6 pt-6">
                  <Image
                    src={p.captura}
                    alt={p.alt}
                    width={780}
                    height={1560}
                    sizes="(min-width: 1024px) 300px, (min-width: 768px) 28vw, 80vw"
                    className="aspect-[4/5] w-full border border-b-0 border-hairline-strong object-cover object-top"
                  />
                </div>
                <h3 className="mt-7 flex items-center gap-2.5 font-display text-2xl text-ink">
                  <Icon name={p.icono} size={24} className="text-ink" />
                  {card.titulo}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-body">{card.quienEs}.</p>
                <ul className="mt-6 space-y-2.5 border-t border-hairline pt-5 text-sm text-body">
                  {card.incluye.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Icon name="check" size={18} className="text-positive" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 flex gap-2 text-sm text-mute">
                  <Icon name="visibility_off" size={18} />
                  {p.noVe}
                </p>
                <div className="mt-auto pt-7">
                  <Button asChild variant={p.id === "ciudadania" ? "default" : "outline"} className="w-full">
                    <a href={p.href}>
                      {p.id !== "ciudadania" && <Icon name="lock" size={16} />}
                      {p.cta}
                    </a>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const COMPROMISOS = [
  {
    icono: "person_off",
    titulo: "Consulta anónima",
    texto: "Para ver el riesgo de tu barrio no pedimos nombre, dirección ni registro.",
  },
  {
    icono: "lock",
    titulo: "Tu cédula no viaja",
    texto: "En esta versión la cédula se revisa en tu propio navegador: no se envía ni se guarda.",
  },
  {
    icono: "dns",
    titulo: "IA sin nube ajena",
    texto:
      "QVAC corre en servidores propios y, en la siguiente fase, en el teléfono de la brigada. Ningún dato de hogares pasa por servicios de IA en la nube.",
  },
  {
    icono: "group",
    titulo: "Cada rol ve lo suyo",
    texto:
      "Las familias no ven predios ni vecinos; las brigadas no ven costos. Solo monitoreo, con código institucional, ve el plan completo.",
  },
  {
    icono: "no_photography",
    titulo: "Fotos sin rostros",
    texto: "La evidencia de cada visita se toma sin rostros ni documentos de identidad.",
  },
  {
    icono: "verified",
    titulo: "Canales verificados",
    texto: "Solo recomendamos líneas oficiales leídas en las páginas de cada entidad.",
  },
];

function Privacidad() {
  return (
    <section id="privacidad" className="scroll-mt-16 py-20 lg:py-28" aria-labelledby="privacidad-titulo">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="lp-aparece grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
          <Titulo id="privacidad-titulo">Los datos de los hogares se quedan en el territorio.</Titulo>
          <p className="text-[17px] leading-relaxed text-body lg:pt-2">
            Trabajamos con información sensible de familias vulnerables. Por eso la privacidad no es un ajuste: está
            en cómo está hecha la app, conforme a la Ley 1581 de 2012.
          </p>
        </div>
        <ul className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {COMPROMISOS.map((c) => (
            <li key={c.titulo} className="border-t border-ink pt-5">
              <Icon name={c.icono} size={24} className="text-ink" />
              <h3 className="mt-4 text-lg font-semibold text-ink">{c.titulo}</h3>
              <p className="mt-2 text-sm leading-relaxed text-body">{c.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PREGUNTAS: { q: string; a: React.ReactNode }[] = [
  {
    q: "¿Esto reemplaza a la oficina de gestión del riesgo?",
    a: "No. Es una herramienta para su equipo: ordena la información, propone un plan y lo explica. Las decisiones siguen siendo de las personas responsables.",
  },
  {
    q: "¿Los datos del mapa son reales?",
    a: "El prototipo usa los datos de muestra del reto, que son sintéticos, y el histórico real de emergencias de la UNGRD en Atlántico. Con datos oficiales de planeación, catastro, IDEAM e IGAC, el mismo proceso se vuelve a calcular sin cambiar la app.",
  },
  {
    q: "¿Cómo se calcula el puntaje de cada predio?",
    a: "Riesgo es amenaza por vulnerabilidad por exposición. La vulnerabilidad combina la parte física (material, estado, informalidad, eventos previos) y la social (Sisbén, título de propiedad y personas vulnerables en el hogar). Cada predio muestra sus cuatro factores principales.",
  },
  {
    q: "¿Se actualiza cuando llueve?",
    a: "Sí, de forma periódica: una tarea programada relee la lluvia de cada zona y vuelve a calcular. No es una predicción satelital en vivo, y lo decimos así para no prometer de más.",
  },
  {
    q: "¿Qué hace QVAC y por qué IA local?",
    a: "QVAC explica el riesgo y el plan en lenguaje claro para cada persona: al equipo técnico qué prevenir, a la brigada qué revisar y a la familia qué hacer. Es local porque los datos de hogares vulnerables no deben salir a servicios de IA en la nube.",
  },
  {
    q: "¿Funciona en el celular?",
    a: "Sí. Es una app web que se puede instalar en la pantalla de inicio. La visita de campo se guarda en el teléfono mientras se llena.",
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
    <section id="preguntas" className="scroll-mt-16 border-t border-hairline bg-canvas py-20 lg:py-28" aria-labelledby="preguntas-titulo">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-8">
        <div className="lp-aparece">
          <Titulo id="preguntas-titulo">Preguntas frecuentes</Titulo>
          <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-body">
            Lo que suelen preguntar las familias, las brigadas y los equipos técnicos.
          </p>
        </div>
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
      </div>
    </section>
  );
}

function Cierre() {
  return (
    <section className="py-20 lg:py-28" aria-labelledby="cierre-titulo">
      <div className="lp-aparece mx-auto max-w-6xl px-5 lg:px-8">
        <h2
          id="cierre-titulo"
          className="max-w-4xl font-display text-5xl leading-[0.98] tracking-[-0.04em] text-ink sm:text-7xl"
        >
          Las lluvias van a volver. Que el plan llegue primero.
        </h2>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <a href="#consulta">Consultar mi barrio</a>
          </Button>
          <Button asChild variant="outline" size="lg" className="bg-transparent">
            <a href="/app">Abrir la app</a>
          </Button>
        </div>
      </div>
    </section>
  );
}

function Pie() {
  return (
    <footer className="border-t border-hairline bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[minmax(0,5fr)_repeat(3,minmax(0,2fr))] lg:px-8">
        <div>
          <Marca />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-body">
            Plan de prevención del riesgo para Barranquilla, con IA local QVAC.
          </p>
        </div>
        <nav aria-label="Secciones de la página">
          <p className="text-sm font-semibold text-ink">La propuesta</p>
          <ul className="mt-3 space-y-2 text-sm text-body">
            {SECCIONES.map((s) => (
              <li key={s.href}>
                <a href={s.href} className="hover:text-ink hover:underline">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Entrar a la app">
          <p className="text-sm font-semibold text-ink">La app</p>
          <ul className="mt-3 space-y-2 text-sm text-body">
            <li>
              <a href="#consulta" className="hover:text-ink hover:underline">
                Consultar mi barrio
              </a>
            </li>
            <li>
              <a href="/app?vista=mapa" className="hover:text-ink hover:underline">
                Mapa de zonas
              </a>
            </li>
            <li>
              <a href="/app" className="hover:text-ink hover:underline">
                Acceso institucional
              </a>
            </li>
          </ul>
        </nav>
        <div>
          <p className="text-sm font-semibold text-ink">En una emergencia</p>
          <ul className="mt-3 space-y-2 text-sm text-body">
            <li>
              <a href="tel:123" className="font-semibold text-negative-deep hover:underline">
                Línea 123
              </a>
            </li>
            <li>
              <a href="tel:144" className="hover:text-ink hover:underline">
                Defensa Civil, 144
              </a>
            </li>
            <li>
              <a href="tel:119" className="hover:text-ink hover:underline">
                Bomberos, 119
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-hairline">
        <p className="mx-auto max-w-6xl px-5 py-6 text-xs leading-relaxed text-mute lg:px-8">
          Prototipo del Tether Caribe Hack 2026 con Territorios Inteligentes. Datos de muestra del reto; histórico de
          emergencias de la UNGRD en datos.gov.co. Datos personales protegidos por la Ley 1581 de 2012.
        </p>
      </div>
    </footer>
  );
}

export function Landing({ datos }: { datos: DatosLanding }) {
  return (
    <div className="min-h-dvh bg-canvas-soft text-ink">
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
        <ConsultaYChat planes={datos.planes} barrios={datos.barrios} />
        <Privacidad />
        <Preguntas />
        <Cierre />
      </main>
      <Pie />
    </div>
  );
}
