"use client";

import { useEffect, useMemo, useState, FormEvent } from "react";
import {
  AlertOctagon,
  TrendingUp,
  Search,
  RotateCcw,
  ShieldAlert,
  Building2,
  CheckCircle2,
  Clock,
  Flame,
  FileDown,
  FileSpreadsheet,
  Mail,
  Plus,
  Send,
  X,
  Lock,
  ShieldCheck,
  KeyRound,
  MessageSquarePlus,
  Gauge,
  Info,
  Bot,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";
import { IncidentStatus, ResponsibleAgency } from "@/types/incident";
import {
  getSavedGmailSubscribers,
  saveGmailSubscribers,
} from "@/lib/emailSubscribers";
import {
  exportIncidentsToPdf,
  exportIncidentsToCsv,
} from "@/lib/exportReport";

const STATUS_OPTIONS: IncidentStatus[] = ["Yangi", "Jarayonda", "Hal qilingan"];
const AGENCIES: Array<"Barchasi" | ResponsibleAgency> = [
  "Barchasi",
  "IIV",
  "YHXB",
  "FVV",
  "Obodonlashtirish",
  "Elektr tarmoqlari",
];

const PIE_COLORS = ["#3B82F6", "#F59E0B", "#EF4444", "#10B981", "#06B6D4"];

export default function AdminDashboardPage() {
  const {
    incidents,
    updateIncidentStatus,
    updateIncidentNote,
    resetDemoData,
    configIssue,
    autopilotEnabled,
    autopilotEmailEnabled,
    nextRunInSec,
    aiGeneratedCount,
    isGeneratingRisk,
    lastAiEmailStatus,
    toggleAutopilot,
    toggleAutopilotEmail,
    triggerAiRiskNow,
  } = useIncidents();
  const {
    user,
    isAuthLoaded,
    isInspector,
    signInInspector,
    signInDemoInspector,
  } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Barchasi" | IncidentStatus>(
    "Barchasi"
  );
  const [agencyFilter, setAgencyFilter] = useState<
    "Barchasi" | ResponsibleAgency
  >("Barchasi");
  const [subscribers, setSubscribers] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [dismissConfigHint, setDismissConfigHint] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const [gateEmail, setGateEmail] = useState("inspektor@birgasafe.uz");
  const [gateCode, setGateCode] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);

  const [serverEmailStatus, setServerEmailStatus] = useState<{
    smtpConfigured: boolean;
    hasAlertEmailTo: boolean;
    serverRecipientCount: number;
    usingSenderAsFallback: boolean;
  } | null>(null);

  useEffect(() => {
    setSubscribers(getSavedGmailSubscribers());
    fetch("/api/notify-email")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.smtpConfigured === "boolean") {
          setServerEmailStatus(data);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGateError(null);
    const res = await signInInspector(gateEmail, gateCode);
    if (!res.ok) {
      setGateError(res.error || "Kirish kodi noto'g'ri.");
    }
  };

  const handleAddSubscriber = () => {
    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailFeedback("Iltimos, to'g'ri Gmail manzilini kiriting.");
      return;
    }
    if (subscribers.includes(cleaned)) {
      setEmailFeedback("Bu Gmail manzili ro'yxatda mavjud.");
      return;
    }
    const updated = [...subscribers, cleaned];
    setSubscribers(updated);
    saveGmailSubscribers(updated);
    setNewEmail("");
    setEmailFeedback(`${cleaned} avtomatik xabarnoma ro'yxatiga qo'shildi.`);
  };

  const handleRemoveSubscriber = (email: string) => {
    const updated = subscribers.filter((e) => e !== email);
    setSubscribers(updated);
    saveGmailSubscribers(updated);
  };

  const handleSendTestEmail = async () => {
    setIsSendingTest(true);
    setEmailFeedback(null);
    try {
      const res = await fetch("/api/notify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isTest: true,
          id: "BS-TEST-001",
          title: "Test xabarnoma — Birga Safe AI Markaz",
          riskScore: 88,
          riskLevel: "Yuqori",
          agency: "YHXB",
          district: "Chilonzor",
          mahalla: "Novza",
          description:
            "Ushbu xabar Birga Safe avtomatik Gmail ogohlantirish tizimi to'g'ri ishlayotganini tasdiqlash uchun yuborildi.",
          lat: 41.2915,
          lng: 69.2212,
          status: "Yangi",
          recipients: subscribers,
        }),
      });
      const data = (await res.json()) as { sent?: boolean; message?: string };
      setEmailFeedback(
        data.message ||
          (data.sent ? "Test xabar yuborildi!" : "Xabar yuborilmadi.")
      );
    } catch {
      setEmailFeedback("Test xabar yuborishda tarmoq xatosi yuz berdi.");
    } finally {
      setIsSendingTest(false);
    }
  };

  const predictiveAlerts = useMemo(() => {
    const byDistrict: Record<
      string,
      {
        district: string;
        activeCount: number;
        totalCount: number;
        avgRisk: number;
        criticalCount: number;
        topAgencies: string[];
        categories: string[];
      }
    > = {};

    for (const inc of incidents) {
      if (!byDistrict[inc.district]) {
        byDistrict[inc.district] = {
          district: inc.district,
          activeCount: 0,
          totalCount: 0,
          avgRisk: 0,
          criticalCount: 0,
          topAgencies: [],
          categories: [],
        };
      }
      const entry = byDistrict[inc.district];
      entry.totalCount += 1;
      if (inc.status !== "Hal qilingan") {
        entry.activeCount += 1;
        entry.avgRisk += inc.riskScore;
        if (inc.riskScore >= 80) entry.criticalCount += 1;
        if (!entry.topAgencies.includes(inc.agency)) {
          entry.topAgencies.push(inc.agency);
        }
        if (!entry.categories.includes(inc.subType)) {
          entry.categories.push(inc.subType);
        }
      }
    }

    return Object.values(byDistrict)
      .filter((d) => d.activeCount >= 3)
      .map((d) => ({
        ...d,
        avgRisk: Math.round(d.avgRisk / Math.max(1, d.activeCount)),
      }))
      .sort((a, b) => b.activeCount - a.activeCount || b.avgRisk - a.avgRisk);
  }, [incidents]);

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setExportToast(null);
    try {
      await exportIncidentsToPdf(incidents, predictiveAlerts);
      setExportToast("Rasmiy PDF-hisobot muvaffaqiyatli yuklab olindi.");
      setTimeout(() => setExportToast(null), 4000);
    } catch (err) {
      console.error("PDF export error:", err);
      setExportToast("PDF yaratishda xatolik yuz berdi.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    exportIncidentsToCsv(filteredIncidents);
    setExportToast("CSV (Excel) jadvali muvaffaqiyatli yuklab olindi.");
    setTimeout(() => setExportToast(null), 4000);
  };

  const districtChartData = useMemo(() => {
    const map: Record<
      string,
      { name: string; faol: number; halQilingan: number }
    > = {};
    for (const inc of incidents) {
      if (!map[inc.district]) {
        map[inc.district] = { name: inc.district, faol: 0, halQilingan: 0 };
      }
      if (inc.status === "Hal qilingan") {
        map[inc.district].halQilingan += 1;
      } else {
        map[inc.district].faol += 1;
      }
    }
    return Object.values(map).sort(
      (a, b) => b.faol + b.halQilingan - (a.faol + a.halQilingan)
    );
  }, [incidents]);

  const agencyPerformance = useMemo(() => {
    const map: Record<
      string,
      {
        name: string;
        value: number;
        resolved: number;
        inProgress: number;
        criticalActive: number;
      }
    > = {};

    for (const inc of incidents) {
      if (!map[inc.agency]) {
        map[inc.agency] = {
          name: inc.agency,
          value: 0,
          resolved: 0,
          inProgress: 0,
          criticalActive: 0,
        };
      }
      const entry = map[inc.agency];
      entry.value += 1;
      if (inc.status === "Hal qilingan") {
        entry.resolved += 1;
      } else {
        if (inc.status === "Jarayonda") entry.inProgress += 1;
        if (inc.riskScore >= 80) entry.criticalActive += 1;
      }
    }

    return Object.values(map)
      .map((item) => ({
        ...item,
        resolutionRate: Math.round(
          (item.resolved / Math.max(1, item.value)) * 100
        ),
      }))
      .sort((a, b) => b.value - a.value);
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents
      .filter((inc) => {
        if (statusFilter !== "Barchasi" && inc.status !== statusFilter) {
          return false;
        }
        if (agencyFilter !== "Barchasi" && inc.agency !== agencyFilter) {
          return false;
        }
        if (q) {
          const haystack =
            `${inc.id} ${inc.title} ${inc.district} ${inc.mahalla} ${inc.agency} ${inc.subType}`.toLowerCase();
          return haystack.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === "Hal qilingan" && b.status !== "Hal qilingan") return 1;
        if (a.status !== "Hal qilingan" && b.status === "Hal qilingan") return -1;
        return b.riskScore - a.riskScore;
      });
  }, [incidents, searchQuery, statusFilter, agencyFilter]);

  const openNoteEditor = (id: string, currentNote?: string) => {
    setEditingNoteId(id);
    setNoteDraft(currentNote || "");
  };

  const saveNoteEditor = () => {
    if (!editingNoteId) return;
    updateIncidentNote(editingNoteId, noteDraft);
    setEditingNoteId(null);
    setNoteDraft("");
  };

  if (isAuthLoaded && !isInspector) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-lg items-center justify-center px-4 py-10">
        <div className="w-full rounded-2xl border border-[#1F2937] bg-[#111827] p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#3B82F6]">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-white">
              Inspektor &amp; Prediktiv Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-gray-400">
              Ushbu bo&apos;lim faqat vakolatli inspektorlar uchun himoyalangan. Signallarni boshqarish va hisobot yuklash uchun inspektor sifatida kiring.
            </p>
            {user && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1 text-[11px] text-[#FCD34D]">
                <span>
                  Hozirgi rolingiz: <strong>{user.role}</strong>
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleGateSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-400">
                Xizmat email
              </label>
              <input
                type="email"
                required
                value={gateEmail}
                onChange={(e) => setGateEmail(e.target.value)}
                className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3.5 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-400">
                Inspektor kodi{" "}
                <span className="font-mono text-[11px] text-[#93C5FD]">
                  (Demo: BIRGA2026)
                </span>
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                <input
                  type="password"
                  required
                  value={gateCode}
                  onChange={(e) => setGateCode(e.target.value)}
                  placeholder="BIRGA2026"
                  className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            {gateError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2 text-xs text-[#EF4444]">
                {gateError}
              </div>
            )}

            <button
              type="submit"
              className="btn-sheen w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Inspektor sifatida kirish</span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-[#1F2937]" />
            <span className="absolute bg-[#111827] px-3 text-[11px] text-gray-500">
              yoki tezkor ko&apos;rish
            </span>
          </div>

          <button
            type="button"
            onClick={signInDemoInspector}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 py-2.5 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Demo Inspektor sifatida darhol ochish</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Inspektor &amp; Prediktiv Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            24/7 AI xavf klasterlarini oldindan aniqlash, idoralararo muvofiqlashtirish va tezkor boshqaruv
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#3B82F6]/20 hover:bg-[#2563EB] disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            <span>
              {isExportingPdf ? "PDF yaratilmoqda..." : "PDF-hisobot yuklash"}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV (Excel)</span>
          </button>
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-gray-300 hover:border-gray-600 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Demo tiklash</span>
          </button>
        </div>
      </div>

      {/* Export Toast */}
      {exportToast && (
        <div className="animate-slide-up-pop rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-2.5 text-xs font-medium text-[#10B981] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportToast}</span>
        </div>
      )}

      {/* AI Autopilot 24/7 Control Card */}
      <section className="rounded-2xl border border-[#10B981]/35 bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]">
            <Bot className={`h-5 w-5 ${isGeneratingRisk ? "animate-spin" : ""}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                AI Avtopilot 24/7 Dvigateli
              </h2>
              <span className="rounded-md bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#10B981] border border-[#10B981]/30">
                {autopilotEnabled ? `FAOL • ${nextRunInSec}s` : "PAUZA"}
              </span>
              <span className="rounded-md bg-[#3B82F6]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#93C5FD]">
                AI yaratgan: {aiGeneratedCount} ta
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Server Cron (har 30 daq, 24/7) + Jonli AI-skaner yangi xavflarni avtomatik xaritaga joylaydi va Gmailga yuboradi.
            </p>
            {lastAiEmailStatus && (
              <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#93C5FD]">
                <Mail className="h-3 w-3 shrink-0" />
                <span>{lastAiEmailStatus}</span>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleAutopilotEmail}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              autopilotEmailEnabled
                ? "border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#93C5FD] hover:bg-[#3B82F6]/25"
                : "border-[#1F2937] bg-[#0B0F19] text-gray-400 hover:text-white"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Gmail 24/7: {autopilotEmailEnabled ? "FAOL" : "O'CHIQ"}</span>
          </button>
          <button
            type="button"
            onClick={() => void triggerAiRiskNow("admin")}
            disabled={isGeneratingRisk}
            className="btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-[#0B0F19] hover:bg-[#059669] hover:text-white disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {isGeneratingRisk ? "AI yaratmoqda..." : "Hozir AI risk + Gmail"}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleAutopilot}
            className="rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3.5 py-2 text-xs font-semibold text-gray-200 hover:border-gray-600"
          >
            {autopilotEnabled ? "Pauza qilish" : "24/7 Yoqish"}
          </button>
        </div>
      </section>

      {/* Optional Supabase Config Diagnostic Notice */}
      {configIssue === "dashboard_url" && !dismissConfigHint && (
        <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs text-[#FCD34D] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Vercel sozlamasidagi NEXT_PUBLIC_SUPABASE_URL da Supabase Dashboard manzili ko&apos;rsatilgan. Bulutli Realtime sinxronlash uchun uni loyiha API manziliga (https://&lt;project-ref&gt;.supabase.co) almashtiring. Hozir tizim xatosiz Lokal rejimda ishlamoqda.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissConfigHint(true)}
            className="text-[#FCD34D]/70 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Block 1: Prediktiv ogohlantirishlar */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <AlertOctagon className="h-5 w-5 shrink-0 text-[#EF4444]" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              Prediktiv ogohlantirishlar (3+ faol signal klasterlari)
            </h2>
          </div>
          <span className="whitespace-nowrap shrink-0 rounded-md bg-[#EF4444]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#EF4444] border border-[#EF4444]/30">
            {predictiveAlerts.length} ta kritik zona
          </span>
        </div>

        {predictiveAlerts.length === 0 ? (
          <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 p-5 flex items-center gap-3 text-sm text-[#10B981]">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              Hozirda 3 va undan ortiq faol signal to&apos;plangan kritik tumanlar mavjud emas. Vaziyat barqaror.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {predictiveAlerts.map((alert) => (
              <div
                key={alert.district}
                className="cmd-card animate-fade-up animate-alert-glow relative overflow-hidden rounded-2xl border border-[#EF4444]/45 bg-gradient-to-br from-[#EF4444]/15 via-[#111827] to-[#111827] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EF4444]/20 text-[#EF4444]">
                      <Flame className="h-4 w-4 animate-pulse" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {alert.district} tumani
                      </h3>
                      <span className="text-[11px] font-mono text-[#EF4444]">
                        KRITIK KLASTER
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-bold text-[#EF4444]">
                      {alert.activeCount}
                    </div>
                    <div className="text-[10px] text-gray-400">faol signal</div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-gray-300 leading-relaxed">
                  Ushbu hududda{" "}
                  <strong className="text-white">{alert.activeCount} ta</strong>{" "}
                  faol xavf signali to&apos;plangan (o&apos;rtacha xavf:{" "}
                  <strong className="text-[#EF4444]">{alert.avgRisk}/100</strong>).{" "}
                  {alert.topAgencies.slice(0, 2).join(" va ")} qo&apos;shma reydini boshlash tavsiya etiladi.
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {alert.topAgencies.map((ag) => (
                    <span
                      key={ag}
                      className="rounded-md border border-[#EF4444]/30 bg-[#0B0F19]/80 px-2 py-0.5 text-[10px] font-medium text-gray-200"
                    >
                      {ag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Block 1.5: Agency SLA & Performance Scorecard */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-[#10B981]" />
            <h2 className="text-sm font-semibold text-white">
              Idoralararo ijro samaradorligi (SLA Reytingi)
            </h2>
          </div>
          <span className="text-[11px] text-gray-500">
            Hal qilinish ko&apos;rsatkichi
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {agencyPerformance.map((ag) => (
            <div
              key={ag.name}
              className="rounded-xl border border-[#1F2937] bg-[#0B0F19] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-bold text-white">
                  {ag.name}
                </span>
                <span className="font-mono text-xs font-bold text-[#10B981]">
                  {ag.resolutionRate}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F2937]">
                <div
                  className="h-full rounded-full bg-[#10B981] transition-all duration-500"
                  style={{ width: `${Math.max(6, ag.resolutionRate)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-400">
                <span>
                  Jami: <strong className="text-gray-200">{ag.value}</strong>
                </span>
                <span
                  className={
                    ag.criticalActive > 0 ? "text-[#EF4444]" : "text-[#10B981]"
                  }
                >
                  {ag.criticalActive > 0
                    ? `${ag.criticalActive} kritik`
                    : "Barqaror"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Block 2: Analytics Charts (Recharts) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="text-sm font-semibold text-white">
                Tumanlar kesimida signallar dinamikasi
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-gray-400">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#EF4444]" /> Faol
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#10B981]" /> Hal qilingan
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={districtChartData}
                margin={{ top: 5, right: 12, left: -18, bottom: 26 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1F2937"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-28}
                  textAnchor="end"
                  height={62}
                  tick={{ fill: "#9CA3AF", fontSize: 10 }}
                  axisLine={{ stroke: "#1F2937" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#9CA3AF", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0B0F19",
                    borderColor: "#1F2937",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F3F4F6",
                  }}
                />
                <Bar
                  dataKey="faol"
                  name="Faol signallar"
                  stackId="a"
                  fill="#EF4444"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="halQilingan"
                  name="Hal qilingan"
                  stackId="a"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="text-sm font-semibold text-white">
              Mas&apos;ul organlar bo&apos;yicha taqsimot
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={agencyPerformance}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {agencyPerformance.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        stroke="#111827"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B0F19",
                      borderColor: "#1F2937",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#F3F4F6",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5">
              {agencyPerformance.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                      }}
                    />
                    <span className="text-gray-300 truncate">{item.name}</span>
                  </div>
                  <span className="font-mono font-bold text-white ml-2">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Block 2.5: Avtomatik Gmail xabarnomalar */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Avtomatik Gmail xabarnomalar
              </h2>
              <p className="text-[11px] text-gray-400">
                Yangi signal yuborilganda quyidagi Gmail manzillariga avtomatik xabar jo&apos;natiladi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={isSendingTest}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3 py-1.5 text-xs font-semibold text-[#3B82F6] hover:bg-[#3B82F6]/25 disabled:opacity-50 transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {isSendingTest ? "Yuborilmoqda..." : "Test Gmail yuborish"}
            </span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddSubscriber();
            }}
            placeholder="Yangi Gmail manzilini kiriting (masalan: inspektor@gmail.com)"
            className="flex-1 rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddSubscriber}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Qo&apos;shish</span>
          </button>
        </div>

        {subscribers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {subscribers.map((email) => (
              <span
                key={email}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 text-xs text-gray-200"
              >
                <span>{email}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSubscriber(email)}
                  className="text-gray-500 hover:text-[#EF4444]"
                  aria-label="O'chirish"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {emailFeedback && (
          <div className="rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-3 py-2 text-xs text-[#93C5FD]">
            {emailFeedback}
          </div>
        )}

        {serverEmailStatus && (
          <div
            className={`rounded-lg border px-3 py-2 text-[11px] ${
              serverEmailStatus.smtpConfigured && serverEmailStatus.hasAlertEmailTo
                ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#A7F3D0]"
                : serverEmailStatus.smtpConfigured
                ? "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FCD34D]"
                : "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]"
            }`}
          >
            {serverEmailStatus.smtpConfigured &&
            serverEmailStatus.hasAlertEmailTo ? (
              <span>
                24/7 Server Gmail: <strong>FAOL</strong> — brauzer yopiq bo&apos;lsa ham har 15 daqiqada AI xabarlari Vercel&apos;dagi{" "}
                <code>ALERT_EMAIL_TO</code> ({serverEmailStatus.serverRecipientCount} ta manzil) ga yuboriladi.
              </span>
            ) : serverEmailStatus.smtpConfigured ? (
              <span>
                Gmail SMTP ulangan, lekin brauzer yopiq holatda 24/7 shaxsiy Gmailingizga kelishi uchun Vercel → Environment Variables ga{" "}
                <strong>ALERT_EMAIL_TO</strong> qo&apos;shing (hozir fon rejimida faqat <code>GMAIL_USER</code> ga yuboriladi).
              </span>
            ) : (
              <span>
                Gmail SMTP hali sozlanmagan (Vercel&apos;da <code>GMAIL_USER</code>, <code>GMAIL_APP_PASSWORD</code> va <code>ALERT_EMAIL_TO</code> kiriting).
              </span>
            )}
          </div>
        )}
      </section>

      {/* Block 3: Inspector Management Registry */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#1F2937] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-white">
              Barcha signallar reyestri ({filteredIncidents.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tuman, ID yoki muammo qidirish..."
                className="w-full sm:w-64 rounded-lg border border-[#1F2937] bg-[#0B0F19] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "Barchasi" | IncidentStatus)
              }
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-gray-200 focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="Barchasi">Barcha statuslar</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={agencyFilter}
              onChange={(e) =>
                setAgencyFilter(
                  e.target.value as "Barchasi" | ResponsibleAgency
                )
              }
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-gray-200 focus:border-[#3B82F6] focus:outline-none"
            >
              {AGENCIES.map((ag) => (
                <option key={ag} value={ag}>
                  {ag === "Barchasi" ? "Barcha organlar" : ag}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Inspector Note Editor */}
        {editingNoteId && (
          <div className="border-b border-[#3B82F6]/30 bg-[#3B82F6]/10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#93C5FD] shrink-0">
              {editingNoteId}:
            </span>
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Inspektor javobi (masalan: Brigada chiqarildi, qopqoq o'rnatildi)"
              className="flex-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveNoteEditor}
                className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#0B0F19] hover:bg-[#059669] hover:text-white"
              >
                Saqlash
              </button>
              <button
                type="button"
                onClick={() => setEditingNoteId(null)}
                className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-gray-300"
              >
                Bekor
              </button>
            </div>
          </div>
        )}

        {/* Mobile Card View (< md) */}
        <div className="divide-y divide-[#1F2937]/70 md:hidden">
          {filteredIncidents.map((inc) => {
            const isResolved = inc.status === "Hal qilingan";
            const scoreStyle = isResolved
              ? "text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30"
              : inc.riskScore >= 80
              ? "text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30"
              : "text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30";

            return (
              <div key={inc.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-gray-400">
                      {inc.id} • {inc.category}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-white">
                      {inc.title}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${scoreStyle}`}
                  >
                    {inc.riskScore}/100
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                  <span>
                    {inc.district}, {inc.mahalla}
                  </span>
                  <span>•</span>
                  <span className="rounded border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-1.5 py-0.5 font-medium text-[#3B82F6]">
                    {inc.agency}
                  </span>
                </div>

                {inc.inspectorNote && (
                  <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1.5 text-[11px] text-[#A7F3D0]">
                    {inc.inspectorNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] p-1">
                    {STATUS_OPTIONS.map((st) => {
                      const active = inc.status === st;
                      const activeClass =
                        st === "Hal qilingan"
                          ? "bg-[#10B981] text-[#0B0F19] font-semibold"
                          : st === "Jarayonda"
                          ? "bg-[#F59E0B] text-[#0B0F19] font-semibold"
                          : "bg-[#3B82F6] text-white font-semibold";
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateIncidentStatus(inc.id, st)}
                          className={`rounded-md px-2 py-1 text-[11px] transition-all ${
                            active
                              ? activeClass
                              : "text-gray-400 hover:text-white"
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => openNoteEditor(inc.id, inc.inspectorNote)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1.5 text-[11px] text-gray-300 hover:border-[#3B82F6]/50 hover:text-white"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span>Izoh</span>
                  </button>
                </div>
              </div>
            );
          })}
          {filteredIncidents.length === 0 && (
            <div className="px-4 py-10 text-center text-xs text-gray-500">
              Qidiruv natijasi bo&apos;yicha signallar topilmadi.
            </div>
          )}
        </div>

        {/* Desktop Table View (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] bg-[#0B0F19]/80 text-[11px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="px-4 py-3">ID va Signal</th>
                <th className="px-4 py-3">Tuman / Mahalla</th>
                <th className="px-4 py-3">Mas&apos;ul organ</th>
                <th className="px-4 py-3">Xavf indeksi</th>
                <th className="px-4 py-3">Status va Izoh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]/70">
              {filteredIncidents.map((inc) => {
                const isResolved = inc.status === "Hal qilingan";
                const scoreStyle = isResolved
                  ? "text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30"
                  : inc.riskScore >= 80
                  ? "text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30"
                  : "text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/30";

                return (
                  <tr
                    key={inc.id}
                    className="hover:bg-[#1F2937]/30 transition-colors"
                  >
                    <td className="px-4 py-3 max-w-sm">
                      <div className="font-mono text-[10px] text-gray-400">
                        {inc.id} {"\u2022"} {inc.category}
                      </div>
                      <div className="font-semibold text-white mt-0.5 line-clamp-1">
                        {inc.title}
                      </div>
                      <div className="text-[11px] text-gray-400 line-clamp-1 mt-0.5">
                        {inc.address}
                      </div>
                      {inc.inspectorNote && (
                        <div className="mt-1 text-[11px] text-[#10B981] line-clamp-1">
                          ✓ {inc.inspectorNote}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-gray-200">
                        {inc.district}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {inc.mahalla}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-2 py-0.5 font-medium text-[#3B82F6]">
                        {inc.agency}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono font-bold ${scoreStyle}`}
                      >
                        {inc.riskScore} / 100
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] p-1">
                          {STATUS_OPTIONS.map((st) => {
                            const active = inc.status === st;
                            const activeClass =
                              st === "Hal qilingan"
                                ? "bg-[#10B981] text-[#0B0F19] font-semibold"
                                : st === "Jarayonda"
                                ? "bg-[#F59E0B] text-[#0B0F19] font-semibold"
                                : "bg-[#3B82F6] text-white font-semibold";
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => updateIncidentStatus(inc.id, st)}
                                className={`rounded-md px-2 py-1 text-[11px] transition-all flex items-center gap-1 ${
                                  active
                                    ? activeClass
                                    : "text-gray-400 hover:text-white"
                                }`}
                              >
                                {st === "Jarayonda" && active && (
                                  <Clock className="h-3 w-3" />
                                )}
                                {st === "Hal qilingan" && active && (
                                  <CheckCircle2 className="h-3 w-3" />
                                )}
                                <span>{st}</span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openNoteEditor(inc.id, inc.inspectorNote)
                          }
                          title="Inspektor izohi"
                          className="rounded-lg border border-[#1F2937] bg-[#0B0F19] p-1.5 text-gray-400 hover:border-[#3B82F6]/50 hover:text-white transition-colors"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredIncidents.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-gray-500"
                  >
                    Qidiruv natijasi bo&apos;yicha signallar topilmadi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
