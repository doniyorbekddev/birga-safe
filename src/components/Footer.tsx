"use client";

import Link from "next/link";
import { ShieldAlert, PhoneCall } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="mt-10 border-t border-[#1F2937] bg-[#0B0F19]/90 print:hidden">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs text-gray-400">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#3B82F6]">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold text-gray-200">
              Birga Safe — {t("Toshkent AI Situatsion Markaz", "Ташкент AI Ситуационный центр")}
            </div>
            <div className="text-[11px] text-gray-500">
              {t(
                "Prediktiv xavfsizlik va fuqarolar bilan tezkor aloqa platformasi",
                "Платформа предиктивной безопасности и оперативной связи с гражданами"
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 py-1 text-[11px] text-gray-300">
            <PhoneCall className="h-3 w-3 text-[#EF4444]" />
            <span>
              <strong>102</strong> {t("IIV", "ОВД")} • <strong>1050</strong>{" "}
              {t("FVV", "МЧС")} • <strong>1055</strong>{" "}
              {t("Kommunal", "Коммун.")}
            </span>
          </span>
          <div className="flex items-center gap-3 text-[11px]">
            <Link href="/" className="hover:text-white transition-colors">
              {t("Xarita", "Карта")}
            </Link>
            <Link href="/report" className="hover:text-white transition-colors">
              {t("AI-xabar", "AI-сигнал")}
            </Link>
            <Link
              href="/my-reports"
              className="hover:text-white transition-colors"
            >
              {t("Kuzatish", "Трекинг")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
