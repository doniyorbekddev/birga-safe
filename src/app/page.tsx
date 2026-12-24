"use client";

import { useMemo, useState, useEffect, FormEvent } from "react";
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
  Bot,
  Play,
  Pause,
  Sparkles,
  Mail,
  BellRing,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";
import { Incident } from "@/types/incident";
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

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  return `${days} kun oldin`;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function HomePage() {
  const {
    incidents,
    upvotedIds,
    toggleUpvote,
    autopilotEnabled,
    autopilotEmailEnabled,
    autopilotIntervalSec,
    nextRunInSec,
    isGeneratingRisk,
    aiGeneratedCount,
    aiEmailsSentCount,
    guestSubscribedEmail,
    lastAiIncident,
    lastAiEmailStatus,
    toggleAutopilot,
    toggleAutopilotEmail,
    setAutopilotInterval,
    subscribeGuestEmail,
    unsubscribeGuestEmail,
    triggerAiRiskNow,
    dismissLastAiIncident,
  } = useIncidents();
  const { user } = useAuth();

  const [activeFilter, setActiveFilter] = useState<FilterOption>("Barchasi");
  const [districtFilter, setDistrictFilter] = useState<string>("Barchasi");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [mapMode, setMapMode] = useState<MapDisplayMode>("both");
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const [guestEmailInput, setGuestEmailInput] = useState<string>("");
  const [isSubscribing, setIsSubscribing] = useState<boolean>(false);
  const [subscribeFeedback, setSubscribeFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (user?.email && !guestSubscribedEmail && !guestEmailInput) {
      setGuestEmailInput(user.email);
    }
  }, [user, guestSubscribedEmail, guestEmailInput]);

  const handleGuestSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubscribing(true);
    setSubscribeFeedback(null);
    const res = await subscribeGuestEmail(
      guestEmailInput,
      districtFilter !== "Barchasi" ? districtFilter : undefined
    );
    setSubscribeFeedback(res);
    if (res.ok) {
      setGuestEmailInput("");
    }
    setIsSubscribing(false);
  };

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

  const handleInstantAiRisk = async () => {
    const created = await triggerAiRiskNow("guest");
    if (created) {
      setActiveFilter("Barchasi");
      setDistrictFilter("Barchasi");
      setSearchQuery("");
      setSelectedIncident(created);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Jonli Xavfsizlik Xaritasi
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            Toshkent shahri va mahallalari bo&apos;ylab 24/7 avtonom AI-monitoring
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

      {/* Autonomous 24/7 AI Risk Autopilot Strip + Public Guest Gmail Subscription */}
      <section className="rounded-2xl border border-[#10B981]/35 bg-gradient-to-r from-[#10B981]/10 via-[#111827] to-[#111827] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start sm:items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]">
              <Bot
                className={`h-5 w-5 ${isGeneratingRisk ? "animate-spin" : ""}`}
              />
              {autopilotEnabled && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#10B981] animate-pulse" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-white">
                  AI Avtopilot 24/7 — Avtomatik Risk Monitoring
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                    autopilotEnabled
                      ? "bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40"
                      : "bg-gray-800 text-gray-400 border border-gray-700"
                  }`}
                >
                  {isGeneratingRisk
                    ? "AI TAHLIL QILMOQDA..."
                    : autopilotEnabled
                    ? `FAOL • ${formatCountdown(nextRunInSec)}`
                    : "PAUZA"}
                </span>
                {aiGeneratedCount > 0 && (
                  <span className="rounded-md bg-[#3B82F6]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#93C5FD] border border-[#3B82F6]/30">
                    AI yuklagan: {aiGeneratedCount} ta
                  </span>
                )}
                {guestSubscribedEmail && aiEmailsSentCount > 0 && (
                  <span className="rounded-md bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10B981] border border-[#10B981]/30">
                    Gmail: {aiEmailsSentCount} ta
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-400">
                Sun&apos;iy intellekt Toshkent tumanlaridagi xavflarni 24/7 avtomatik tahlil qilib xaritaga joylaydi. Pochtani kiritsangiz, risklar sizga ham Gmailga keladi.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={autopilotIntervalSec}
              onChange={(e) => setAutopilotInterval(Number(e.target.value))}
              aria-label="AI skanerlash oralig'i"
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#10B981] focus:outline-none"
            >
              <option value={30}>Har 30 soniya</option>
              <option value={45}>Har 45 soniya</option>
              <option value={90}>Har 90 soniya</option>
              <option value={300}>Har 5 daqiqa</option>
            </select>

            <button
              type="button"
              onClick={handleInstantAiRisk}
              disabled={isGeneratingRisk}
              className="btn-sheen inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#0B0F19] hover:bg-[#059669] hover:text-white disabled:opacity-60 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {isGeneratingRisk ? "Yaratilmoqda..." : "Hozir AI risk yaratish"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleAutopilot}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs font-semibold text-gray-200 hover:border-gray-600 transition-colors"
            >
              {autopilotEnabled ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Pauza</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Yoqish</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Public Guest Gmail Subscription Bar */}
        <div className="border-t border-[#1F2937]/80 pt-3">
          {guestSubscribedEmail ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-gray-200">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 py-1 font-semibold text-[#10B981]">
                  <BellRing className="h-3.5 w-3.5" />
                  <span>Gmail obuna faol: {guestSubscribedEmail}</span>
                </span>
                <span className="text-[11px] text-gray-400">
                  AI aniqlagan yangi xavflar avtomatik ushbu pochtangizga yuboriladi.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleAutopilotEmail}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    autopilotEmailEnabled
                      ? "border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#93C5FD]"
                      : "border-[#1F2937] bg-[#0B0F19] text-gray-400"
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  <span>{autopilotEmailEnabled ? "Yuborish: FAOL" : "Yuborish: O'CHIQ"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void unsubscribeGuestEmail()}
                  className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 transition-colors"
                >
                  Obunani bekor qilish
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleGuestSubscribe}
              className="flex flex-col sm:flex-row sm:items-center gap-2"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-gray-300 shrink-0">
                <BellRing className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Xavfsizlik xabarlarini Gmailda olish:</span>
              </div>
              <div className="flex flex-1 flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={guestEmailInput}
                  onChange={(e) => setGuestEmailInput(e.target.value)}
                  placeholder="Gmail manzilingizni kiriting (masalan: ism@gmail.com)"
                  className="flex-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-white placeholder:text-gray-500 focus:border-[#3B82F6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSubscribing}
                  className="btn-sheen inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60 shrink-0"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{isSubscribing ? "Ulanmoqda..." : "Obuna bo'lish"}</span>
                </button>
              </div>
            </form>
          )}

          {subscribeFeedback && (
            <div
              className={`mt-2 rounded-lg border px-3 py-1.5 text-[11px] ${
                subscribeFeedback.ok
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#A7F3D0]"
                  : "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]"
              }`}
            >
              {subscribeFeedback.message}
            </div>
          )}
        </div>
      </section>

      {/* Live AI Auto-Detection Notification Banner */}
      {lastAiIncident && (
        <div className="animate-slide-up-pop flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-4 py-2.5 text-xs">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2 text-gray-200 min-w-0">
              <Bot className="h-4 w-4 text-[#3B82F6] shrink-0" />
              <span className="truncate">
                <strong className="text-[#93C5FD]">AI Avtopilot 24/7</strong>{" "}
                yangi xavfni xaritaga joyladi:{" "}
                <strong className="text-white">{lastAiIncident.title}</strong> (
                {lastAiIncident.riskScore}/100 • {lastAiIncident.agency})
              </span>
            </div>
            {lastAiEmailStatus && (
              <div className="flex items-center gap-1.5 pl-6 text-[11px] text-[#93C5FD]">
                <Mail className="h-3 w-3 shrink-0" />
                <span>{lastAiEmailStatus}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedIncident(lastAiIncident)}
              className="rounded-lg bg-[#3B82F6] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2563EB]"
            >
              Xaritada ko&apos;rish
            </button>
            <button
              type="button"
              onClick={dismissLastAiIncident}
              aria-label="Yopish"
              className="rounded-lg p-1 text-gray-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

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
            <span className="text-xs text-[#3B82F6]">
              +{stats.last24h} 24 soatda
            </span>
          </div>
        </div>

        <div className="cmd-card animate-fade-up stagger-2 rounded-xl border border-[#EF4444]/30 bg-[#111827] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">
              Yuqori xavf (80+)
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
            <span className="text-xs font-medium text-gray-400">Jarayonda</span>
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
              <span>Filtr:</span>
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
                  {filter}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ID, ko'cha yoki muammo..."
                className="w-full sm:w-48 rounded-lg border border-[#1F2937] bg-[#0B0F19] pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              aria-label="Tuman bo'yicha filtr"
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="Barchasi">Barcha tumanlar</option>
              {TASHKENT_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center rounded-lg border border-[#1F2937] bg-[#0B0F19] p-0.5 text-[11px]">
              <span className="hidden sm:inline-flex items-center gap-1 px-2 text-gray-500">
                <Layers className="h-3 w-3" />
              </span>
              {(
                [
                  { id: "both", label: "Ikkalasi" },
                  { id: "markers", label: "Markerlar" },
                  { id: "heatmap", label: "Issiqlik" },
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
        <div className="relative h-[520px] lg:h-[620px] lg:col-span-8 overflow-hidden rounded-2xl border border-[#1F2937] bg-[#111827] shadow-xl">
          <TashkentMap
            incidents={filteredIncidents}
            selectedId={currentSelected?.id ?? null}
            onSelect={(inc) => setSelectedIncident(inc)}
            mapMode={mapMode}
          />

          {!currentSelected && (
            <div className="pointer-events-none absolute top-3 right-3 z-[400] rounded-lg border border-[#1F2937] bg-[#0B0F19]/85 px-3 py-1.5 text-xs backdrop-blur-md">
              <span className="text-gray-400">Xaritada ko&apos;rsatilmoqda: </span>
              <span className="font-mono font-bold text-white">
                {filteredIncidents.length}
              </span>
            </div>
          )}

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
                    Xavf indeksi: {currentSelected.riskScore}/100
                  </span>
                  <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-[11px] text-gray-300 border border-[#1F2937]">
                    {currentSelected.status}
                  </span>
                  {currentSelected.reporter === "AI Avtopilot 24/7" && (
                    <span className="rounded-md bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#10B981] border border-[#10B981]/30">
                      AI 24/7
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIncident(null)}
                  className="rounded-lg p-1 text-gray-400 hover:bg-[#1F2937] hover:text-white transition-colors"
                  aria-label="Yopish"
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
                    <span>Inspektor izohi</span>
                  </div>
                  <p>{currentSelected.inspectorNote}</p>
                </div>
              )}

              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-[#1F2937] bg-[#0B0F19] p-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-gray-300">
                  <Building2 className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />
                  <div className="truncate">
                    <div className="text-[10px] text-gray-500">
                      Mas&apos;ul organ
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
                      Tuman / Mahalla
                    </div>
                    <div className="font-semibold text-white truncate">
                      {currentSelected.district}, {currentSelected.mahalla}
                    </div>
                  </div>
                </div>
              </div>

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
                  <span>Tasdiqlash</span>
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
                  {formatRelativeTime(currentSelected.createdAt)}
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
              const isAiAuto = inc.reporter === "AI Avtopilot 24/7";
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
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isAiAuto && (
                        <span className="shrink-0 rounded bg-[#10B981]/15 px-1 py-0.5 font-mono text-[9px] font-bold text-[#10B981]">
                          AI
                        </span>
                      )}
                      <span className="text-xs font-semibold text-white line-clamp-1">
                        {inc.title}
                      </span>
                    </div>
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
                      {inc.status}
                      <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredIncidents.length === 0 && (
              <div className="flex h-40 items-center justify-center px-4 text-center text-xs text-gray-500">
                Ushbu filtr bo&apos;yicha signallar topilmadi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
