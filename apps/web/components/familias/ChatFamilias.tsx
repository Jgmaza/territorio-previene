"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { mayuscula, nombreAmenaza } from "@/lib/format";
import type { NivelZonaCiudadano } from "@/lib/familiasView";
import {
  etiquetaLugarZona,
  normalizarCedula,
  sugerenciasSeguimiento,
  type VinculoCiudadano,
} from "@/lib/ciudadano";

export interface SenalLluviaCiudadana {
  estado: string;
  mm_1h_max: number | null;
  umbral_mm_h: number | null;
  retraso_horas: number | null;
  tiempo_real: boolean;
}

export interface ZonaCiudadana {
  id_zona: string;
  tipo_amenaza: string;
  medida: string;
  orden: number;
  nivel: NivelZonaCiudadano;
  barrios: string[];
  lluvia: SenalLluviaCiudadana | null;
}

interface MensajeChat {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: string;
}

const NIVEL_STYLE: Record<NivelZonaCiudadano, { punto: string; label: string }> = {
  alto: { punto: "bg-riesgo-critico", label: "Riesgo alto en tu zona" },
  medio: { punto: "bg-riesgo-medio", label: "Riesgo medio: toma precauciones" },
  bajo: { punto: "bg-riesgo-bajo", label: "Riesgo bajo: en seguimiento" },
};

const PASOS_DIAGNOSTICO = [
  "Cargando contexto agregado de tu zona (Ley 1581)",
  "Revisando amenaza, plan preventivo y canales verificados",
  "Preparando orientación con QVAC IA local",
] as const;

function textoFuente(source?: string): string {
  if (source === "qvac-fabric-fallback") return "QVAC Fabric (fallback equipo)";
  if (source === "qvac-fabric") return "QVAC Fabric";
  return "Respaldo local";
}

