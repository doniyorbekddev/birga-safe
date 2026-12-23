"use client";

import { useState, useEffect } from "react";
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
  Menu,
  X,
  ClipboardList,
  HardDrive,
  Bot,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const pathname = usePathname();
  const {
    incidents,
    realtimeStatus,
    mySubmittedIds,
    autopilotEnabled,
    nextRunInSec,
    isGeneratingRisk,
  } = useIncidents();
  const { user, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const criticalCount = incidents.filter(
    (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
  ).length;

  const navItems = [
    {
      href: "/",
      label: "Jonli Xarita",
      icon: Map,
    },
    {
      href: "/report",
      label: "3s AI-xabar",
      icon: Camera,
    },
    {
      href: "/my-reports",
      label: "Mening xabarlarim",
      icon: ClipboardList,
      badge: mySubmittedIds.length > 0 ? mySubmittedIds.length : undefined,
    },
    {
      href: "/admin",
      label: "Inspektor",
      icon: LayoutDashboard,
    },
  ];

  const isLive = realtimeStatus === "live";

  const roleColorClass =
    user?.role === "Inspektor"
      ? "text-[#3B82F6]"
      : user?.role === "Xalq"
      ? "text-[#10B981]"
      : "text-[#F59E0B]";

  return (
    <header className="sticky top-0 z-[1000] border-b border-[#1F2937] bg-[#0B0F19]/92 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-w-0 shrink items-center gap-2.5 group"
        >
          <div className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6]/25 to-[#3B82F6]/5 border border-[#3B82F6]/40 shadow-lg shadow-[#3B82F6]/10 group-hover:border-[#3B82F6] transition-colors">
            <ShieldAlert className="h-5 w-5 text-[#3B82F6]" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              {autopilotEnabled && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  autopilotEnabled ? "bg-[#10B981]" : "bg-gray-500"
                }`}
              />
            </span>
          </div>
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm sm:text-base font-bold tracking-tight text-white">
                Birga Safe
              </span>
              <span className="hidden xl:inline-flex shrink-0 items-center rounded-md bg-[#3B82F6]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3B82F6] border border-[#3B82F6]/30">
                AI Situatsion Markaz
              </span>
            </div>
            <span className="hidden sm:block truncate text-[11px] text-gray-400">
              Toshkent shahri • 24/7 Prediktiv xavfsizlik
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Asosiy navigatsiya"
          className="hidden lg:flex items-center gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs xl:text-sm font-medium transition-all duration-200 active:scale-95 ${
                  isActive
                    ? "bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/40 shadow-sm shadow-[#3B82F6]/15"
                    : "text-gray-400 hover:bg-[#111827] hover:text-gray-100 border border-transparent hover:border-[#1F2937]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-[#3B82F6]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#93C5FD]">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Live AI 24/7 Autopilot Pill */}
          <Link
            href="/"
            title="AI Avtopilot 24/7 avtomatik ravishda risklarni tayyorlab xaritaga joylaydi"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              autopilotEnabled
                ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981] hover:bg-[#10B981]/20"
                : "border-[#1F2937] bg-[#111827] text-gray-400 hover:text-white"
            }`}
          >
            <Bot
              className={`h-3.5 w-3.5 shrink-0 ${
                isGeneratingRisk ? "animate-spin" : ""
              }`}
            />
            <span>AI 24/7</span>
            <span className="hidden sm:inline font-mono text-[10px] opacity-90">
              {isGeneratingRisk
                ? "SKAN..."
                : autopilotEnabled
                ? `${nextRunInSec}s`
                : "PAUZA"}
            </span>
          </Link>

          {/* Realtime Telemetry (Desktop 2XL) */}
          <div
            title={
              isLive
                ? "Supabase Realtime ulangan"
                : "Lokal sinxronlash rejimi (brauzer ichida real vaqt)"
            }
            className="hidden 2xl:flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 py-1.5 text-xs whitespace-nowrap"
          >
            {isLive ? (
              <Radio className="h-3.5 w-3.5 text-[#10B981] animate-pulse" />
            ) : (
              <HardDrive className="h-3.5 w-3.5 text-[#3B82F6]" />
            )}
            <span className="text-gray-400">
              {isLive ? "Jonli oqim:" : "Rejim:"}
            </span>
            <span
              className={`font-mono font-semibold ${
                isLive ? "text-[#10B981]" : "text-[#93C5FD]"
              }`}
            >
              {isLive ? "FAOL" : "LOKAL"}
            </span>
          </div>

          {/* High-risk badge (Desktop XL) */}
          {criticalCount > 0 && (
            <Link
              href="/admin"
              className="hidden xl:flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/20 transition-colors"
            >
              <span className="h-2 w-2 rounded-full bg-[#EF4444] animate-pulse" />
              <span>{criticalCount} yuqori xavf</span>
            </Link>
          )}

          {/* Desktop Auth Control */}
          <div className="hidden sm:flex items-center">
            {user ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#1F2937] bg-[#111827] pl-2 pr-1.5 py-1">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#3B82F6]/20 text-xs font-bold text-[#3B82F6]">
                  {user.avatarLetter}
                </div>
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-white max-w-[100px] truncate">
                    {user.name}
                  </span>
                  <span className={`text-[10px] font-bold ${roleColorClass}`}>
                    Rol: {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  title="Chiqish"
                  aria-label="Chiqish"
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-[#1F2937] hover:text-[#EF4444] transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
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

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Menyuni yopish" : "Menyuni ochish"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#1F2937] bg-[#111827] text-gray-200 hover:border-[#3B82F6]/50 hover:text-white transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#1F2937] bg-[#0B0F19]/98 px-4 py-4 space-y-3 shadow-2xl">
          <nav className="grid grid-cols-1 gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/40"
                      : "text-gray-300 bg-[#111827]/70 border border-[#1F2937] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-[#3B82F6]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#93C5FD]">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Status & Critical Info Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1F2937] bg-[#111827] px-3 py-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5 text-[#10B981]" />
              <span className="text-gray-300">
                AI Avtopilot 24/7:{" "}
                <strong className="text-[#10B981]">
                  {autopilotEnabled ? `FAOL (${nextRunInSec}s)` : "PAUZA"}
                </strong>
              </span>
            </div>
            {criticalCount > 0 && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#EF4444]/15 px-2 py-0.5 font-semibold text-[#EF4444]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                <span>{criticalCount} ta yuqori xavf</span>
              </Link>
            )}
          </div>

          {/* Mobile Auth Section */}
          <div className="pt-1">
            {user ? (
              <div className="flex items-center justify-between rounded-xl border border-[#1F2937] bg-[#111827] p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3B82F6]/20 text-xs font-bold text-[#3B82F6]">
                    {user.avatarLetter}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {user.name}
                    </div>
                    <div className={`text-xs font-semibold ${roleColorClass}`}>
                      Rol: {user.role}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-1.5 text-xs font-semibold text-[#EF4444]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Chiqish</span>
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B82F6] py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB] transition-colors"
              >
                <LogIn className="h-4 w-4" />
                <span>Tizimga kirish</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
