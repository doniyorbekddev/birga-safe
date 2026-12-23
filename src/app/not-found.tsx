import Link from "next/link";
import { ShieldAlert, ArrowLeft, Map } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#3B82F6]/40 bg-[#3B82F6]/10 text-[#3B82F6] shadow-lg shadow-[#3B82F6]/10">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <div className="mt-4 font-mono text-5xl font-bold text-white">404</div>
      <h1 className="mt-2 text-xl font-bold text-white">Sahifa topilmadi</h1>
      <p className="mt-2 text-sm text-gray-400">
        Siz qidirayotgan manzil mavjud emas yoki ko&apos;chirilgan. Toshkent jonli xavfsizlik xaritasiga qaytishingiz mumkin.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="btn-sheen inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB]"
        >
          <Map className="h-4 w-4" />
          <span>Jonli Xaritaga qaytish</span>
        </Link>
        <Link
          href="/report"
          className="inline-flex items-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-4 py-2.5 text-sm font-medium text-gray-200 hover:border-gray-600 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>AI-xabar yuborish</span>
        </Link>
      </div>
    </div>
  );
}
