"use client";

import { useState } from "react";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { factoresLegibles, formatCop, levelColor, levelLabel, nombreAmenaza } from "@/lib/format";
import { ROLES, type AppRole } from "@/lib/roles";
import { checklistPara, visitaParaQvac, type VisitaLocal } from "@/lib/visitas";
import type { FiltroCampo } from "@/lib/campoFiltros";
import { VisitaCampo } from "./VisitaCampo";
import { ColaVisitas } from "./ColaVisitas";
import { PlanInmuebleCard } from "./PlanInmuebleCard";
import { FamiliasPanel } from "./FamiliasPanel";
import { MonitoreoPanel } from "./MonitoreoPanel";
import { MarkdownMessage } from "./MarkdownMessage";
import { descargarPdf } from "@/lib/descargarPdf";
import { Icon } from "./Icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function RiskPanel({
  role,
  selection,
  inmuebles = [],
  planByZona = {},
  campoFiltro = "sin_visita",
  onCampoFiltroChange,
  onSelect,
  onVisitaChange,
}: {
  role: AppRole;
  selection: SelectionContext | null;
  inmuebles?: RiesgoInmueble[];
  planByZona?: Record<string, PlanZona>;
  campoFiltro?: FiltroCampo;
  onCampoFiltroChange?: (f: FiltroCampo) => void;
  onSelect?: (s: SelectionContext) => void;
  /** Avisa cuando la visita guardada cambia (la cola de campo relee los estados). */
  onVisitaChange?: (v: VisitaLocal) => void;
}) {
  const def = ROLES[role];
  const [advice, setAdvice] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [visita, setVisita] = useState<VisitaLocal | null>(null);

  const plan = selection?.plan;
  const inm = selection?.inmueble;

  async function bajarPdf() {
    if (!selection) return;
    setError("");
    // Plantilla con datos del modelo: no pasa por QVAC. Ciudadanía: ficha de familia (solo agregados de la zona).
    const tipo = role === "ciudadania" ? "familia" : inm && def.canSeeInmuebles ? "inmueble" : "zona";
    try {
      await descargarPdf({
        tipo, actor: def.qvacActor, id_zona: selection.id_zona,
        id_inmueble: tipo === "inmueble" ? inm?.id_inmueble : undefined,
        visita: tipo === "inmueble" && role === "campo" && inm && visita
          ? visitaParaQvac(visita, checklistPara(inm.tipo_amenaza)) : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar el PDF");
    }
  }

  async function askQvac() {
    if (!selection) return;
    setLoading(true);
    setError("");
    setAdvice("");
    setSource("");
    try {
      // El servidor arma el contexto (score, plan, worker) y aplica la privacidad por rol:
      // aquí solo se dice qué zona o inmueble se consulta.
      const res = await fetch("/api/qvac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actor: def.qvacActor,
          id_zona: selection.id_zona,
          id_inmueble: def.canSeeInmuebles ? selection.id_inmueble : undefined,
          visita:
            role === "campo" && inm && visita
              ? visitaParaQvac(visita, checklistPara(inm.tipo_amenaza))
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error QVAC");
      setAdvice(data.message || "");
      setSource(
        data.source === "qvac-fabric-fallback"
          ? `QVAC Fabric fallback${data.truncada ? ", incompleta" : ""}`
          : data.source === "qvac-fabric"
            ? `QVAC Fabric${data.truncada ? ", respuesta incompleta, vuelve a consultar" : ""}`
            : "Respaldo local (sin IA)",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      setLoading(false);
    }
  }

  const titulo = selection
    ? selection.kind === "zona" || !def.canSeeInmuebles
      ? `Zona ${selection.id_zona}`
      : selection.id_inmueble
    : "Selecciona en el mapa";

  return (
    <aside className="flex h-full flex-col gap-5 overflow-auto bg-canvas p-5 text-ink" aria-label={`Ficha: ${titulo}`}>
      <div>
        <p className="text-xs text-mute">
          {selection && selection.kind !== "zona" && def.canSeeInmuebles ? "Inmueble" : def.label}
        </p>
        <h2
          className={
            selection && selection.kind !== "zona" && def.canSeeInmuebles
              ? "id-mono mt-0.5 text-2xl font-medium leading-tight text-ink"
              : "mt-0.5 font-display text-2xl leading-tight text-ink"
          }
        >
          {titulo}
        </h2>
        <p className="mt-0.5 text-xs text-mute">{def.who}</p>
      </div>

      {!selection && <p className="text-sm text-body">{def.mission}. Elige un polígono en el mapa.</p>}

      {inm && def.canSeeInmuebles && (
        <div className="border border-hairline">
          <div className="flex items-center justify-between gap-3 border-b border-hairline px-3.5 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span className="size-2.5 rounded-full" style={{ background: levelColor(inm.nivel) }} aria-hidden />
              {levelLabel(inm.nivel)}
            </p>
            <p className="flex items-baseline gap-1">
              <span className="cifra font-display text-2xl leading-none text-ink">{inm.puntaje}</span>
              <span className="text-xs text-mute">pts, puesto {inm.rank}</span>
            </p>
          </div>
          <dl className="divide-y divide-hairline text-[13px]">
            <div className="flex justify-between gap-4 px-3.5 py-2">
              <dt className="text-mute">Ubicación</dt>
              <dd className="text-right font-medium text-ink">
                {inm.barrio}, {inm.localidad}
              </dd>
            </div>
            {def.canSeeVulnerableDetail && (
              <>
                <div className="flex justify-between gap-4 px-3.5 py-2">
                  <dt className="text-mute">Vulnerables</dt>
                  <dd className="cifra text-right font-medium text-ink">
                    {inm.menores_5} menores, {inm.adultos_mayores} mayores, {inm.personas_discapacidad} con discapacidad
                  </dd>
                </div>
                <div className="px-3.5 py-2">
                  <dt className="text-mute">Lo que más sube el puntaje</dt>
                  <dd className="mt-1.5">
                    <ul className="space-y-1">
                      {factoresLegibles(inm.factores_top).map((f) => (
                        <li key={f.texto} className="flex justify-between gap-4">
                          <span className="font-medium text-ink">{f.texto}</span>
                          {f.puntos && <span className="cifra shrink-0 text-mute">{f.puntos} pts</span>}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>
      )}

      {plan && (
        <div>
          <h3 className="text-sm font-semibold text-ink">{role === "ciudadania" ? "Tu zona" : "Resumen de zona"}</h3>
          <dl className="mt-2 divide-y divide-hairline border border-hairline text-[13px]">
            <div className="flex justify-between gap-4 px-3.5 py-2">
              <dt className="shrink-0 text-mute">Riesgo y hogares</dt>
              <dd className="cifra text-right font-medium text-ink">
                Promedio {plan.puntaje_promedio}
                {def.canSeeVulnerableDetail
                  ? `, ${plan.n_criticos} críticos, ${plan.n_hogares} hogares, ${plan.n_personas} personas`
                  : `, ${plan.n_hogares} hogares expuestos`}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-3.5 py-2">
              <dt className="shrink-0 text-mute">
                {role === "ciudadania" ? "Qué hace la autoridad" : "Medida y orden"}
              </dt>
              <dd className="text-right font-medium text-ink">
                {role === "ciudadania" ? plan.medida : `${plan.medida}, prioridad ${plan.orden}`} (
                {nombreAmenaza(plan.tipo_amenaza)})
              </dd>
            </div>
            {def.canSeeCosts && (
              <div className="flex justify-between gap-4 px-3.5 py-2">
                <dt className="shrink-0 text-mute">Costo de oportunidad</dt>
                <dd className="text-right">
                  <span className="cifra font-medium text-ink">{formatCop(plan.costo_oportunidad_estimado_cop)}</span>
                  <span className="cifra block text-xs text-mute">
                    Mitigar {formatCop(plan.costo_mitigar_cop)}, reubicar {formatCop(plan.costo_reubicar_cop)}
                  </span>
                </dd>
              </div>
            )}
          </dl>
          {def.canSeeCosts && plan.meta_reduccion_criticos > 0 && (
            <p className="mt-2 text-xs text-body">
              Meta: {plan.meta_reduccion_criticos} críticos bajarían de nivel si se ejecuta el plan.
            </p>
          )}
        </div>
      )}

      {role === "ciudadania" && plan && <FamiliasPanel plan={plan} />}

      {role === "monitoreo" && !selection && onSelect && (
        <MonitoreoPanel planes={Object.values(planByZona)} onSelect={onSelect} />
      )}

      {inm && def.canSeeInmuebles && <PlanInmuebleCard idInmueble={inm.id_inmueble} mostrarCostos={def.canSeeCosts} />}

      {role === "campo" && inm && (
        <VisitaCampo
          idInmueble={inm.id_inmueble}
          tipoAmenaza={inm.tipo_amenaza}
          onChange={(v) => {
            setVisita(v);
            onVisitaChange?.(v);
          }}
        />
      )}

      {role === "campo" && !inm && onSelect && (
        <ColaVisitas
          inmuebles={inmuebles}
          planByZona={planByZona}
          filtro={campoFiltro}
          onFiltroChange={onCampoFiltroChange}
          onSelect={onSelect}
        />
      )}

      <div className="flex flex-col gap-2 border-t border-hairline pt-5">
        <Button disabled={!selection || loading} onClick={askQvac} size="lg">
          <Icon name="neurology" size={20} />
          {loading ? "Consultando QVAC…" : def.qvacCta}
        </Button>
        <Button variant="outline" disabled={!selection} onClick={bajarPdf}>
          <Icon name="picture_as_pdf" size={18} />
          Descargar PDF
        </Button>
      </div>

      {loading && (
        <div className="space-y-2" role="status" aria-label="Consultando QVAC">
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-negative-deep">
          <Icon name="error" size={18} />
          {error}
        </p>
      )}
      {advice && (
        <div className="border-l-[3px] border-primary pl-3.5 text-ink">
          <MarkdownMessage>{advice}</MarkdownMessage>
          {source && <p className="mt-2 text-xs text-mute">Fuente: {source}</p>}
        </div>
      )}
    </aside>
  );
}
