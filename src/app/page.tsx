"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Clock,
  CheckCircle2,
  MapPin,
  Building2,
  X,
  PlusCircle,
  Shield,
  Filter,
  ChevronRight,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { Incident } from "@/types/incident";
import { IncidentVisualPlaceholder } from "@/components/IncidentVisualPlaceholder";

const TashkentMap = dynamic(() => import("@/components/TashkentMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#0B0F19] text-sm text-gray-400">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#3B82F6] border-t-transparent" />
        <span>Toshkent xavfsizlik xaritasi yuklanmoqda...</span>
      </div>
    </div>
  ),
});

type FilterOption =
  | "Barchasi"
  | "Yo'l xavfsizligi"
  | "Yoritish"
  | "Ochiq quduq"
  | "Hal qilingan";

const FILTERS: FilterOption[] = [
  "Barchasi",
  "Yo'l xavfsizligi",
  "Yoritish",
  "Ochiq quduq",
  "Hal qilingan",
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  return `${days} kun oldin`;
}

export default function HomePage() {
  const { incidents } = useIncidents();
  const [activeFilter, setActiveFilter] = useState<FilterOption>("Barchasi");
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const stats = useMemo(() => {
    const total = incidents.length;
    const highRisk = incidents.filter(
      (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
    ).length;
    const inProgress = incidents.filter((i) => i.status === "Jarayonda").length;
    const resolved = incidents.filter((i) => i.status === "Hal qilingan").length;
    return { total, highRisk, inProgress, resolved };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    if (activeFilter === "Barchasi") return incidents;
    if (activeFilter === "Hal qilingan") {
      return incidents.filter((i) => i.status === "Hal qilingan");
    }
    return incidents.filter(
      (i) => i.category === activeFilter && i.status !== "Hal qilingan"
    );
  }, [incidents, activeFilter]);

  // Keep selected incident synced with latest state
  const currentSelected = useMemo(() => {
    if (!selectedIncident) return null;
    return incidents.find((i) => i.id === selectedIncident.id) || null;
  }, [incidents, selectedIncident]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Jonli Xavfsizlik Xaritasi
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            Toshkent shahri va mahallalari bo&apos;ylab real vaqt rejimidagi AI-monitoring
          </p>
        </div>
        <Link
          href="/report"
          className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/25 hover:bg-[#2563EB]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>3 soniyali AI-xabar yuborish</span>
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="cmd-card animate-fade-up stagger-1 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              Jami signallar
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-white">
              {stats.total}
            </span>
            <span className="text-xs text-[#3B82F6]">+4 bugun</span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-2 rounded-xl border border-[#EF4444]/30 bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              Yuqori xavf zonalari (80+)
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#EF4444]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#EF4444]">
              {stats.highRisk}
            </span>
            <span className="text-xs text-gray-400">tezkor chora</span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-3 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              Jarayonda
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#F59E0B]">
              {stats.inProgress}
            </span>
            <span className="text-xs text-gray-400">brigada yo&apos;lda</span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-4 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              Hal qilinganlar
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#10B981]/15 text-[#10B981]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#10B981]">
              {stats.resolved}
            </span>
            <span className="text-xs text-[#10B981]">
              {stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0}%
            </span>
          </div>
        </div>
      </div>

      {/* Filters & Legend Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#1F2937] bg-[#111827] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 pr-1 text-xs font-medium text-gray-400">
            <Filter className="h-3.5 w-3.5" />
            <span>Filtr:</span>
          </div>
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-[#3B82F6] text-white shadow-sm shadow-[#3B82F6]/30"
                    : "bg-[#0B0F19] text-gray-400 border border-[#1F2937] hover:border-gray-600 hover:text-gray-200"
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        {/* Risk Score Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444] shadow-[0_0_8px_#EF4444]" />
            <span>Yuqori xavf (80–100)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_#F59E0B]" />
            <span>O&apos;rta xavf (50–79)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span>Hal qilingan</span>
          </div>
        </div>
      </div>

      {/* Main Map + Side Panel Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Map */}
        <div className="relative h-[540px] lg:h-[640px] lg:col-span-8 overflow-hidden rounded-2xl border border-[#1F2937] bg-[#111827] shadow-xl">
          <TashkentMap
            incidents={filteredIncidents}
            selectedId={currentSelected?.id ?? null}
            onSelect={(inc) => setSelectedIncident(inc)}
          />

          {/* Floating Map Counter */}
          <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded-lg border border-[#1F2937] bg-[#0B0F19]/85 px-3 py-1.5 text-xs backdrop-blur-md">
            <span className="text-gray-400">Xaritada ko&apos;rsatilmoqda: </span>
            <span className="font-mono font-bold text-white">
              {filteredIncidents.length}
            </span>
          </div>

          {/* Selected Incident Floating Card on Desktop/Mobile */}
          {currentSelected && (
            <div
              key={currentSelected.id}
              className="animate-slide-up-pop absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[390px] z-[500] rounded-2xl border border-[#1F2937] bg-[#111827]/95 p-4 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      currentSelected.status === "Hal qilingan"
                        ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30"
                        : currentSelected.riskScore >= 80
                        ? "bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30"
                        : "bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30"
                    }`}
                  >
                    Risk Score: {currentSelected.riskScore}/100
                  </span>
                  <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-[11px] text-gray-400 border border-[#1F2937]">
                    {currentSelected.status}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedIncident(null)}
                  className="rounded-lg p-1 text-gray-400 hover:bg-[#1F2937] hover:text-white transition-colors"
                  aria-label="Yopish"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3">
                <IncidentVisualPlaceholder
                  incident={currentSelected}
                  className="h-36"
                />
              </div>

              <h3 className="mt-3 text-sm font-bold text-white leading-snug">
                {currentSelected.title}
              </h3>

              <p className="mt-1.5 text-xs text-gray-300 leading-relaxed">
                {currentSelected.description}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#1F2937] bg-[#0B0F19] p-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-gray-300">
                  <Building2 className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />
                  <div className="truncate">
                    <div className="text-[10px] text-gray-500">Mas&apos;ul organ</div>
                    <div className="font-semibold text-white truncate">
                      {currentSelected.agency}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-gray-300">
                  <MapPin className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                  <div className="truncate">
                    <div className="text-[10px] text-gray-500">Tuman / Mahalla</div>
                    <div className="font-semibold text-white truncate">
                      {currentSelected.district}, {currentSelected.mahalla}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-gray-500">
                <span>{currentSelected.address}</span>
                <span className="shrink-0 ml-2">
                  {formatRelativeTime(currentSelected.createdAt)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Live Incident Feed Sidebar */}
        <div className="flex h-[540px] lg:h-[640px] lg:col-span-4 flex-col rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="text-sm font-semibold text-white">
                Tezkor signallar lentasi
              </h2>
            </div>
            <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-xs text-gray-400 border border-[#1F2937]">
              {filteredIncidents.length} ta
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1F2937]/70">
            {filteredIncidents.map((inc) => {
              const isSelected = currentSelected?.id === inc.id;
              const isResolved = inc.status === "Hal qilingan";
              const riskColor = isResolved
                ? "text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30"
                : inc.riskScore >= 80
                ? "text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30"
                : "text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30";

              return (
                <button
                  key={inc.id}
                  onClick={() => setSelectedIncident(inc)}
                  className={`group w-full text-left px-4 py-3 transition-all duration-200 hover:bg-[#1F2937]/45 hover:pl-5 ${
                    isSelected ? "bg-[#3B82F6]/10 border-l-2 border-l-[#3B82F6]" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white line-clamp-1">
                      {inc.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold ${riskColor}`}
                    >
                      {inc.riskScore}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-gray-400">
                    <div className="flex items-center gap-2">
                      <span>{inc.district}</span>
                      <span>•</span>
                      <span className="text-gray-300">{inc.agency}</span>
                    </div>
                    <span className="flex items-center gap-0.5 text-gray-500">
                      {inc.status}
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredIncidents.length === 0 && (
              <div className="flex h-40 items-center justify-center text-xs text-gray-500">
                Ushbu filtr bo&apos;yicha signallar topilmadi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
