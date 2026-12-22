"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldAlert,
  Map,
  Camera,
  LayoutDashboard,
  Radio,
  LogIn,
  LogOut,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Jonli Xarita",
    shortLabel: "Xarita",
    icon: Map,
  },
  {
    href: "/report",
    label: "3 soniyali AI-xabar",
    shortLabel: "AI-xabar",
    icon: Camera,
  },
  {
    href: "/admin",
    label: "Inspektor Dashboard",
    shortLabel: "Dashboard",
    icon: LayoutDashboard,
  },
];

export function Navbar() {
  const pathname = usePathname();
  const { incidents } = useIncidents();
  const { user, signOut } = useAuth();

  const criticalCount = incidents.filter(
    (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
  ).length;

  return (
    <header className="sticky top-0 z-[1000] border-b border-[#1F2937] bg-[#0B0F19]/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6]/25 to-[#3B82F6]/5 border border-[#3B82F6]/40 shadow-lg shadow-[#3B82F6]/10 group-hover:border-[#3B82F6] transition-colors">
            <ShieldAlert className="h-5 w-5 text-[#3B82F6]" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            </span>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                Birga Safe
              </span>
              <span className="hidden sm:inline-flex items-center rounded-md bg-[#3B82F6]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3B82F6] border border-[#3B82F6]/30">
                AI Situatsion Markaz
              </span>
            </div>
            <span className="text-[11px] text-gray-400">
              Toshkent shahri • Prediktiv xavfsizlik tizimi
            </span>
          </div>
        </Link>

        {/* Nav Links */}
        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium transition-all duration-200 active:scale-95 ${
                  isActive
                    ? "bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/40 shadow-sm shadow-[#3B82F6]/15"
                    : "text-gray-400 hover:bg-[#111827] hover:text-gray-100 border border-transparent hover:border-[#1F2937]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                <span className="hidden md:inline">{item.label}</span>
                <span className="md:hidden">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* Live Telemetry & Auth Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden xl:flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-1.5 text-xs">
            <Radio className="h-3.5 w-3.5 text-[#10B981] animate-pulse" />
            <span className="text-gray-400">Jonli oqim:</span>
            <span className="font-mono font-semibold text-[#10B981]">FAOL</span>
          </div>
          {criticalCount > 0 && (
            <Link
              href="/admin"
              className="hidden lg:flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/20 transition-colors"
            >
              <span className="h-2 w-2 rounded-full bg-[#EF4444] animate-pulse" />
              <span>{criticalCount} ta yuqori xavf</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] pl-2 pr-1.5 py-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B82F6]/20 text-xs font-bold text-[#3B82F6]">
                {user.avatarLetter}
              </div>
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-xs font-semibold text-white max-w-[110px] truncate">
                  {user.name}
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    user.role === "Halq" ? "text-[#10B981]" : "text-[#F59E0B]"
                  }`}
                >
                  Rol: {user.role}
                </span>
              </div>
              <span
                className={`sm:hidden rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  user.role === "Halq"
                    ? "bg-[#10B981]/15 text-[#10B981]"
                    : "bg-[#F59E0B]/15 text-[#F59E0B]"
                }`}
              >
                {user.role}
              </span>
              <button
                onClick={signOut}
                title="Chiqish"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-[#1F2937] hover:text-[#EF4444] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                pathname === "/auth"
                  ? "bg-[#3B82F6] text-white"
                  : "border border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#3B82F6] hover:bg-[#3B82F6] hover:text-white"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Kirish</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
