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
  Search,
  Layers,
  ThumbsUp,
  ExternalLink,
  MessageSquareText,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useLanguage } from "@/context/LanguageContext";
import { Incident, IncidentCategory } from "@/types/incident";
import { TASHKENT_DISTRICTS } from "@/data/districts";
import { IncidentVisualPlaceholder } from "@/components/IncidentVisualPlaceholder";
import type { MapDisplayMode } from "@/components/TashkentMap";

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

function formatRelativeTime(iso: string, lang: "uz" | "ru"): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) {
    return lang === "ru" ? `${mins} мин. назад` : `${mins} daqiqa oldin`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return lang === "ru" ? `${hours} ч. назад` : `${hours} soat oldin`;
  }
  const days = Math.floor(hours / 24);
  return lang === "ru" ? `${days} дн. назад` : `${days} kun oldin`;
}

export default function HomePage() {
  const { incidents, upvotedIds, toggleUpvote } = useIncidents();
  const { lang, t, translateCategory, translateStatus } = useLanguage();

  const [activeFilter, setActiveFilter] = useState<FilterOption>("Barchasi");
  const [districtFilter, setDistrictFilter] = useState<string>("Barchasi");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [mapMode, setMapMode] = useState<MapDisplayMode>("both");
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const stats = useMemo(() => {
    const total = incidents.length;
    const now = Date.now();
    const last24h = incidents.filter(
      (i) => now - new Date(i.createdAt).getTime() <= 24 * 60 * 60 * 1000
    ).length;
    const highRisk = incidents.filter(
      (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
    ).length;
    const inProgress = incidents.filter((i) => i.status === "Jarayonda").length;
    const resolved = incidents.filter((i) => i.status === "Hal qilingan").length;
    return { total, last24h, highRisk, inProgress, resolved };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (activeFilter === "Hal qilingan") {
        if (inc.status !== "Hal qilingan") return false;
      } else if (activeFilter !== "Barchasi") {
        if (inc.category !== activeFilter || inc.status === "Hal qilingan") {
          return false;
        }
      }
      if (districtFilter !== "Barchasi" && inc.district !== districtFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${inc.id} ${inc.title} ${inc.district} ${inc.mahalla} ${inc.agency} ${inc.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, activeFilter, districtFilter, searchQuery]);

  const currentSelected = useMemo(() => {
    if (!selectedIncident) return null;
    return incidents.find((i) => i.id === selectedIncident.id) || null;
  }, [incidents, selectedIncident]);

  const filterLabel = (f: FilterOption) => {
    if (f === "Barchasi") return t("Barchasi", "Все");
    if (f === "Hal qilingan") return t("Hal qilingan", "Решённые");
    return translateCategory(f as IncidentCategory);
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            {t("Jonli Xavfsizlik Xaritasi", "Живая карта безопасности")}
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            {t(
              "Toshkent shahri va mahallalari bo'ylab real vaqt rejimidagi AI-monitoring",
              "AI-мониторинг городской безопасности Ташкента и махаллей в реальном времени"
            )}
          </p>
        </div>
        <Link
          href="/report"
          className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/25 hover:bg-[#2563EB]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>
            {t("3 soniyali AI-xabar yuborish", "Отправить AI-сигнал за 3с")}
          </span>
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="cmd-card animate-fade-up stagger-1 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              {t("Jami signallar", "Всего сигналов")}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-white">
              {stats.total}
            </span>
            <span className="text-xs text-[#3B82F6]">
              +{stats.last24h} {t("24 soatda", "за 24ч")}
            </span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-2 rounded-xl border border-[#EF4444]/30 bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              {t("Yuqori xavf (80+)", "Высокий риск (80+)")}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#EF4444]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#EF4444]">
              {stats.highRisk}
            </span>
            <span className="text-xs text-gray-400">
              {t("tezkor chora", "срочно")}
            </span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-3 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              {t("Jarayonda", "В работе")}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-[#F59E0B]">
              {stats.inProgress}
            </span>
            <span className="text-xs text-gray-400">
              {t("brigada yo'lda", "бригада в пути")}
            </span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-4 rounded-xl border border-[#1F2937] bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              {t("Hal qilinganlar", "Решённые")}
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
              {stats.total > 0
                ? Math.round((stats.resolved / stats.total) * 100)
                : 0}
              %
            </span>
          </div>
        </div>
      </div>

      {/* Filters, District & Search Bar */}
      <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3 space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 pr-1 text-xs font-medium text-gray-400">
              <Filter className="h-3.5 w-3.5" />
              <span>{t("Filtr:", "Фильтр:")}</span>
            </div>
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setActiveFilter(filter)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-[#3B82F6] text-white shadow-sm shadow-[#3B82F6]/30"
                      : "bg-[#0B0F19] text-gray-400 border border-[#1F2937] hover:border-gray-600 hover:text-gray-200"
                  }`}
                >
                  {filterLabel(filter)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("ID, ko'cha yoki muammo...", "ID, улица или проблема...")}
                className="w-full sm:w-48 rounded-lg border border-[#1F2937] bg-[#0B0F19] pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            {/* District filter */}
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              aria-label={t("Tuman bo'yicha filtr", "Фильтр по району")}
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="Barchasi">{t("Barcha tumanlar", "Все районы")}</option>
              {TASHKENT_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            {/* Map Layer Mode */}
            <div className="inline-flex items-center rounded-lg border border-[#1F2937] bg-[#0B0F19] p-0.5 text-[11px]">
              <span className="hidden sm:inline-flex items-center gap-1 px-2 text-gray-500">
                <Layers className="h-3 w-3" />
              </span>
              {(
                [
                  { id: "both", label: t("Ikkalasi", "Оба") },
                  { id: "markers", label: t("Markerlar", "Маркеры") },
                  { id: "heatmap", label: t("Issiqlik", "Тепловая") },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMapMode(m.id)}
                  className={`rounded-md px-2 py-1 font-medium transition-colors ${
                    mapMode === m.id
                      ? "bg-[#3B82F6] text-white"
                      : "text-gray-400 hover:text-gray-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Risk Score Legend */}
        <div className="flex flex-wrap items-center gap-4 border-t border-[#1F2937]/70 pt-2.5 text-xs text-gray-400">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444] shadow-[0_0_8px_#EF4444]" />
            <span>{t("Yuqori xavf (80–100)", "Высокий риск (80–100)")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_#F59E0B]" />
            <span>{t("O'rta xavf (50–79)", "Средний риск (50–79)")}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span>{t("Hal qilingan", "Решено")}</span>
          </div>
        </div>
      </div>

      {/* Main Map + Side Panel Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Map */}
        <div className="relative h-[520px] lg:h-[620px] lg:col-span-8 overflow-hidden rounded-2xl border border-[#1F2937] bg-[#111827] shadow-xl">
          <TashkentMap
            incidents={filteredIncidents}
            selectedId={currentSelected?.id ?? null}
            onSelect={(inc) => setSelectedIncident(inc)}
            mapMode={mapMode}
          />

          {/* Floating Map Counter */}
          {!currentSelected && (
            <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded-lg border border-[#1F2937] bg-[#0B0F19]/85 px-3 py-1.5 text-xs backdrop-blur-md">
              <span className="text-gray-400">
                {t("Xaritada ko'rsatilmoqda: ", "На карте показано: ")}
              </span>
              <span className="font-mono font-bold text-white">
                {filteredIncidents.length}
              </span>
            </div>
          )}

          {/* Selected Incident Floating Card — positioned top-right on desktop so it is never clipped below the fold */}
          {currentSelected && (
            <div
              key={currentSelected.id}
              className="animate-slide-up-pop absolute bottom-2.5 left-2.5 right-2.5 sm:top-3 sm:bottom-auto sm:left-auto sm:right-3 sm:w-[375px] max-h-[calc(100%-24px)] overflow-y-auto z-[500] rounded-2xl border border-[#1F2937] bg-[#111827]/96 p-4 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      currentSelected.status === "Hal qilingan"
                        ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30"
                        : currentSelected.riskScore >= 80
                        ? "bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30"
                        : "bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30"
                    }`}
                  >
                    {t("Xavf indeksi", "Индекс риска")}: {currentSelected.riskScore}/100
                  </span>
                  <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-[11px] text-gray-300 border border-[#1F2937]">
                    {translateStatus(currentSelected.status)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIncident(null)}
                  className="rounded-lg p-1 text-gray-400 hover:bg-[#1F2937] hover:text-white transition-colors"
                  aria-label={t("Yopish", "Закрыть")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2">
                <IncidentVisualPlaceholder
                  incident={currentSelected}
                  className="h-24"
                />
              </div>

              <h3 className="mt-2 text-sm font-bold text-white leading-snug">
                {currentSelected.title}
              </h3>

              <p className="mt-1 text-xs text-gray-300 leading-relaxed line-clamp-2">
                {currentSelected.description}
              </p>

              {currentSelected.inspectorNote && (
                <div className="mt-2.5 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 p-2.5 text-xs text-[#A7F3D0]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#10B981] mb-0.5">
                    <MessageSquareText className="h-3 w-3" />
                    <span>{t("Inspektor izohi", "Комментарий инспектора")}</span>
                  </div>
                  <p>{currentSelected.inspectorNote}</p>
                </div>
              )}

              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-[#1F2937] bg-[#0B0F19] p-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-gray-300">
                  <Building2 className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />
                  <div className="truncate">
                    <div className="text-[10px] text-gray-500">
                      {t("Mas'ul organ", "Ответственный орган")}
                    </div>
                    <div className="font-semibold text-white truncate">
                      {currentSelected.agency}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-gray-300">
                  <MapPin className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                  <div className="truncate">
                    <div className="text-[10px] text-gray-500">
                      {t("Tuman / Mahalla", "Район / Махалля")}
                    </div>
                    <div className="font-semibold text-white truncate">
                      {currentSelected.district}, {currentSelected.mahalla}
                    </div>
                  </div>
                </div>
              </div>

              {/* Community Confirmation & Maps Link */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleUpvote(currentSelected.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    upvotedIds.includes(currentSelected.id)
                      ? "border-[#3B82F6]/50 bg-[#3B82F6]/20 text-[#93C5FD]"
                      : "border-[#1F2937] bg-[#0B0F19] text-gray-300 hover:border-[#3B82F6]/40 hover:text-white"
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>{t("Tasdiqlash", "Подтвердить")}</span>
                  <span className="font-mono font-bold">
                    ({currentSelected.upvotes ?? 1})
                  </span>
                </button>

                <a
                  href={`https://maps.google.com/?q=${currentSelected.lat},${currentSelected.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1.5 text-xs font-medium text-gray-300 hover:border-gray-600 hover:text-white transition-colors"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-gray-500">
                <span className="truncate">{currentSelected.address}</span>
                <span className="shrink-0 ml-2">
                  {formatRelativeTime(currentSelected.createdAt, lang)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Live Incident Feed Sidebar */}
        <div className="flex h-[520px] lg:h-[620px] lg:col-span-4 flex-col rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="text-sm font-semibold text-white">
                {t("Tezkor signallar lentasi", "Лента оперативных сигналов")}
              </h2>
            </div>
            <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-xs text-gray-400 border border-[#1F2937]">
              {filteredIncidents.length} {t("ta", "шт.")}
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
                  type="button"
                  onClick={() => setSelectedIncident(inc)}
                  className={`group w-full text-left px-4 py-3 transition-all duration-200 hover:bg-[#1F2937]/45 hover:pl-5 ${
                    isSelected
                      ? "bg-[#3B82F6]/10 border-l-2 border-l-[#3B82F6]"
                      : ""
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
                    <div className="flex items-center gap-1.5 truncate">
                      <span>{inc.district}</span>
                      <span>•</span>
                      <span className="text-gray-300 truncate">{inc.agency}</span>
                    </div>
                    <span className="flex shrink-0 items-center gap-0.5 text-gray-500">
                      {translateStatus(inc.status)}
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredIncidents.length === 0 && (
              <div className="flex h-40 items-center justify-center px-4 text-center text-xs text-gray-500">
                {t(
                  "Ushbu filtr bo'yicha signallar topilmadi.",
                  "По данному фильтру сигналов не найдено."
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
