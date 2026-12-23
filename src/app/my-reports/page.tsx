"use client";

import { Suspense, useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  Clock,
  Radio,
  MapPin,
  Building2,
  PlusCircle,
  ExternalLink,
  ThumbsUp,
  MessageSquareText,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { Incident, IncidentStatus } from "@/types/incident";

const STEPS: IncidentStatus[] = ["Yangi", "Jarayonda", "Hal qilingan"];

function getStepIndex(status: IncidentStatus): number {
  if (status === "Hal qilingan") return 2;
  if (status === "Jarayonda") return 1;
  return 0;
}

function CitizenTrackerContent() {
  const searchParams = useSearchParams();
  const { incidents, mySubmittedIds } = useIncidents();
  const { user } = useAuth();
  const { t, translateStatus, translateCategory } = useLanguage();

  const [lookupId, setLookupId] = useState("");
  const [trackedId, setTrackedId] = useState<string>("");

  useEffect(() => {
    const paramId = searchParams.get("id");
    if (paramId) {
      setLookupId(paramId);
      setTrackedId(paramId.trim().toUpperCase());
    }
  }, [searchParams]);

  const myIncidents = useMemo(() => {
    const idSet = new Set(mySubmittedIds);
    return incidents.filter((inc) => {
      if (idSet.has(inc.id)) return true;
      if (user?.email && inc.reporterEmail === user.email) return true;
      return false;
    });
  }, [incidents, mySubmittedIds, user]);

  const trackedIncident: Incident | null = useMemo(() => {
    const target = trackedId.trim().toUpperCase();
    if (!target) return null;
    return (
      incidents.find((inc) => inc.id.toUpperCase() === target) ||
      incidents.find((inc) => inc.id.toUpperCase().includes(target)) ||
      null
    );
  }, [incidents, trackedId]);

  const sampleIds = useMemo(
    () => incidents.slice(0, 4).map((i) => i.id),
    [incidents]
  );

  const myStats = useMemo(() => {
    const total = myIncidents.length;
    const resolved = myIncidents.filter((i) => i.status === "Hal qilingan").length;
    const upvotes = myIncidents.reduce((sum, i) => sum + (i.upvotes ?? 1), 0);
    return { total, resolved, upvotes };
  }, [myIncidents]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setTrackedId(lookupId.trim().toUpperCase());
  };

  return (
    <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            {t("Mening xabarlarim va Signal Trekingi", "Мои обращения и трекинг сигналов")}
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            {t(
              "Yuborilgan xavfsizlik signallarining ijro holatini ID raqam orqali real vaqtda kuzating",
              "Отслеживайте статус исполнения отправленных сигналов по ID в реальном времени"
            )}
          </p>
        </div>
        <Link
          href="/report"
          className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/20 hover:bg-[#2563EB]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>{t("Yangi AI-xabar yuborish", "Отправить новый сигнал")}</span>
        </Link>
      </div>

      {/* Signal Lookup Box */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-[#3B82F6]" />
          <h2 className="text-sm font-semibold text-white">
            {t("Signal ID bo'yicha statusni tekshirish", "Проверка статуса по ID сигнала")}
          </h2>
        </div>

        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={lookupId}
            onChange={(e) => setLookupId(e.target.value)}
            placeholder={t(
              "Signal ID kiriting (masalan: BS-2026-001)",
              "Введите ID сигнала (например: BS-2026-001)"
            )}
            className="flex-1 rounded-xl border border-[#1F2937] bg-[#0B0F19] px-4 py-2.5 font-mono text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
          />
          <button
            type="submit"
            className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB]"
          >
            <Search className="h-4 w-4" />
            <span>{t("Tekshirish", "Проверить")}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
          <span>{t("Tezkor tekshirish:", "Быстрая проверка:")}</span>
          {sampleIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setLookupId(id);
                setTrackedId(id);
              }}
              className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 font-mono text-[11px] text-gray-300 hover:border-[#3B82F6]/50 hover:text-white transition-colors"
            >
              {id}
            </button>
          ))}
        </div>

        {/* Tracked Result Timeline */}
        {trackedId && !trackedIncident && (
          <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4 text-xs text-[#FCD34D]">
            {t(
              `"${trackedId}" ID raqamli signal topilmadi. ID to'g'riligini tekshiring.`,
              `Сигнал с ID "${trackedId}" не найден. Проверьте правильность номера.`
            )}
          </div>
        )}

        {trackedIncident && (
          <div className="animate-fade-up rounded-2xl border border-[#3B82F6]/35 bg-[#0B0F19] p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#3B82F6]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#93C5FD]">
                    {trackedIncident.id}
                  </span>
                  <span className="rounded-md border border-[#1F2937] bg-[#111827] px-2 py-0.5 text-xs text-gray-300">
                    {translateCategory(trackedIncident.category)}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                      trackedIncident.status === "Hal qilingan"
                        ? "bg-[#10B981]/15 text-[#10B981]"
                        : trackedIncident.riskScore >= 80
                        ? "bg-[#EF4444]/15 text-[#EF4444]"
                        : "bg-[#F59E0B]/15 text-[#F59E0B]"
                    }`}
                  >
                    {t("Xavf indeksi", "Индекс риска")}: {trackedIncident.riskScore}/100
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-white">
                  {trackedIncident.title}
                </h3>
                <p className="mt-1 text-xs text-gray-400">
                  {trackedIncident.description}
                </p>
              </div>
              <a
                href={`https://maps.google.com/?q=${trackedIncident.lat},${trackedIncident.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-1.5 text-xs font-medium text-gray-200 hover:border-gray-600"
              >
                <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* 3-Step Visual Status Timeline */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              {STEPS.map((step, idx) => {
                const currentIdx = getStepIndex(trackedIncident.status);
                const isDone = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                const Icon =
                  idx === 0 ? Radio : idx === 1 ? Clock : CheckCircle2;
                return (
                  <div
                    key={step}
                    className={`rounded-xl border p-3 transition-all ${
                      isCurrent
                        ? "border-[#3B82F6]/60 bg-[#3B82F6]/15 text-white"
                        : isDone
                        ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]"
                        : "border-[#1F2937] bg-[#111827]/50 text-gray-500"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="text-xs font-bold truncate">
                        {translateStatus(step)}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] opacity-80">
                      {idx === 0 && t("AI qayd etdi", "Зафиксировано AI")}
                      {idx === 1 && t("Brigada biriktirildi", "Назначена бригада")}
                      {idx === 2 && t("Xavf bartaraf etildi", "Угроза устранена")}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#3B82F6] shrink-0" />
                <div>
                  <div className="text-[10px] text-gray-500">
                    {t("Mas'ul organ", "Ответственная служба")}
                  </div>
                  <div className="font-semibold text-white">
                    {trackedIncident.agency}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#F59E0B] shrink-0" />
                <div>
                  <div className="text-[10px] text-gray-500">
                    {t("Hudud", "Локация")}
                  </div>
                  <div className="font-semibold text-white">
                    {trackedIncident.district}, {trackedIncident.mahalla}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3 flex items-center gap-2">
                <ThumbsUp className="h-4 w-4 text-[#10B981] shrink-0" />
                <div>
                  <div className="text-[10px] text-gray-500">
                    {t("Fuqarolar tasdig'i", "Подтверждения граждан")}
                  </div>
                  <div className="font-mono font-bold text-white">
                    {trackedIncident.upvotes ?? 1}
                  </div>
                </div>
              </div>
            </div>

            {trackedIncident.inspectorNote && (
              <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 p-3.5 text-xs text-[#A7F3D0]">
                <div className="flex items-center gap-1.5 font-bold text-[#10B981] mb-1">
                  <MessageSquareText className="h-4 w-4" />
                  <span>{t("Inspektor rasmiy javobi", "Официальный ответ инспектора")}</span>
                </div>
                <p>{trackedIncident.inspectorNote}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Citizen Impact Summary + Submitted List */}
      <section className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
            <div className="text-xs text-gray-400">
              {t("Yuborilgan xabarlarim", "Мои отправленные")}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {myStats.total}
            </div>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
            <div className="text-xs text-gray-400">
              {t("Hal qilinganlari", "Решено")}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#10B981]">
              {myStats.resolved}
            </div>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
            <div className="text-xs text-gray-400">
              {t("Jami tasdiqlar", "Подтверждений")}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#3B82F6]">
              {myStats.upvotes}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#3B82F6]" />
              <h2 className="text-sm font-semibold text-white">
                {t("Siz yuborgan signallar tarixi", "История ваших сигналов")}
              </h2>
            </div>
            <span className="rounded-md bg-[#0B0F19] px-2 py-0.5 font-mono text-xs text-gray-400 border border-[#1F2937]">
              {myIncidents.length}
            </span>
          </div>

          {myIncidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#1F2937] bg-[#0B0F19] text-gray-500">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-gray-300">
                {t(
                  "Hozircha siz yuborgan signallar yo'q",
                  "Вы ещё не отправляли сигналы с этого устройства"
                )}
              </p>
              <p className="mt-1 max-w-sm text-xs text-gray-500">
                {t(
                  "3 soniyali AI-xabar orqali muammo yuboring — u avtomatik shu ro'yxatda paydo bo'ladi.",
                  "Отправьте сигнал через 3-секундный AI-отчёт — он автоматически появится в этом списке."
                )}
              </p>
              <Link
                href="/report"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB]"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{t("Birinchi xabarni yuborish", "Отправить первый сигнал")}</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-[#1F2937]/70">
              {myIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 hover:bg-[#1F2937]/25 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                      <span className="font-mono text-[#93C5FD]">{inc.id}</span>
                      <span>•</span>
                      <span>
                        {inc.district}, {inc.mahalla}
                      </span>
                      <span>•</span>
                      <span>{inc.agency}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-white truncate">
                      {inc.title}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        inc.status === "Hal qilingan"
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : inc.status === "Jarayonda"
                          ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                          : "bg-[#3B82F6]/15 text-[#93C5FD]"
                      }`}
                    >
                      {translateStatus(inc.status)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupId(inc.id);
                        setTrackedId(inc.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-3 py-1 text-xs font-medium text-gray-300 hover:border-[#3B82F6]/50 hover:text-white"
                    >
                      {t("Batafsil", "Подробнее")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function MyReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-gray-400">
          Yuklanmoqda...
        </div>
      }
    >
      <CitizenTrackerContent />
    </Suspense>
  );
}
