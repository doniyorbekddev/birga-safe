"use client";

import { useEffect, useMemo, useState } from "react";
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
  Mail,
  Plus,
  Send,
  X,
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
import { IncidentStatus, ResponsibleAgency } from "@/types/incident";
import {
  getSavedGmailSubscribers,
  saveGmailSubscribers,
} from "@/lib/emailSubscribers";

const STATUS_OPTIONS: IncidentStatus[] = ["Yangi", "Jarayonda", "Hal qilingan"];
const AGENCIES: Array<"Barchasi" | ResponsibleAgency> = [
  "Barchasi",
  "IIV",
  "YHXB",
  "FVV",
  "Obodonlashtirish",
  "Elektr tarmoqlari",
];

const PIE_COLORS = ["#3B82F6", "#F59E0B", "#EF4444", "#10B981", "#8B5CF6"];

export default function AdminDashboardPage() {
  const { incidents, updateIncidentStatus, resetDemoData } = useIncidents();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Barchasi" | IncidentStatus>(
    "Barchasi"
  );
  const [agencyFilter, setAgencyFilter] = useState<
    "Barchasi" | ResponsibleAgency
  >("Barchasi");
  const [printTimestamp, setPrintTimestamp] = useState<string>("");
  const [subscribers, setSubscribers] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);

  useEffect(() => {
    setSubscribers(getSavedGmailSubscribers());
  }, []);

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

  const formatReportDate = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  };

  const handlePrintReport = () => {
    setPrintTimestamp(formatReportDate(new Date()));
    setTimeout(() => {
      window.print();
    }, 50);
  };

  const kpiStats = useMemo(() => {
    const total = incidents.length;
    const highRisk = incidents.filter(
      (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
    ).length;
    const inProgress = incidents.filter((i) => i.status === "Jarayonda").length;
    const resolved = incidents.filter((i) => i.status === "Hal qilingan").length;
    return { total, highRisk, inProgress, resolved };
  }, [incidents]);

  const allSortedByRisk = useMemo(() => {
    return [...incidents].sort((a, b) => b.riskScore - a.riskScore);
  }, [incidents]);

  // 1. Predictive Alerts: districts with 3+ active signals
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

  // 2. Bar Chart Data: District breakdown
  const districtChartData = useMemo(() => {
    const map: Record<string, { name: string; faol: number; halQilingan: number }> =
      {};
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

  // 3. Pie Chart Data: Agency workload
  const agencyChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inc of incidents) {
      map[inc.agency] = (map[inc.agency] || 0) + 1;
    }
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [incidents]);

  // 4. Filtered Incidents Table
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
        // Put unresolved high-risk items first
        if (a.status === "Hal qilingan" && b.status !== "Hal qilingan") return 1;
        if (a.status !== "Hal qilingan" && b.status === "Hal qilingan") return -1;
        return b.riskScore - a.riskScore;
      });
  }, [incidents, searchQuery, statusFilter, agencyFilter]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 print:max-w-none print:p-0">
      {/* Interactive Dark Mode Dashboard (Hidden when printing) */}
      <div className="space-y-6 print:hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Inspektor &amp; Prediktiv Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            Xavf klasterlarini oldindan aniqlash, idoralararo muvofiqlashtirish va tezkor boshqaruv
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePrintReport}
            className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#3B82F6]/20 hover:bg-[#2563EB]"
          >
            <FileDown className="h-4 w-4" />
            <span>PDF-hisobot yuklash</span>
          </button>
          <button
            onClick={resetDemoData}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-gray-300 hover:border-gray-600 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Demo ma&apos;lumotlarni tiklash</span>
          </button>
        </div>
      </div>

      {/* Block 1: Prediktiv ogohlantirishlar */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-5 w-5 text-[#EF4444]" />
            <h2 className="text-base font-bold text-white">
              Prediktiv ogohlantirishlar (3+ faol signal klasterlari)
            </h2>
          </div>
          <span className="rounded-md bg-[#EF4444]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#EF4444] border border-[#EF4444]/30">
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
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/20 text-[#EF4444]">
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
                  <div className="text-right">
                    <div className="font-mono text-xl font-bold text-[#EF4444]">
                      {alert.activeCount}
                    </div>
                    <div className="text-[10px] text-gray-400">faol signal</div>
                  </div>
                </div>

                <p className="mt-3 text-xs text-gray-300 leading-relaxed">
                  Ushbu hududda{" "}
                  <strong className="text-white">{alert.activeCount} ta</strong>{" "}
                  faol xavf signali to&apos;plangan (o&apos;rtacha Risk Score:{" "}
                  <strong className="text-[#EF4444]">{alert.avgRisk}/100</strong>).{" "}
                  {alert.topAgencies.slice(0, 2).join(" va ")} tezkor qo&apos;shma reydini boshlash tavsiya etiladi.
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

      {/* Block 1.5: Avtomatik Gmail xabarnomalar */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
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
            onClick={handleSendTestEmail}
            disabled={isSendingTest}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3 py-1.5 text-xs font-semibold text-[#3B82F6] hover:bg-[#3B82F6]/25 disabled:opacity-50 transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isSendingTest ? "Yuborilmoqda..." : "Test Gmail yuborish"}</span>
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
      </section>

      {/* Block 2: Analytics Charts (Recharts) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* District Bar Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between">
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

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={districtChartData}
                margin={{ top: 5, right: 10, left: -20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#9CA3AF", fontSize: 11 }}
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

        {/* Agency Donut Chart */}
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
                    data={agencyChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {agencyChartData.map((entry, idx) => (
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
              {agencyChartData.map((item, idx) => (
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

      {/* Block 3: Inspector Management Table */}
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

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1F2937] bg-[#0B0F19]/80 text-[11px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="px-4 py-3">ID &amp; Signal</th>
                <th className="px-4 py-3">Tuman / Mahalla</th>
                <th className="px-4 py-3">Mas&apos;ul organ</th>
                <th className="px-4 py-3">Risk Score</th>
                <th className="px-4 py-3">Statusni boshqarish</th>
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
                      <div className="font-mono text-[10px] text-gray-500">
                        {inc.id} • {inc.category}
                      </div>
                      <div className="font-semibold text-white mt-0.5 line-clamp-1">
                        {inc.title}
                      </div>
                      <div className="text-[11px] text-gray-400 line-clamp-1 mt-0.5">
                        {inc.address}
                      </div>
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

      {/* Official Light A4 Print Report (Visible ONLY when printing) */}
      <div className="hidden print:block bg-white text-[#111827] space-y-5">
        {/* Report Header */}
        <header className="border-b-2 border-[#111827] pb-3 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#111827]">
              BIRGA SAFE — AI Situatsion Markaz | Rasmiy tahliliy hisobot
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Toshkent shahri va mahallalari bo&apos;yicha prediktiv xavfsizlik monitoringi
            </p>
          </div>
          <div className="text-right text-xs text-gray-700 shrink-0">
            <div className="font-semibold">Sana va vaqt:</div>
            <div className="font-mono">
              {printTimestamp || formatReportDate(new Date())}
            </div>
          </div>
        </header>

        {/* 4 KPI Indicators */}
        <section className="print-avoid-break">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            1. Asosiy KPI-ko&apos;rsatkichlar
          </h2>
          <div className="grid grid-cols-4 gap-3">
            <div className="rounded-lg border border-gray-300 bg-gray-50 p-3">
              <div className="text-[11px] text-gray-600">Jami signallar</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#111827]">
                {kpiStats.total}
              </div>
            </div>
            <div className="rounded-lg border border-red-300 bg-red-50 p-3">
              <div className="text-[11px] text-red-700">
                Yuqori xavf zonalari (80+)
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-red-700">
                {kpiStats.highRisk}
              </div>
            </div>
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <div className="text-[11px] text-amber-800">Jarayonda</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-800">
                {kpiStats.inProgress}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3">
              <div className="text-[11px] text-emerald-800">Hal qilinganlar</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-800">
                {kpiStats.resolved}
              </div>
            </div>
          </div>
        </section>

        {/* Predictive Alerts Block */}
        <section className="print-avoid-break">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            2. Prediktiv ogohlantirishlar (3+ faol signal to&apos;plangan tumanlar)
          </h2>
          {predictiveAlerts.length === 0 ? (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
              Hozirda 3 va undan ortiq faol signal to&apos;plangan kritik tumanlar aniqlanmadi.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {predictiveAlerts.map((alert) => (
                <div
                  key={alert.district}
                  className="rounded-lg border border-red-400 bg-red-50/70 p-3 print-avoid-break"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-red-900">
                      {alert.district} tumani — KRITIK KLASTER
                    </span>
                    <span className="font-mono text-xs font-bold text-red-700">
                      {alert.activeCount} ta faol signal
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-800 leading-snug">
                    O&apos;rtacha Risk Score: <strong>{alert.avgRisk}/100</strong>.{" "}
                    Mas&apos;ul organlar: {alert.topAgencies.join(", ")}. Tezkor qo&apos;shma reyd tavsiya etiladi.
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* All Incidents Table Sorted by Risk Score Descending */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            3. Barcha signallar reyestri (Xavf darajasi kamayish tartibida — {allSortedByRisk.length} ta)
          </h2>
          <table className="w-full border border-gray-300 text-left text-[11px]">
            <thead className="bg-gray-100 text-gray-800">
              <tr>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  #
                </th>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  Tuman
                </th>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  Muammo turi
                </th>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  Xavf darajasi
                </th>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  Tegishli organ
                </th>
                <th className="border border-gray-300 px-2.5 py-2 font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {allSortedByRisk.map((inc, index) => (
                <tr key={inc.id} className="even:bg-gray-50/60">
                  <td className="border border-gray-300 px-2.5 py-1.5 font-mono text-gray-600">
                    {index + 1}
                  </td>
                  <td className="border border-gray-300 px-2.5 py-1.5 font-medium text-gray-900">
                    {inc.district}
                    <div className="text-[10px] text-gray-500">{inc.mahalla}</div>
                  </td>
                  <td className="border border-gray-300 px-2.5 py-1.5 text-gray-900">
                    <div className="font-medium">{inc.subType}</div>
                    <div className="text-[10px] text-gray-600">{inc.title}</div>
                  </td>
                  <td className="border border-gray-300 px-2.5 py-1.5 font-mono font-bold whitespace-nowrap">
                    <span
                      className={
                        inc.status === "Hal qilingan"
                          ? "text-emerald-700"
                          : inc.riskScore >= 80
                          ? "text-red-700"
                          : "text-amber-700"
                      }
                    >
                      {inc.riskScore}/100 ({inc.riskLevel})
                    </span>
                  </td>
                  <td className="border border-gray-300 px-2.5 py-1.5 font-medium text-gray-800 whitespace-nowrap">
                    {inc.agency}
                  </td>
                  <td className="border border-gray-300 px-2.5 py-1.5 whitespace-nowrap">
                    {inc.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Official Footer */}
        <footer className="border-t border-gray-300 pt-2 flex items-center justify-between text-[10px] text-gray-500">
          <span>Birga Safe — Toshkent shahri AI Situatsion Markazi</span>
          <span>Avtomatik shakllantirilgan rasmiy tahliliy hisobot</span>
        </footer>
      </div>
    </div>
  );
}
