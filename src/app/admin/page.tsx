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
import { useLanguage } from "@/context/LanguageContext";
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
  } = useIncidents();
  const {
    user,
    isAuthLoaded,
    isInspector,
    signInInspector,
    signInDemoInspector,
  } = useAuth();
  const { t, translateStatus, translateCategory } = useLanguage();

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

  // Inspector note editor state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  // Inspector Access Gate form state
  const [gateEmail, setGateEmail] = useState("inspektor@birgasafe.uz");
  const [gateCode, setGateCode] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    setSubscribers(getSavedGmailSubscribers());
  }, []);

  const handleGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGateError(null);
    const res = await signInInspector(gateEmail, gateCode);
    if (!res.ok) {
      setGateError(
        res.error || t("Kirish kodi noto'g'ri.", "Неверный код доступа.")
      );
    }
  };

  const handleAddSubscriber = () => {
    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailFeedback(
        t(
          "Iltimos, to'g'ri Gmail manzilini kiriting.",
          "Пожалуйста, введите корректный Gmail-адрес."
        )
      );
      return;
    }
    if (subscribers.includes(cleaned)) {
      setEmailFeedback(
        t(
          "Bu Gmail manzili ro'yxatda mavjud.",
          "Этот Gmail-адрес уже есть в списке."
        )
      );
      return;
    }
    const updated = [...subscribers, cleaned];
    setSubscribers(updated);
    saveGmailSubscribers(updated);
    setNewEmail("");
    setEmailFeedback(
      t(
        `${cleaned} avtomatik xabarnoma ro'yxatiga qo'shildi.`,
        `${cleaned} добавлен в список автоматических уведомлений.`
      )
    );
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
          (data.sent
            ? t("Test xabar yuborildi!", "Тестовое письмо отправлено!")
            : t("Xabar yuborilmadi.", "Письмо не отправлено."))
      );
    } catch {
      setEmailFeedback(
        t(
          "Test xabar yuborishda tarmoq xatosi yuz berdi.",
          "Ошибка сети при отправке тестового письма."
        )
      );
    } finally {
      setIsSendingTest(false);
    }
  };

  // Predictive Alerts: districts with 3+ active signals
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
      setExportToast(
        t(
          "Rasmiy PDF-hisobot muvaffaqiyatli yuklab olindi.",
          "Официальный PDF-отчёт успешно скачан."
        )
      );
      setTimeout(() => setExportToast(null), 4000);
    } catch (err) {
      console.error("PDF export error:", err);
      setExportToast(
        t("PDF yaratishda xatolik yuz berdi.", "Ошибка генерации PDF.")
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    exportIncidentsToCsv(filteredIncidents);
    setExportToast(
      t(
        "CSV (Excel) jadvali muvaffaqiyatli yuklab olindi.",
        "Таблица CSV (Excel) успешно скачана."
      )
    );
    setTimeout(() => setExportToast(null), 4000);
  };

  // Bar Chart Data: District breakdown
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

  // Pie Chart + SLA Agency Performance Data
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
        activeRate: Math.round(
          ((item.resolved + item.inProgress * 0.5) / Math.max(1, item.value)) *
            100
        ),
      }))
      .sort((a, b) => b.value - a.value);
  }, [incidents]);

  // Filtered Incidents Table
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

  // Role-based Access Gate for unauthenticated / non-inspector users
  if (isAuthLoaded && !isInspector) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-lg items-center justify-center px-4 py-10">
        <div className="w-full rounded-2xl border border-[#1F2937] bg-[#111827] p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#3B82F6]">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-white">
              {t(
                "Inspektor & Prediktiv Dashboard",
                "Панель инспектора и предиктивной аналитики"
              )}
            </h1>
            <p className="text-xs sm:text-sm text-gray-400">
              {t(
                "Ushbu bo'lim faqat vakolatli inspektorlar uchun himoyalangan. Signallarni boshqarish va hisobot yuklash uchun inspektor sifatida kiring.",
                "Этот раздел защищён ролью инспектора. Войдите как инспектор для управления статусами и выгрузки отчётов."
              )}
            </p>
            {user && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-1 text-[11px] text-[#FCD34D]">
                <span>
                  {t("Hozirgi rolingiz:", "Ваша текущая роль:")}{" "}
                  <strong>{user.role}</strong>
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleGateSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-400">
                {t("Xizmat email", "Служебный email")}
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
                {t("Inspektor kodi", "Код доступа инспектора")}{" "}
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
              <span>
                {t("Inspektor sifatida kirish", "Войти как инспектор")}
              </span>
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-[#1F2937]" />
            <span className="absolute bg-[#111827] px-3 text-[11px] text-gray-500">
              {t("yoki tezkor ko'rish", "или быстрый просмотр")}
            </span>
          </div>

          <button
            type="button"
            onClick={signInDemoInspector}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 py-2.5 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {t(
                "Demo Inspektor sifatida darhol ochish",
                "Войти в 1 клик как Демо-инспектор"
              )}
            </span>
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
            {t(
              "Inspektor & Prediktiv Dashboard",
              "Панель инспектора и предиктивной аналитики"
            )}
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            {t(
              "Xavf klasterlarini oldindan aniqlash, idoralararo muvofiqlashtirish va tezkor boshqaruv",
              "Раннее выявление кластеров риска, межведомственная координация и оперативное управление"
            )}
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
              {isExportingPdf
                ? t("PDF yaratilmoqda...", "Создание PDF...")
                : t("PDF-hisobot yuklash", "Скачать PDF-отчёт")}
            </span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-3.5 py-2 text-xs font-semibold text-[#10B981] hover:bg-[#10B981]/20 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{t("CSV (Excel)", "CSV (Excel)")}</span>
          </button>
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-gray-300 hover:border-gray-600 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t("Demo tiklash", "Сброс демо")}</span>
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

      {/* Optional Supabase Config Diagnostic Notice (only if misconfigured dashboard URL) */}
      {configIssue === "dashboard_url" && !dismissConfigHint && (
        <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs text-[#FCD34D] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              {t(
                "Vercel sozlamasidagi NEXT_PUBLIC_SUPABASE_URL da Supabase Dashboard manzili ko'rsatilgan. Bulutli Realtime sinxronlash uchun uni loyiha API manziliga (https://<project-ref>.supabase.co) almashtiring. Hozir tizim xatosiz Lokal rejimda ishlamoqda.",
                "В переменной NEXT_PUBLIC_SUPABASE_URL на Vercel указан URL панели Supabase вместо API проекта (https://<project-ref>.supabase.co). Сейчас система стабильно работает в локальном режиме."
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissConfigHint(true)}
            className="text-[#FCD34D]/70 hover:text-white"
            aria-label={t("Yopish", "Закрыть")}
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
              {t(
                "Prediktiv ogohlantirishlar (3+ faol signal klasterlari)",
                "Предиктивные предупреждения (кластеры 3+ активных сигналов)"
              )}
            </h2>
          </div>
          <span className="whitespace-nowrap shrink-0 rounded-md bg-[#EF4444]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#EF4444] border border-[#EF4444]/30">
            {predictiveAlerts.length} {t("ta kritik zona", "крит. зон")}
          </span>
        </div>

        {predictiveAlerts.length === 0 ? (
          <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 p-5 flex items-center gap-3 text-sm text-[#10B981]">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              {t(
                "Hozirda 3 va undan ortiq faol signal to'plangan kritik tumanlar mavjud emas. Vaziyat barqaror.",
                "Сейчас нет критических районов с 3 и более активными сигналами. Ситуация стабильна."
              )}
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
                        {alert.district} {t("tumani", "р-н")}
                      </h3>
                      <span className="text-[11px] font-mono text-[#EF4444]">
                        {t("KRITIK KLASTER", "КРИТ. КЛАСТЕР")}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-bold text-[#EF4444]">
                      {alert.activeCount}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {t("faol signal", "активных")}
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-gray-300 leading-relaxed">
                  {t(
                    `Ushbu hududda ${alert.activeCount} ta faol xavf signali to'plangan (o'rtacha xavf: ${alert.avgRisk}/100). ${alert.topAgencies
                      .slice(0, 2)
                      .join(" va ")} qo'shma reydini boshlash tavsiya etiladi.`,
                    `В этом районе накопилось ${alert.activeCount} активных сигналов (средний риск: ${alert.avgRisk}/100). Рекомендуется совместный рейд ${alert.topAgencies
                      .slice(0, 2)
                      .join(" и ")}.`
                  )}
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
              {t(
                "Idoralararo ijro samaradorligi (SLA Reytingi)",
                "Эффективность ведомств (SLA-рейтинг)"
              )}
            </h2>
          </div>
          <span className="text-[11px] text-gray-500">
            {t("Hal qilinish ko'rsatkichi", "Процент исполнения")}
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
                  {t("Jami:", "Всего:")} <strong className="text-gray-200">{ag.value}</strong>
                </span>
                <span className={ag.criticalActive > 0 ? "text-[#EF4444]" : "text-[#10B981]"}>
                  {ag.criticalActive > 0
                    ? `${ag.criticalActive} ${t("kritik", "крит.")}`
                    : t("Barqaror", "Стабильно")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Block 2: Analytics Charts (Recharts) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* District Bar Chart — all X-axis labels visible (interval=0, angled) */}
        <div className="lg:col-span-7 rounded-2xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="text-sm font-semibold text-white">
                {t(
                  "Tumanlar kesimida signallar dinamikasi",
                  "Динамика сигналов по районам"
                )}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-gray-400">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#EF4444]" />{" "}
                {t("Faol", "Активные")}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm bg-[#10B981]" />{" "}
                {t("Hal qilingan", "Решённые")}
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
                  name={t("Faol signallar", "Активные сигналы")}
                  stackId="a"
                  fill="#EF4444"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="halQilingan"
                  name={t("Hal qilingan", "Решённые")}
                  stackId="a"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Agency Donut Chart */}
        <div className="lg:col-span-5 rounded-2xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="text-sm font-semibold text-white">
              {t(
                "Mas'ul organlar bo'yicha taqsimot",
                "Распределение по ведомствам"
              )}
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
                {t("Avtomatik Gmail xabarnomalar", "Автоматические Gmail-уведомления")}
              </h2>
              <p className="text-[11px] text-gray-400">
                {t(
                  "Yangi signal yuborilganda quyidagi Gmail manzillariga avtomatik xabar jo'natiladi",
                  "При поступлении нового сигнала уведомления отправляются на указанные адреса"
                )}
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
              {isSendingTest
                ? t("Yuborilmoqda...", "Отправка...")
                : t("Test Gmail yuborish", "Тест Gmail")}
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
            placeholder={t(
              "Yangi Gmail manzilini kiriting (masalan: inspektor@gmail.com)",
              "Введите Gmail (например: inspektor@gmail.com)"
            )}
            className="flex-1 rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddSubscriber}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t("Qo'shish", "Добавить")}</span>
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
                  aria-label={t("O'chirish", "Удалить")}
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
      </section>

      {/* Block 3: Inspector Management Registry (Responsive Cards on Mobile + Table on Desktop) */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#1F2937] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-white">
              {t("Barcha signallar reyestri", "Реестр всех сигналов")} (
              {filteredIncidents.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  "Tuman, ID yoki muammo qidirish...",
                  "Поиск по району, ID или проблеме..."
                )}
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
              <option value="Barchasi">
                {t("Barcha statuslar", "Все статусы")}
              </option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {translateStatus(st)}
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
                  {ag === "Barchasi"
                    ? t("Barcha organlar", "Все ведомства")
                    : ag}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Inspector Note Modal/Bar */}
        {editingNoteId && (
          <div className="border-b border-[#3B82F6]/30 bg-[#3B82F6]/10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#93C5FD] shrink-0">
              {editingNoteId}:
            </span>
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder={t(
                "Inspektor javobi (masalan: Brigada chiqarildi, qopqoq o'rnatildi)",
                "Ответ инспектора (например: Бригада выехала, люк закрыт)"
              )}
              className="flex-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveNoteEditor}
                className="rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#0B0F19] hover:bg-[#059669] hover:text-white"
              >
                {t("Saqlash", "Сохранить")}
              </button>
              <button
                type="button"
                onClick={() => setEditingNoteId(null)}
                className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1.5 text-xs text-gray-300"
              >
                {t("Bekor", "Отмена")}
              </button>
            </div>
          </div>
        )}

        {/* Mobile Card View (< md) — zero horizontal overflow on 390px */}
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
                      {inc.id} • {translateCategory(inc.category)}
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
                          {translateStatus(st)}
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
                    <span>{t("Izoh", "Заметка")}</span>
                  </button>
                </div>
              </div>
            );
          })}
          {filteredIncidents.length === 0 && (
            <div className="px-4 py-10 text-center text-xs text-gray-500">
              {t(
                "Qidiruv natijasi bo'yicha signallar topilmadi.",
                "По вашему запросу сигналов не найдено."
              )}
            </div>
          )}
        </div>

        {/* Desktop Table View (md+) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] bg-[#0B0F19]/80 text-[11px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="px-4 py-3">{t("ID va Signal", "ID и Сигнал")}</th>
                <th className="px-4 py-3">
                  {t("Tuman / Mahalla", "Район / Махалля")}
                </th>
                <th className="px-4 py-3">
                  {t("Mas'ul organ", "Ведомство")}
                </th>
                <th className="px-4 py-3">
                  {t("Xavf indeksi", "Индекс риска")}
                </th>
                <th className="px-4 py-3">
                  {t("Status va Izoh", "Статус и Заметка")}
                </th>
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
                        {inc.id} {"\u2022"} {translateCategory(inc.category)}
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
                                <span>{translateStatus(st)}</span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openNoteEditor(inc.id, inc.inspectorNote)
                          }
                          title={t("Inspektor izohi", "Заметка инспектора")}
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
                    {t(
                      "Qidiruv natijasi bo'yicha signallar topilmadi.",
                      "По вашему запросу сигналов не найдено."
                    )}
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
