import Link from "next/link";
import { ShieldAlert, PhoneCall } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-10 border-t border-[#1F2937] bg-[#0B0F19]/90 print:hidden">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 text-xs text-gray-400">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#3B82F6]">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <div className="font-semibold text-gray-200">
              Birga Safe — Toshkent AI Situatsion Markaz
            </div>
            <div className="text-[11px] text-gray-500">
              24/7 Avtonom AI prediktiv xavfsizlik va fuqarolar bilan tezkor aloqa platformasi
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 py-1 text-[11px] text-gray-300">
            <PhoneCall className="h-3 w-3 text-[#EF4444]" />
            <span>
              <strong>102</strong> IIV • <strong>1050</strong> FVV •{" "}
              <strong>1055</strong> Kommunal
            </span>
          </span>
          <div className="flex items-center gap-3 text-[11px]">
            <Link href="/" className="hover:text-white transition-colors">
              Xarita
            </Link>
            <Link href="/report" className="hover:text-white transition-colors">
              AI-xabar
            </Link>
            <Link
              href="/my-reports"
              className="hover:text-white transition-colors"
            >
              Kuzatish
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
