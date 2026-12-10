"use client";

import { useState } from "react";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { formatCop, levelLabel } from "@/lib/format";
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
          ? `QVAC Fabric fallback${data.truncada ? " · incompleta" : ""}`
          : data.source === "qvac-fabric"
            ? `QVAC Fabric${data.truncada ? " · respuesta incompleta, vuelve a consultar" : ""}`
            : "Respaldo local (sin IA)",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al consultar QVAC");
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="flex h-full flex-col gap-3 overflow-auto border-l border-stone-200 bg-white p-4 text-stone-900">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-800">
          {def.label}
        </p>
        <h2 className="mt-1 font-serif text-xl leading-tight text-stone-900">
          {selection
            ? selection.kind === "zona" || !def.canSeeInmuebles
              ? `Zona ${selection.id_zona}`
              : `Inmueble ${selection.id_inmueble}`
            : "Selecciona en el mapa"}
        </h2>
        <p className="mt-1 text-xs text-stone-500">{def.who}</p>
      </div>

      {!selection && (
        <p className="text-sm text-stone-600">{def.mission}. Elige un polígono en el mapa.</p>
      )}

      {plan && (
        <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            {role === "ciudadania" ? "Tu zona" : "Resumen de zona"}
          </p>
          <div>
            <span className="text-stone-500">Riesgo / hogares</span>
            <p className="font-medium">
              Promedio {plan.puntaje_promedio}
              {def.canSeeVulnerableDetail
                ? ` · ${plan.n_criticos} críticos · ${plan.n_hogares} hogares · ${plan.n_personas} personas`
                : ` · zona con ${plan.n_hogares} hogares expuestos`}
            </p>
          </div>
          <div>
            <span className="text-stone-500">
              {role === "ciudadania" ? "Qué está haciendo la autoridad" : "Medida + orden"}
            </span>
            <p className="font-medium capitalize">
              {role === "ciudadania"
                ? plan.medida
                : `#${plan.orden} · ${plan.medida}`}{" "}
              · {plan.tipo_amenaza.replace("_", " ")}
            </p>
          </div>
          {def.canSeeCosts && (
            <div>
              <span className="text-stone-500">Costo de oportunidad</span>
              <p className="font-medium">
                Estimado {formatCop(plan.costo_oportunidad_estimado_cop)}
              </p>
              <p className="text-xs text-stone-500">
                Mitigar {formatCop(plan.costo_mitigar_cop)} · Reubicar{" "}
                {formatCop(plan.costo_reubicar_cop)}
              </p>
            </div>
          )}
          {def.canSeeCosts && plan.meta_reduccion_criticos > 0 && (
            <p className="text-xs text-teal-800">
              Meta: {plan.meta_reduccion_criticos} críticos bajarían de nivel si se
              ejecuta el plan.
            </p>
          )}
        </div>
      )}

      {inm && def.canSeeInmuebles && (
        <div className="rounded-lg border border-stone-200 p-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Inmueble
          </p>
          <p className="font-medium">
            {levelLabel(inm.nivel)} · {inm.puntaje} pts · rank #{inm.rank}
          </p>
          <p className="text-stone-600">
            {inm.barrio} · {inm.localidad}
          </p>
          {def.canSeeVulnerableDetail && (
            <>
              <p className="text-xs text-stone-500">
                Vulnerables: {inm.menores_5} menores · {inm.adultos_mayores} mayores ·{" "}
                {inm.personas_discapacidad} discapacidad
              </p>
              <p className="text-xs text-stone-500">Factores: {inm.factores_top}</p>
            </>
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

      <button
        type="button"
        disabled={!selection || loading}
        onClick={askQvac}
        className="rounded-lg bg-teal-800 px-3 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {loading ? "Consultando QVAC…" : def.qvacCta}
      </button>

      <button
        type="button"
        disabled={!selection}
        onClick={bajarPdf}
        className="rounded-lg border border-teal-800 px-3 py-2 text-sm font-semibold text-teal-800 disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-400"
      >
        Descargar PDF
      </button>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {advice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-stone-800">
          <MarkdownMessage>{advice}</MarkdownMessage>
          {source && <p className="mt-2 text-[10px] uppercase tracking-wide text-teal-700">{source}</p>}
        </div>
      )}
    </aside>
  );
}
