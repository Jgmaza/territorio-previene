"use client";

import { useMemo, useState } from "react";
import { factoresLegibles, nombreAmenaza } from "@/lib/format";
import type { PlanZona, RiesgoInmueble } from "@/lib/types";
import { CANALES_OFICIALES_VERIFICADOS } from "@/lib/familiasView";
import type { EstadoLluvia } from "@/lib/lluviaView";
import { LluviaBadge } from "./LluviaBadge";
import { Icon } from "./Icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  contarFiltros,
  copCorto,
  costosZona,
  ETIQUETA_MEDIDA,
  filtrarPlanes,
  nivelZona,
  type AlertaL1,
  type FiltroPlan,
} from "@/lib/l1Ui";
import {
  detalleLluvia,
  etiquetaSenal,
  nivelSenal,
  type NivelSenal,
  type SenalZona,
  type SenalesTerritorio,
} from "@/lib/senales";

/* ------------------------------------------------------------------ */
/* Átomos                                                              */
/* ------------------------------------------------------------------ */

/** Nivel de riesgo: el punto lleva el color semántico del README UX; el texto va en tinta (contraste AA). */
export function NivelPill({ nivel }: { nivel: string }) {
  const critico = nivel === "Crítico" || nivel === "critica" || nivel === "Crítica";
  const alto = nivel === "Alto" || nivel === "alta";
  const punto = critico ? "bg-riesgo-critico" : alto ? "bg-riesgo-alto" : "bg-riesgo-medio";
  return (
    <Badge variant={critico ? "destructive" : "outline"} className="font-semibold">
      <span className={`size-1.5 shrink-0 rounded-full ${punto}`} aria-hidden />
      {nivel}
    </Badge>
  );
}

const TONO_SENAL: Record<NivelSenal, { variant: "destructive" | "warning" | "secondary"; punto: string }> = {
  alerta: { variant: "destructive", punto: "bg-riesgo-critico" },
  vigilancia: { variant: "warning", punto: "bg-warning-deep" },
  normal: { variant: "secondary", punto: "bg-positive" },
  sin_dato: { variant: "secondary", punto: "bg-mute-soft" },
};

/** Badge del estado de señales (lluvia vs umbral, incidentes) de una zona. */
export function SenalBadge({ senal }: { senal: SenalZona | undefined }) {
  const t = TONO_SENAL[nivelSenal(senal)];
  const detalle = detalleLluvia(senal);
  return (
    <Badge variant={t.variant} title={detalle ?? undefined}>
      <span className={`size-1.5 shrink-0 rounded-full ${t.punto}`} aria-hidden />
      {etiquetaSenal(senal)}
    </Badge>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex flex-col bg-canvas px-4 py-3.5">
      <dt className="text-xs text-body">{label}</dt>
      <dd className="cifra order-first font-display text-[28px] leading-tight text-ink">{value}</dd>
      <dd className="mt-0.5 text-xs text-mute">{hint}</dd>
    </div>
  );
}

function FiltroBoton({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={activo ? "ink" : "outline"}
      onClick={onClick}
      aria-pressed={activo}
      className="font-medium"
    >
      {children}
    </Button>
  );
}

/** Fila de dato en una ficha: etiqueta a la izquierda, valor a la derecha. */
function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3.5 py-2.5">
      <dt className="shrink-0 text-mute">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de zona (panel derecho desktop / ficha móvil)               */
/* ------------------------------------------------------------------ */

