"use client";

import { useEffect, useMemo, useState } from "react";
import { levelLabel } from "@/lib/format";
import { ordenarPlanesPrioridad } from "@/lib/monitoreoView";
import type { PlanZona, RiesgoInmueble, SelectionContext } from "@/lib/types";
import { estadoLluvia, type LluviaSnapshot } from "@/lib/lluviaView";
import { estadoGuardado, type EstadoVisita } from "@/lib/visitas";
import { LluviaBadge } from "./LluviaBadge";

export function L2ColaView({
  inmuebles,
  planByZona,
  selectedInmId,
  lluvia,
  onSelect,
  onOpenAlertas,
}: {
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  selectedInmId?: string;
  lluvia: LluviaSnapshot | null;
  onSelect: (s: SelectionContext) => void;
  onOpenAlertas: () => void;
}) {
  const [estados, setEstados] = useState<Record<string, EstadoVisita>>({});

  const cola = useMemo(
    () =>
      inmuebles
        .filter((i) => i.nivel === "critico" || i.nivel === "alto")
        .sort(
          (a, b) =>
            (planByZona[a.id_zona]?.orden ?? 99) - (planByZona[b.id_zona]?.orden ?? 99) ||
            b.puntaje - a.puntaje,
        ),
    [inmuebles, planByZona],
  );

  useEffect(() => {
    const next: Record<string, EstadoVisita> = {};
    for (const i of cola) next[i.id_inmueble] = estadoGuardado(i.id_inmueble);
    setEstados(next);
  }, [cola]);

  const hechas = cola.filter((i) => estados[i.id_inmueble] === "realizada").length;
  const pendientes = cola.length - hechas;
  const critSinVisita = cola.filter(
    (i) => i.nivel === "critico" && estados[i.id_inmueble] !== "realizada",
  ).length;

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-white p-6">
      <button
        type="button"
        onClick={onOpenAlertas}
        className="flex w-full items-center justify-between rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-left text-xs transition hover:bg-[#FEE2E2]"
      >
        <span className="flex items-center gap-2 font-semibold text-[#991B1B]">
          <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
          Alerta L1 · ALT-2026-041 · ZI-01 Inundación Crítica · Brigada asignada en terreno
        </span>
        <span className="font-semibold text-[#B91C1C]">Ver alerta →</span>
      </button>

      <div className="flex items-center gap-2 text-xs text-[#6B7280]">
        <span>Zona {cola[0]?.id_zona ?? "—"}</span>
        <LluviaBadge estado={estadoLluvia(lluvia, cola[0]?.id_zona ?? "")} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Pendientes hoy</p>
          <p className="mt-1 text-xl font-bold text-[#111827]">{pendientes} predios</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Críticos sin visita</p>
          <p className="mt-1 text-xl font-bold text-[#DC2626]">{critSinVisita} predios</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Completadas</p>
          <p className="mt-1 text-xl font-bold text-[#111827]">
            {hechas} / {cola.length}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
              <th className="px-4 py-3">Predio</th>
              <th className="px-4 py-3">Zona</th>
              <th className="px-4 py-3">Riesgo</th>
              <th className="px-4 py-3">Estado de visita</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {cola.slice(0, 20).map((i) => {
              const est = estados[i.id_inmueble] ?? "pendiente";
              const active = selectedInmId === i.id_inmueble;
              return (
                <tr
                  key={i.id_inmueble}
                  onClick={() =>
                    onSelect({
                      kind: "inmueble",
                      id_zona: i.id_zona,
                      id_inmueble: i.id_inmueble,
                      plan: planByZona[i.id_zona],
                      inmueble: i,
                    })
                  }
                  className={`cursor-pointer transition hover:bg-[#F9FAFB] ${
                    active ? "bg-[#F3F4F6]" : "bg-white"
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#111827]">{i.id_inmueble}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      {i.barrio} · {i.localidad}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#374151]">{i.id_zona}</td>
                  <td className="px-4 py-3 font-semibold text-[#DC2626]">
                    • {levelLabel(i.nivel)} ({i.puntaje})
                  </td>
                  <td className="px-4 py-3 text-[#4B5563]">
                    {est === "realizada"
                      ? "Visitado hoy"
                      : est === "no_se_pudo"
                        ? "Sin acceso"
                        : "Sin visita técnica"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function L2ReportesView({
  inmuebles,
  planByZona,
  onSelect,
}: {
  inmuebles: RiesgoInmueble[];
  planByZona: Record<string, PlanZona>;
  onSelect: (s: SelectionContext) => void;
}) {
  const [estados, setEstados] = useState<Record<string, EstadoVisita>>({});

  useEffect(() => {
    const next: Record<string, EstadoVisita> = {};
    for (const i of inmuebles) next[i.id_inmueble] = estadoGuardado(i.id_inmueble);
    setEstados(next);
  }, [inmuebles]);

  const registradas = inmuebles.filter((i) => (estados[i.id_inmueble] ?? "pendiente") !== "pendiente");
  const realizadas = registradas.filter((i) => estados[i.id_inmueble] === "realizada").length;
  const sinAcceso = registradas.filter((i) => estados[i.id_inmueble] === "no_se_pudo").length;

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs">
        <div>
          <p className="font-semibold text-[#92400E]">
            Almacenamiento local activo (offline-first)
          </p>
          <p className="text-[#B45309]">
            Los reportes se guardan en el dispositivo sin datos personales (Ley 1581).
          </p>
        </div>
        <span className="rounded-lg bg-[#111827] px-3 py-1.5 font-semibold text-white">
          {registradas.length} registros
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Visitas realizadas</p>
          <p className="mt-1 text-xl font-bold text-[#15803D]">{realizadas}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Predios sin acceso</p>
          <p className="mt-1 text-xl font-bold text-[#D97706]">{sinAcceso}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] text-[#6B7280]">Privacidad</p>
          <p className="mt-1 text-sm font-bold text-[#111827]">✓ Ley 1581</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
              <th className="px-4 py-3">Predio</th>
              <th className="px-4 py-3">Zona</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {registradas.map((i) => (
              <tr
                key={i.id_inmueble}
                onClick={() =>
                  onSelect({
                    kind: "inmueble",
                    id_zona: i.id_zona,
                    id_inmueble: i.id_inmueble,
                    plan: planByZona[i.id_zona],
                    inmueble: i,
                  })
                }
                className="cursor-pointer bg-white hover:bg-[#F9FAFB]"
              >
                <td className="px-4 py-3 font-semibold text-[#111827]">
                  {i.id_inmueble} · {i.barrio}
                </td>
                <td className="px-4 py-3 text-[#4B5563]">{i.id_zona}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      estados[i.id_inmueble] === "realizada"
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : "bg-[#FFEDD5] text-[#C2410C]"
                    }`}
                  >
                    {estados[i.id_inmueble] === "realizada" ? "Realizada (local)" : "Sin acceso"}
                  </span>
                </td>
              </tr>
            ))}
            {registradas.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-[#6B7280]">
                  Aún no has marcado visitas en esta sesión. Selecciona un predio en Cola de visitas o Mapa.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function L2AlertasView({
  planes,
  onGoToMap,
}: {
  planes: PlanZona[];
  onGoToMap: (p: PlanZona) => void;
}) {
  const [confirmadas, setConfirmadas] = useState<Record<string, boolean>>({});
  const alertas = useMemo(
    () =>
      ordenarPlanesPrioridad(planes)
        .filter((p) => p.n_criticos > 0)
        .map((p, idx) => ({
          id: `ALT-2026-${String(41 - idx).padStart(3, "0")}`,
          plan: p,
        })),
    [planes],
  );

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-white p-6">
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
              <th className="px-4 py-3">Alerta desde Admin L1</th>
              <th className="px-4 py-3">Amenaza</th>
              <th className="px-4 py-3">Asignación</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {alertas.map((a) => {
              const ok = !!confirmadas[a.id];
              return (
                <tr key={a.id} className="bg-white">
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#111827]">{a.id}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      Zona {a.plan.id_zona} · {a.plan.n_criticos} críticos
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize text-[#4B5563]">
                    {a.plan.tipo_amenaza.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 capitalize text-[#111827]">
                    Orden #{a.plan.orden} · {a.plan.medida}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onGoToMap(a.plan)}
                        className="rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#F9FAFB]"
                      >
                        Ver en mapa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmadas((prev) => ({ ...prev, [a.id]: !ok }))}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          ok
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#111827] text-white hover:bg-[#1F2937]"
                        }`}
                      >
                        {ok ? "✓ En terreno" : "Confirmar en terreno"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