export function ChatFamilias({
  zonas,
  barrios,
  zonaInicialId,
  lugarInicial,
  vinculoInicial,
}: {
  zonas: ZonaCiudadana[];
  barrios: { barrio: string; id_zona: string }[];
  zonaInicialId?: string;
  lugarInicial?: string;
  vinculoInicial?: VinculoCiudadano;
}) {
  const zonaPorId = useMemo(() => new Map(zonas.map((z) => [z.id_zona, z])), [zonas]);
  const inicial = zonaInicialId ? (zonaPorId.get(zonaInicialId) ?? null) : null;

  const [zonaActiva, setZonaActiva] = useState<ZonaCiudadana | null>(inicial);
  const [lugarActivo, setLugarActivo] = useState<string>(
    inicial ? lugarInicial || etiquetaLugarZona(inicial.id_zona, barrios) : "",
  );
  const [, setVinculoActivo] = useState<VinculoCiudadano | null>(
    inicial ? (vinculoInicial ?? "barrio") : null,
  );
  const [mostrarConsulta, setMostrarConsulta] = useState<boolean>(!inicial);

  const [barrio, setBarrio] = useState("");
  const [cedula, setCedula] = useState("");
  const [errorForm, setErrorForm] = useState("");
  const [validando, setValidando] = useState(false);

  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cargandoInicial, setCargandoInicial] = useState<boolean>(Boolean(inicial));
  const [pasoCarga, setPasoCarga] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [question, setQuestion] = useState("");
  const [errorChat, setErrorChat] = useState("");

  const finChatRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cargarOrientacionInicial = useCallback(async (zona: ZonaCiudadana) => {
    abortRef.current?.abort();
    const ctl = new AbortController();
    abortRef.current = ctl;

    setMensajes([]);
    setErrorChat("");
    setCargandoInicial(true);
    setPasoCarga(0);

    const t0 = Date.now();
    try {
      const res = await fetch("/api/qvac", {
        method: "POST",
        signal: ctl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: "familias",
          id_zona: zona.id_zona,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error QVAC");

      const dt = Date.now() - t0;
      if (dt < 500) await new Promise((r) => setTimeout(r, 500 - dt));
      if (ctl.signal.aborted) return;

      setMensajes([
        {
          id: `init-${zona.id_zona}-${Date.now()}`,
          role: "assistant",
          content: String(data.message || ""),
          source: String(data.source || "fallback-local"),
        },
      ]);
    } catch (e) {
      if (ctl.signal.aborted) return;
      setErrorChat(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      if (!ctl.signal.aborted) setCargandoInicial(false);
    }
  }, []);

  useEffect(() => {
    if (!cargandoInicial) return;
    const t1 = setTimeout(() => setPasoCarga(1), 400);
    const t2 = setTimeout(() => setPasoCarga(2), 950);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [cargandoInicial]);

  useEffect(() => {
    if (inicial) void cargarOrientacionInicial(inicial);
    return () => abortRef.current?.abort();
  }, [inicial, cargarOrientacionInicial]);

  useEffect(() => {
    if (mensajes.length <= 1) return;
    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    finChatRef.current?.scrollIntoView({ behavior: reducir ? "auto" : "smooth", block: "end" });
  }, [mensajes.length, loading]);

  async function consultarZona(e: React.FormEvent) {
    e.preventDefault();
    const rawCedula = cedula.trim();
    if (rawCedula && !normalizarCedula(rawCedula)) {
      setErrorForm("La cédula debe tener entre 6 y 10 números, sin letras.");
      return;
    }
    if (!rawCedula && !barrio) {
      setErrorForm("Elige tu barrio de la lista o ingresa la cédula del propietario.");
      return;
    }

    setErrorForm("");
    setValidando(true);
    try {
      const res = await fetch("/api/ciudadano/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula: rawCedula || undefined,
          barrio: barrio || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorForm(data.error || "No pudimos validar la zona.");
        return;
      }

      const z = zonaPorId.get(String(data.id_zona));
      if (!z) {
        setErrorForm("Zona no disponible en este momento.");
        return;
      }

      setCedula("");
      setZonaActiva(z);
      const nuevoLugar = String(data.lugar || etiquetaLugarZona(z.id_zona, barrios));
      const nuevoVinculo = (data.vinculo as VinculoCiudadano) || "barrio";
      setLugarActivo(nuevoLugar);
      setVinculoActivo(nuevoVinculo);
      setMostrarConsulta(false);

      const params = new URLSearchParams({ zona: z.id_zona, lugar: nuevoLugar, vinculo: nuevoVinculo });
      window.history.replaceState(null, "", `/qvac?${params.toString()}`);

      void cargarOrientacionInicial(z);
    } catch {
      setErrorForm("Error de conexión al consultar. Intenta de nuevo.");
    } finally {
      setValidando(false);
    }
  }

  async function send(promptText?: string) {
    if (!zonaActiva || cargandoInicial || loading) return;
    const q = (promptText ?? question).trim();
    if (!q) return;

    const historial = mensajes.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setQuestion("");
    setErrorChat("");
    setMensajes((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: q }]);
    setLoading(true);

    try {
      const res = await fetch("/api/qvac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: "familias",
          id_zona: zonaActiva.id_zona,
          pregunta: q,
          historial,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error QVAC");

      setMensajes((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: String(data.message || ""),
          source: String(data.source || "fallback-local"),
        },
      ]);
    } catch (e) {
      setErrorChat(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      setLoading(false);
    }
  }

  const preguntasUsuario = useMemo(
    () => mensajes.filter((m) => m.role === "user").map((m) => m.content),
    [mensajes],
  );

  // Sugerencias de seguimiento desde el inicio: la medida de la zona y su amenaza, sin repetir lo ya preguntado.
  const chips = useMemo(
    () =>
      zonaActiva ? sugerenciasSeguimiento(zonaActiva.tipo_amenaza, preguntasUsuario, 3, zonaActiva.medida) : [],
    [zonaActiva, preguntasUsuario],
  );

  const style = zonaActiva ? NIVEL_STYLE[zonaActiva.nivel] : null;
  const verConsulta = !zonaActiva || mostrarConsulta;

  return (
    <div className="tema-bn flex min-h-dvh flex-col bg-canvas text-ink">
      <a
        href="#contenido"
        className="sr-only z-50 bg-ink px-4 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        Saltar al contenido
      </a>

      {/* Mismo encabezado sobrio de la landing pública, sin chrome de sesión institucional */}
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 lg:h-16 lg:px-8">
          <Link href="/" className="font-display text-lg tracking-tight text-ink">
            Territorio Previene
          </Link>
          <div className="flex items-center gap-2">
            {zonaActiva && !mostrarConsulta && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setMostrarConsulta(true)}>
                Cambiar zona
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href="/#consulta">
                <Icon name="arrow_back" size={16} />
                Volver a mi consulta
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="contenido" className="flex-1 py-6 lg:py-10">
        {!verConsulta && <h1 className="sr-only">Pregúntale a QVAC</h1>}
        <div className="mx-auto w-full max-w-3xl px-5 lg:px-8">
          {verConsulta ? (
            <div className="mx-auto max-w-md py-6 lg:py-10">
              <h1 className="font-display text-4xl leading-[1.05] tracking-[-0.02em] text-ink sm:text-5xl">
                Pregúntale a QVAC
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-body">Elige tu barrio para empezar la conversación.</p>

              <form onSubmit={consultarZona} className="mt-8 space-y-5" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="qvac-barrio" className="text-sm font-medium text-ink">
                    Barrio
                  </Label>
                  <Select
                    value={barrio}
                    onValueChange={(v) => {
                      setBarrio(v);
                      if (errorForm) setErrorForm("");
                    }}
                  >
                    <SelectTrigger id="qvac-barrio">
                      <SelectValue placeholder="Elige tu barrio" />
                    </SelectTrigger>
                    <SelectContent>
                      {barrios.map((b) => {
                        const tipo = zonaPorId.get(b.id_zona)?.tipo_amenaza;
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
                  <Label htmlFor="qvac-cedula" className="text-sm font-medium text-ink">
                    Cédula del propietario <span className="font-normal text-mute">(opcional)</span>
                  </Label>
                  <Input
                    id="qvac-cedula"
                    name="cedula"
                    inputMode="numeric"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={cedula}
                    onChange={(e) => {
                      setCedula(e.target.value);
                      if (errorForm) setErrorForm("");
                    }}
                    placeholder="Ej. 1043000000"
                    aria-describedby="qvac-cedula-ayuda"
                    className="h-12 text-[15px]"
                  />
                  <p id="qvac-cedula-ayuda" className="flex gap-1.5 text-xs leading-relaxed text-mute">
                    <Icon name="lock" size={14} className="mt-px" />
                    Tu cédula no se muestra ni se guarda en claro.
                  </p>
                </div>

                {errorForm && (
                  <p role="alert" className="flex items-center gap-1.5 text-sm text-negative-deep">
                    <Icon name="error" size={18} />
                    {errorForm}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button type="submit" size="lg" className="flex-1" disabled={validando}>
                    {validando ? "Consultando…" : "Consultar zona con QVAC"}
                  </Button>
                  {zonaActiva && (
                    <Button type="button" variant="outline" size="lg" onClick={() => setMostrarConsulta(false)}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </div>
          ) : (
            zonaActiva &&
            style && (
              <aside
                className="flex h-[calc(100dvh-10rem)] max-h-[820px] min-h-[520px] flex-col border border-hairline bg-canvas text-ink lg:h-[calc(100dvh-12rem)]"
                aria-label="Asistente QVAC"
              >
                <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center bg-ink text-white" aria-hidden>
                      <Icon name="neurology" size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-tight">QVAC IA</p>
                      <p className="flex items-center gap-1.5 text-xs text-mute">
                        <span className="live-dot size-1.5" aria-hidden />
                        En línea, IA local
                      </p>
                    </div>
                  </div>
                  <p
                    className="flex min-w-0 items-center gap-2 border border-hairline px-2.5 py-1.5 text-xs text-body"
                    title={style.label}
                  >
                    <span className={`size-2 shrink-0 rounded-full ${style.punto}`} aria-hidden />
                    <span className="truncate">{lugarActivo}</span>
                    <span className="sr-only">. {style.label}</span>
                  </p>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain px-5 py-5">
                  {cargandoInicial ? (
                    <div className="border border-hairline bg-canvas-soft p-5" role="status" aria-label="Preparando orientación de QVAC">
                      <p className="font-display text-xl text-ink">Preparando el diagnóstico de tu zona</p>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-body">
                        Consultando el modelo local para {lugarActivo} ({nombreAmenaza(zonaActiva.tipo_amenaza)}).
                      </p>
                      <progress
                        value={pasoCarga + 1}
                        max={PASOS_DIAGNOSTICO.length}
                        aria-label="Progreso de consulta QVAC"
                        className="mt-4 h-1 w-full appearance-none overflow-hidden bg-hairline [&::-moz-progress-bar]:bg-ink [&::-webkit-progress-bar]:bg-hairline [&::-webkit-progress-value]:bg-ink [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-500"
                      />
                      <ol className="mt-4 space-y-2 text-xs text-body">
                        {PASOS_DIAGNOSTICO.map((paso, idx) => (
                          <li
                            key={paso}
                            className={`flex items-center gap-2.5 ${idx > pasoCarga ? "text-mute opacity-50" : "text-ink"}`}
                          >
                            <span
                              className={`cifra flex size-4 shrink-0 items-center justify-center text-[10px] font-bold ${
                                idx < pasoCarga ? "bg-ink text-white" : "border border-ink text-ink"
                              }`}
                              aria-hidden
                            >
                              {idx < pasoCarga ? "✓" : idx + 1}
                            </span>
                            <span>{paso}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ) : (
                    <div role="log" aria-live="polite" className="space-y-4">
                      {mensajes.map((m) =>
                        m.role === "user" ? (
                          <div
                            key={m.id}
                            className="ml-auto w-fit max-w-[90%] bg-ink px-3.5 py-2.5 text-[13px] leading-relaxed text-white"
                          >
                            {m.content}
                          </div>
                        ) : (
                          <div key={m.id} className="border-l-[3px] border-primary pl-3.5 text-ink">
                            <MarkdownMessage>{m.content}</MarkdownMessage>
                            {m.source && <p className="mt-3 text-xs text-mute">Fuente: {textoFuente(m.source)}</p>}
                          </div>
                        ),
                      )}

                      {loading && (
                        <div className="space-y-2" role="status" aria-label="Consultando QVAC">
                          <Skeleton className="h-3 w-3/4" />
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      )}

                      {errorChat && (
                        <p
                          role="alert"
                          className="flex items-start gap-2 border-l-[3px] border-negative bg-canvas-soft px-3 py-2.5 text-xs text-negative-deep"
                        >
                          <Icon name="error" size={16} />
                          {errorChat}
                        </p>
                      )}

                      <div ref={finChatRef} />
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 border-t border-hairline px-5 py-3">
                  {chips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5" aria-label="Preguntas sugeridas" role="group">
                      {chips.map((chip) => (
                        <Button
                          key={chip}
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => send(chip)}
                          disabled={cargandoInicial || loading}
                          className="h-auto min-h-7 whitespace-normal py-1 text-left font-medium leading-snug text-body hover:text-ink"
                        >
                          {chip}
                        </Button>
                      ))}
                    </div>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send();
                    }}
                    className="flex items-center gap-2"
                  >
                    <Input
                      type="text"
                      name="pregunta"
                      value={question}
                      disabled={cargandoInicial}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
                      }}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Escribe tu pregunta sobre tu zona…"
                      aria-label="Tu pregunta para QVAC"
                    />
                    <Button
                      type="submit"
                      variant="ink"
                      size="icon"
                      disabled={cargandoInicial || loading}
                      aria-label="Enviar pregunta"
                    >
                      <Icon name="arrow_upward" size={20} />
                    </Button>
                  </form>
                  <p className="text-[11px] leading-relaxed text-mute">
                    QVAC orienta, no decide. En una emergencia llama al{" "}
                    <strong className="font-semibold text-ink">123</strong>.
                  </p>
                </div>
              </aside>
            )
          )}
        </div>
      </main>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 text-sm text-body lg:flex-row lg:items-start lg:justify-between lg:px-8">
          <span className="font-display text-lg tracking-tight text-ink">Territorio Previene</span>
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
      </footer>
    </div>
  );
}