export function DetalleZona({
  plan,
  inmuebles,
  asignada,
  tieneAlerta,
  lluvia,
  onAsignar,
  onVerAlerta,
  senal,
  onPreguntarQvac,
}: {
  plan: PlanZona;
  inmuebles: RiesgoInmueble[];
  asignada: boolean;
  tieneAlerta: boolean;
  lluvia: EstadoLluvia;
  onAsignar: () => void;
  onVerAlerta: () => void;
  senal?: SenalZona;
  /** Abre QVAC (actor prevencion) con el contexto de esta zona. */
  onPreguntarQvac?: () => void;
}) {
  const c = costosZona(plan);
  const predios = useMemo(
    () =>
      inmuebles
        .filter((i) => i.id_zona === plan.id_zona)
        .sort((a, b) => b.puntaje - a.puntaje),
    [inmuebles, plan.id_zona],
  );
  const top = predios[0];
  const nivel = nivelZona(plan);

  return (
    <div className="flex flex-col gap-5 p-5 lg:p-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-mute">
            Predio prioritario de la zona <span className="id-mono font-medium text-ink">{plan.id_zona}</span>
          </p>
          <LluviaBadge estado={lluvia} />
        </div>
        <h2 className="id-mono mt-1.5 text-xl font-medium text-ink">{top?.id_inmueble ?? plan.id_zona}</h2>
        <p className="text-sm text-body">
          {top ? (
            <>
              {top.barrio}, {top.localidad}. Amenaza de {nombreAmenaza(plan.tipo_amenaza)}.
            </>
          ) : (
            <>
              Amenaza de {nombreAmenaza(plan.tipo_amenaza)}, {plan.n_inmuebles} predios.
            </>
          )}
        </p>
      </div>

      <div className="flex items-end justify-between gap-4 border-b border-hairline pb-5">
        <p className="flex items-baseline gap-1">
          <span className="cifra font-display text-[44px] leading-none text-ink">
            {Math.round(top?.puntaje ?? plan.puntaje_promedio)}
          </span>
          <span className="text-base text-mute">/ 100</span>
        </p>
        <div className="flex flex-col items-end gap-1">
          <NivelPill nivel={top?.nivel === "critico" ? "Crítico" : nivel} />
          <p className="text-xs text-mute">{plan.n_criticos} críticos en la zona</p>
        </div>
      </div>

      <dl className="divide-y divide-hairline border border-hairline text-[13px]">
        {top?.factores_top && (
          <div className="px-3.5 py-2.5">
            <dt className="text-mute">Lo que más sube el puntaje del predio</dt>
            <dd className="mt-1.5">
              <ul className="space-y-1">
                {factoresLegibles(top.factores_top).map((f) => (
                  <li key={f.texto} className="flex justify-between gap-4">
                    <span className="font-medium text-ink">{f.texto}</span>
                    {f.puntos && <span className="cifra shrink-0 text-mute">{f.puntos} pts</span>}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
        <Dato label="Personas / hogares">
          <span className="cifra">
            {plan.n_personas} / {plan.n_hogares}
          </span>
        </Dato>
        <Dato label="Medida del plan">
          {ETIQUETA_MEDIDA[plan.medida]}, prioridad {plan.orden}
        </Dato>
        <Dato label="Meta de reducción">{plan.meta_reduccion_criticos} críticos menos</Dato>
        <Dato label="Señal">
          <SenalBadge senal={senal} />
          {detalleLluvia(senal) && <p className="mt-1 text-xs font-normal text-mute">{detalleLluvia(senal)}</p>}
        </Dato>
      </dl>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-body">
          <span>Prevención frente a emergencia</span>
          <span>
            Ahorro estimado <strong className="cifra font-semibold text-ink">x{c.factor}</strong>
          </span>
        </div>
        <div className="flex h-2.5 overflow-hidden bg-hairline">
          <div className="h-full bg-ink-deep" style={{ width: `${c.pctPrevencion}%` }} />
        </div>
        <div className="flex justify-between text-xs">
          <span className="cifra font-medium text-ink">{copCorto(c.prevencionCop)} prevención</span>
          <span className="cifra font-medium text-negative-deep">{copCorto(c.emergenciaCop)} emergencia</span>
        </div>
      </div>

      <p className="line-clamp-3 text-xs leading-relaxed text-mute">{plan.justificacion}</p>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAsignar} disabled={asignada} className="flex-1">
            <Icon name={asignada ? "check" : "assignment_ind"} size={18} />
            {asignada ? "Asignada a Campo" : "Asignar a Campo"}
          </Button>
          <Button variant="outline" onClick={onVerAlerta} disabled={!tieneAlerta} className="flex-1">
            <Icon name="notifications" size={18} />
            Ver alerta
          </Button>
        </div>
        {onPreguntarQvac && (
          <Button variant="outline" onClick={onPreguntarQvac}>
            <Icon name="neurology" size={18} />
            Explicar esta zona con QVAC
          </Button>
        )}
      </div>
      {asignada && (
        <p className="text-xs text-mute">
          Asignación registrada en esta sesión. La brigada la verá en Mapa de campo cuando el backend esté conectado.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista Prevención: zonas del plan (tabla desktop, tarjetas móvil)     */
/* ------------------------------------------------------------------ */

export function L1PrevencionView({
  planes,
  selectedZonaId,
  asignadas,
  senales,
  onSelect,
}: {
  planes: PlanZona[];
  selectedZonaId?: string | null;
  asignadas: Set<string>;
  /** Señales del worker por zona (/api/senales); null mientras cargan o si no hay. */
  senales?: SenalesTerritorio | null;
  onSelect: (plan: PlanZona) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroPlan>("todos");
  const [query, setQuery] = useState("");
  const conteos = contarFiltros(planes);
  const filas = filtrarPlanes(planes, filtro, query);

  const FILTROS: { id: FiltroPlan; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "criticos", label: "Críticos" },
    { id: "mitigacion", label: "Mitigación" },
    { id: "vigilancia", label: "Vigilancia" },
  ];

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <div className="flex flex-col gap-3 border-b border-hairline px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-6">
        <div className="relative w-full lg:max-w-[300px]">
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar zona, amenaza o medida"
            aria-label="Buscar zona"
            className="h-9 pl-9"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Filtrar zonas">
          {FILTROS.map((f) => (
            <FiltroBoton key={f.id} activo={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.label}
              <span className="cifra opacity-70">{conteos[f.id]}</span>
            </FiltroBoton>
          ))}
        </div>
      </div>

      {/* Tabla desktop/tablet */}
      <div className="hidden min-h-0 flex-1 md:block">
        <Table regionLabel="Zonas del plan" className="min-w-[760px] text-[13px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-14 pl-4 text-right lg:pl-6" title="Orden de intervención del plan">
                Orden
              </TableHead>
              <TableHead>Zona</TableHead>
              <TableHead title="Nivel de la zona y puntaje promedio (ponderado-v1)">Nivel y puntaje</TableHead>
              <TableHead>Medida</TableHead>
              <TableHead className="text-right" title="Reubicar + mitigar + visitas">
                Costo plan
              </TableHead>
              <TableHead className="text-right" title="Críticos + altos × 135 M: techo, no predicción">
                No actuar
              </TableHead>
              <TableHead className="pr-4 lg:pr-6">Señal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((p) => {
              const activa = selectedZonaId === p.id_zona;
              return (
                <TableRow
                  key={p.id_zona}
                  onClick={() => onSelect(p)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(p);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={activa}
                  data-state={activa ? "selected" : undefined}
                  className={`l1-fila cursor-pointer ${activa ? "shadow-[inset_3px_0_0_var(--color-ink-deep)]" : ""}`}
                >
                  <TableCell className="cifra h-[58px] pl-4 text-right font-display text-base text-ink lg:pl-6">
                    {p.orden}
                  </TableCell>
                  <TableCell>
                    <p className="id-mono font-medium text-ink">{p.id_zona}</p>
                    <p className="text-xs text-mute">
                      {nombreAmenaza(p.tipo_amenaza)}
                      {asignadas.has(p.id_zona) && ", asignada a Campo"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <NivelPill nivel={nivelZona(p)} />
                    <p className="cifra mt-1 text-xs text-mute">
                      {p.puntaje_promedio.toLocaleString("es-CO")} pts, {p.n_criticos} críticos
                    </p>
                  </TableCell>
                  <TableCell className="font-medium text-ink">{ETIQUETA_MEDIDA[p.medida]}</TableCell>
                  <TableCell className="cifra text-right font-medium text-ink">
                    {copCorto(p.costo_plan_cop ?? costosZona(p).prevencionCop)}
                  </TableCell>
                  <TableCell className="cifra text-right font-medium text-negative-deep">
                    {p.costo_no_actuar_cop ? copCorto(p.costo_no_actuar_cop) : "—"}
                  </TableCell>
                  <TableCell className="pr-4 lg:pr-6">
                    {senales ? <SenalBadge senal={senales.zonas[p.id_zona]} /> : <span className="text-mute-soft">—</span>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!filas.length && (
          <p className="px-6 py-10 text-center text-sm text-mute">Ninguna zona coincide con la búsqueda o el filtro.</p>
        )}
      </div>

      {/* Tarjetas móvil */}
      <ul className="space-y-2 bg-canvas-soft p-4 md:hidden">
        {filas.map((p) => {
          const c = costosZona(p);
          const activa = selectedZonaId === p.id_zona;
          return (
            <li key={p.id_zona}>
              <button
                type="button"
                onClick={() => onSelect(p)}
                aria-pressed={activa}
                className={`w-full border bg-canvas px-4 py-3 text-left transition-colors ${
                  activa ? "border-ink shadow-[inset_3px_0_0_var(--color-ink-deep)]" : "border-hairline"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-baseline gap-2">
                      <span className="cifra font-display text-base text-mute">{p.orden}</span>
                      <span className="id-mono text-[15px] font-medium text-ink">{p.id_zona}</span>
                    </p>
                    <p className="text-xs text-mute">
                      {nombreAmenaza(p.tipo_amenaza)}, {ETIQUETA_MEDIDA[p.medida].toLowerCase()}
                    </p>
                  </div>
                  <NivelPill nivel={nivelZona(p)} />
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-hairline pt-2.5 text-xs">
                  <div>
                    <dt className="text-mute">Puntaje</dt>
                    <dd className="cifra font-semibold text-ink">{p.puntaje_promedio.toLocaleString("es-CO")}</dd>
                  </div>
                  <div>
                    <dt className="text-mute">Plan</dt>
                    <dd className="cifra font-semibold text-ink">{copCorto(p.costo_plan_cop ?? c.prevencionCop)}</dd>
                  </div>
                  <div>
                    <dt className="text-mute">No actuar</dt>
                    <dd className="cifra font-semibold text-negative-deep">
                      {p.costo_no_actuar_cop ? copCorto(p.costo_no_actuar_cop) : "—"}
                    </dd>
                  </div>
                </dl>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-mute">
                    {p.n_criticos} críticos, {p.n_hogares} hogares, {p.n_personas} personas
                  </p>
                  {senales && <SenalBadge senal={senales.zonas[p.id_zona]} />}
                </div>
              </button>
            </li>
          );
        })}
        {!filas.length && (
          <li className="py-10 text-center text-sm text-mute">Ninguna zona coincide con la búsqueda o el filtro.</li>
        )}
      </ul>

      <p className="mt-auto border-t border-hairline px-4 py-3 text-xs text-mute lg:px-6">
        Mostrando {filas.length} de {planes.length} zonas, en orden de prioridad del plan.
        {senales?.generado_en && (
          <>
            {" "}
            Lluvia IDEAM{" "}
            {senales.tiempo_real ? "en tiempo real." : `con ${Math.round(senales.retraso_horas ?? 0)} h de retraso.`}
          </>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista Alertas: centro de alertas (tabla desktop, tarjetas móvil)    */
/* ------------------------------------------------------------------ */

export function L1AlertasView({
  alertas,
  selectedId,
  onSelect,
  onNueva,
}: {
  alertas: AlertaL1[];
  selectedId?: string | null;
  onSelect: (alerta: AlertaL1) => void;
  onNueva: () => void;
}) {
  const hogares = alertas.reduce((acc, a) => acc + a.n_hogares, 0);
  const personas = alertas.reduce((acc, a) => acc + a.n_personas, 0);

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <div className="space-y-4 border-b border-hairline px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl text-ink">Centro de alertas</h2>
          <Button variant="destructive" onClick={onNueva}>
            <Icon name="add_alert" size={18} />
            Nueva alerta
          </Button>
        </div>
        <dl className="grid grid-cols-2 gap-px border border-hairline bg-hairline xl:grid-cols-4">
          <Kpi label="Alertas activas" value={String(alertas.length)} hint="Del plan y de esta sesión" />
          <Kpi
            label="Hogares en alerta"
            value={hogares.toLocaleString("es-CO")}
            hint={`${personas.toLocaleString("es-CO")} personas`}
          />
          <Kpi
            label="Canales oficiales"
            value={String(CANALES_OFICIALES_VERIFICADOS.length)}
            hint="Línea 123, UNGRD, Cruz Roja…"
          />
          <Kpi
            label="Zonas con crítico"
            value={String(alertas.filter((a) => a.origen === "plan").length)}
            hint="Según el plan de zonas"
          />
        </dl>
      </div>

      <div className="hidden md:block">
        <Table regionLabel="Alertas" className="min-w-[720px] text-[13px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4 lg:pl-6">Alerta</TableHead>
              <TableHead>Amenaza</TableHead>
              <TableHead>Nivel</TableHead>
              <TableHead className="text-right">Afectación</TableHead>
              <TableHead>Canal y estado</TableHead>
              <TableHead className="pr-4 lg:pr-6">Origen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alertas.map((a) => {
              const activa = selectedId === a.id;
              return (
                <TableRow
                  key={a.id}
                  onClick={() => onSelect(a)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect(a);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={activa}
                  data-state={activa ? "selected" : undefined}
                  className={`l1-fila cursor-pointer ${activa ? "shadow-[inset_3px_0_0_var(--color-ink-deep)]" : ""}`}
                >
                  <TableCell className="h-[60px] pl-4 lg:pl-6">
                    <p className="id-mono font-medium text-ink">{a.id}</p>
                    <p className="text-xs text-mute">Zona {a.id_zona}</p>
                  </TableCell>
                  <TableCell className="text-body">{nombreAmenaza(a.tipo_amenaza)}</TableCell>
                  <TableCell>
                    <NivelPill nivel={a.nivel === "critica" ? "Crítica" : "Alta"} />
                  </TableCell>
                  <TableCell className="cifra text-right text-body">
                    {a.n_hogares} hogares, {a.n_personas} pers.
                  </TableCell>
                  <TableCell className="text-body">{a.canal}</TableCell>
                  <TableCell className="pr-4 text-mute lg:pr-6">
                    {a.origen === "plan" ? "Plan de zona" : "Envío manual"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-2 bg-canvas-soft p-4 md:hidden">
        {alertas.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onSelect(a)}
              aria-pressed={selectedId === a.id}
              className={`w-full border bg-canvas px-4 py-3 text-left ${
                selectedId === a.id ? "border-ink shadow-[inset_3px_0_0_var(--color-ink-deep)]" : "border-hairline"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="id-mono text-[15px] font-medium text-ink">{a.id}</p>
                  <p className="text-xs text-mute">
                    Zona {a.id_zona}, {nombreAmenaza(a.tipo_amenaza)}
                  </p>
                </div>
                <NivelPill nivel={a.nivel === "critica" ? "Crítica" : "Alta"} />
              </div>
              <p className="mt-2 text-sm text-body">{a.canal}</p>
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-auto border-t border-hairline px-4 py-3 text-xs text-mute lg:px-6">
        {alertas.length} alertas. Los mensajes no llevan datos personales ni coordenadas.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de alerta (panel derecho / hoja móvil)                       */
/* ------------------------------------------------------------------ */

export function AlertaDetalle({
  alerta,
  plan,
  onVerZona,
  onVerPlan,
}: {
  alerta: AlertaL1;
  plan?: PlanZona;
  onVerZona: () => void;
  onVerPlan: () => void;
}) {
  return (
    <div className="flex flex-col gap-5 p-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-mute">Detalle de alerta</p>
          <h2 className="id-mono mt-1 text-xl font-medium text-ink">{alerta.id}</h2>
          <p className="text-sm text-body">
            Zona <span className="id-mono">{alerta.id_zona}</span>, amenaza de {nombreAmenaza(alerta.tipo_amenaza)}
          </p>
        </div>
        <NivelPill nivel={alerta.nivel === "critica" ? "Crítica" : "Alta"} />
      </div>

      <dl className="divide-y divide-hairline border border-hairline text-[13px]">
        <Dato label="Hogares / personas">
          <span className="cifra">
            {alerta.n_hogares} / {alerta.n_personas}
          </span>
        </Dato>
        <Dato label="Canal">{alerta.canal}</Dato>
        <Dato label="Origen">{alerta.origen === "plan" ? "Plan de zona" : "Envío manual"}</Dato>
      </dl>

      <div className="border-l-[3px] border-primary bg-canvas-soft p-4">
        <p className="text-xs font-medium text-mute">Mensaje enviado</p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink">{alerta.mensaje}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={onVerZona} className="flex-1">
          <Icon name="map" size={18} />
          Ver zona en mapa
        </Button>
        <Button variant="outline" onClick={onVerPlan} disabled={!plan} className="flex-1">
          <Icon name="format_list_numbered" size={18} />
          Ver plan de zona
        </Button>
      </div>
    </div>
  );
}
