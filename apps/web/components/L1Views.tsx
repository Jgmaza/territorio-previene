"use client";

import { useMemo, useState } from "react";
import { formatCop } from "@/lib/format";
import { ordenarPlanesPrioridad, resumenPortafolio } from "@/lib/monitoreoView";
import type { PlanZona, SelectionContext } from "@/lib/types";

export function L1PrevencionView({
  planes,
  selectedZonaId,
  onSelect,
}: {
  planes: PlanZona[];
  selectedZonaId?: string;
  onSelect: (s: SelectionContext) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"todos" | "criticos" | "mitigar" | "vigilar">("todos");

  const ordenados = useMemo(() => ordenarPlanesPrioridad(planes), [planes]);
  const resumen = useMemo(() => resumenPortafolio(planes), [planes]);

  const filtrados = useMemo(() => {
    return ordenados.filter((p) => {
      if (filter === "criticos" && p.n_criticos === 0) return false;
      if (filter === "mitigar" && p.medida !== "mitigar" && p.medida !== "reubicar") return false;
      if (filter === "vigilar" && p.medida !== "vigilar" && p.medida !== "comunicar") return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          p.id_zona.toLowerCase().includes(q) ||
          p.tipo_amenaza.toLowerCase().includes(q) ||
          p.medida.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ordenados, filter, query]);

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por zona, amenaza o medida..."
          className="w-full max-w-xs rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111827] outline-none focus:border-[#111827]"
        />
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "todos", label: `Todos (${planes.length})` },
            { id: "criticos", label: `Críticos (${planes.filter((p) => p.n_criticos > 0).length})` },
            { id: "mitigar", label: "Mitigación" },
            { id: "vigilar", label: "Vigilancia" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as typeof filter)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                filter === f.id
                  ? "bg-[#111827] text-white"
                  : "bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Zonas evaluadas</p>
          <p className="mt-1 text-xl font-bold text-[#111827]">{resumen.totalZonas}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Críticos totales</p>
          <p className="mt-1 text-xl font-bold text-[#DC2626]">{resumen.totalCriticos}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Inversión prevención</p>
          <p className="mt-1 text-lg font-bold text-[#111827]">{formatCop(resumen.costoPrevencionCop)}</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Costo oportunidad</p>
          <p className="mt-1 text-lg font-bold text-[#15803D]">
            {formatCop(resumen.costoOportunidadCop)} ({resumen.factorAhorro}×)
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
              <th className="px-4 py-3">Zona</th>
              <th className="px-4 py-3">Amenaza</th>
              <th className="px-4 py-3">Críticos</th>
              <th className="px-4 py-3">Medida</th>
              <th className="px-4 py-3">Prevención</th>
              <th className="px-4 py-3">Oportunidad</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {filtrados.map((p) => {
              const active = selectedZonaId === p.id_zona;
              return (
                <tr
                  key={p.id_zona}
                  onClick={() => onSelect({ kind: "zona", id_zona: p.id_zona, plan: p })}
                  className={`cursor-pointer transition hover:bg-[#F9FAFB] ${
                    active ? "bg-[#F3F4F6]" : "bg-white"
                  }`}
                >
                  <td className="px-4 py-3 font-semibold text-[#111827]">
                    #{p.orden} · {p.id_zona}
                  </td>
                  <td className="px-4 py-3 capitalize text-[#4B5563]">
                    {p.tipo_amenaza.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#DC2626]">{p.n_criticos}</td>
                  <td className="px-4 py-3 capitalize text-[#111827]">{p.medida}</td>
                  <td className="px-4 py-3 text-[#374151]">
                    {formatCop(p.costo_mitigar_cop + p.costo_reubicar_cop)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#15803D]">
                    {formatCop(p.costo_oportunidad_estimado_cop)}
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

export function L1AlertasView({
  planes,
  onSelect,
}: {
  planes: PlanZona[];
  onSelect: (s: SelectionContext) => void;
}) {
  const alertas = useMemo(
    () =>
      ordenarPlanesPrioridad(planes)
        .filter((p) => p.n_criticos > 0)
        .map((p, idx) => ({
          id: `ALT-2026-${String(41 - idx).padStart(3, "0")}`,
          plan: p,
          nivel: p.n_criticos >= 5 ? "Crítica" : "Alta",
          canal: idx === 0 ? "Enviada · PWA + 123" : "Enviada · Brigada L2",
        })),
    [planes],
  );

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-white p-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Alertas activas</p>
          <p className="mt-1 text-xl font-bold text-[#DC2626]">{alertas.length} activas</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Umbral ZI-01</p>
          <p className="mt-1 text-xl font-bold text-[#2563EB]">25 mm/h</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Tiempo de emisión</p>
          <p className="mt-1 text-xl font-bold text-[#15803D]">4 min</p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] p-3.5">
          <p className="text-[11px] font-medium text-[#6B7280]">Canales activos</p>
          <p className="mt-1 text-sm font-bold text-[#111827]">PWA L3 · 123 · L2</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
              <th className="px-4 py-3">Alerta / Zona</th>
              <th className="px-4 py-3">Amenaza</th>
              <th className="px-4 py-3">Nivel</th>
              <th className="px-4 py-3">Afectación</th>
              <th className="px-4 py-3">Canal / Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {alertas.map((a) => (
              <tr
                key={a.id}
                onClick={() => onSelect({ kind: "zona", id_zona: a.plan.id_zona, plan: a.plan })}
                className="cursor-pointer bg-white transition hover:bg-[#F9FAFB]"
              >
                <td className="px-4 py-3">
                  <div className="font-bold text-[#111827]">{a.id}</div>
                  <div className="text-[11px] text-[#6B7280]">Zona {a.plan.id_zona}</div>
                </td>
                <td className="px-4 py-3 capitalize text-[#4B5563]">
                  {a.plan.tipo_amenaza.replace("_", " ")}
                </td>
                <td className="px-4 py-3 font-semibold text-[#DC2626]">• {a.nivel}</td>
                <td className="px-4 py-3 text-[#374151]">
                  {a.plan.n_inmuebles} predios · {a.plan.n_personas} pers.
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C]">
                    {a.canal}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
