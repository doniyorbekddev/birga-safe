"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Mail,
  Lock,
  User,
  LogIn,
  UserPlus,
  CheckCircle2,
  ArrowRight,
  Users,
  BadgeCheck,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export default function AuthPage() {
  const router = useRouter();
  const {
    user,
    signInWithGoogle,
    signInManual,
    signUpManual,
    signInInspector,
    signInDemoInspector,
  } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup" | "inspector">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [inspectorEmail, setInspectorEmail] = useState("inspektor@birgasafe.uz");
  const [inspectorCode, setInspectorCode] = useState("");

  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res =
        mode === "signup"
          ? await signUpManual(name, email, password)
          : await signInManual(email, password);

      if (!res.ok) {
        setError(res.error || "Kirishda xatolik yuz berdi.");
        return;
      }
      router.push("/");
    } finally {
      setIsLoading(false);
    }
  };

  const handleInspectorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await signInInspector(inspectorEmail, inspectorCode);
      if (!res.ok) {
        setError(res.error || "Inspektor kirishida xatolik.");
        return;
      }
      router.push("/admin");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const targetEmail = googleEmail.trim() || "xalq.vakili@gmail.com";
      const res = await signInWithGoogle(targetEmail, googleName.trim());
      if (!res.ok) {
        setError(res.error || "Google orqali kirishda xatolik.");
        return;
      }
      router.push("/");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-[1600px] items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#3B82F6] shadow-lg shadow-[#3B82F6]/10">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Birga Safe hisobiga kirish
          </h1>
          <p className="text-xs sm:text-sm text-gray-400">
            Toshkent AI Situatsion Markazi tizimidan to&apos;liq foydalanish uchun tizimga kiring
          </p>
        </div>

        {/* Already signed in banner */}
        {user && (
          <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#10B981] min-w-0">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Faol hisob: <strong>{user.name}</strong> ({user.role})
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                router.push(user.role === "Inspektor" ? "/admin" : "/")
              }
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-white hover:underline"
            >
              {user.role === "Inspektor" ? "Dashboard" : "Xarita"}{" "}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Card */}
        <div className="animate-fade-up rounded-2xl border border-[#1F2937] bg-[#111827] p-5 sm:p-6 shadow-2xl space-y-5">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1F2937] bg-[#0B0F19] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "signin"
                  ? "bg-[#3B82F6] text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>Kirish</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "signup"
                  ? "bg-[#3B82F6] text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span>Ro&apos;yxatdan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("inspector");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "inspector"
                  ? "bg-[#3B82F6] text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Inspektor</span>
            </button>
          </div>

          {mode === "inspector" ? (
            <form onSubmit={handleInspectorSubmit} className="space-y-3.5">
              <div className="rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/10 p-3 text-xs text-[#93C5FD]">
                Inspektor Dashboard faqat vakolatli xodimlar uchun himoyalangan. Demo tekshiruv kodi:{" "}
                <code className="rounded bg-[#0B0F19] px-1.5 py-0.5 font-mono font-bold text-white">
                  BIRGA2026
                </code>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-400">
                  Xizmat email manzili
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    type="email"
                    required
                    value={inspectorEmail}
                    onChange={(e) => setInspectorEmail(e.target.value)}
                    placeholder="inspektor@birgasafe.uz"
                    className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-400">
                  Inspektor kirish kodi
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    type="password"
                    required
                    value={inspectorCode}
                    onChange={(e) => setInspectorCode(e.target.value)}
                    placeholder="BIRGA2026"
                    className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="btn-sheen w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/20 hover:bg-[#2563EB] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Inspektor sifatida kirish</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  signInDemoInspector();
                  router.push("/admin");
                }}
                className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] py-2.5 text-xs font-semibold text-gray-300 hover:border-[#3B82F6]/50 hover:text-white transition-colors"
              >
                1-bosishda Demo Inspektor kirishi
              </button>
            </form>
          ) : (
            <>
              {!showGoogleModal ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowGoogleModal(true);
                    setError(null);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-[#1F2937] bg-[#0B0F19] px-4 py-3 text-sm font-semibold text-white hover:border-[#10B981]/60 hover:bg-[#1F2937]/60 transition-all"
                >
                  <span className="flex items-center gap-2.5">
                    <GoogleIcon />
                    <span>Google orqali kirish</span>
                  </span>
                  <span className="rounded-md border border-[#10B981]/40 bg-[#10B981]/15 px-2 py-0.5 text-[11px] font-bold text-[#10B981]">
                    Rol: Xalq
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={handleGoogleConfirm}
                  className="animate-slide-up-pop rounded-xl border border-[#10B981]/40 bg-[#0B0F19] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <GoogleIcon />
                      <span>Google hisobingizni kiriting</span>
                    </div>
                    <span className="rounded-md bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-bold text-[#10B981]">
                      Avto-rol: Xalq
                    </span>
                  </div>
                  <input
                    type="text"
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder="Ismingiz (ixtiyoriy)"
                    className="w-full rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2 text-xs text-white placeholder:text-gray-500 focus:border-[#10B981] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    placeholder="sizning.ismingiz@gmail.com"
                    className="w-full rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2 text-xs text-white placeholder:text-gray-500 focus:border-[#10B981] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex-1 rounded-lg bg-[#10B981] py-2 text-xs font-bold text-[#0B0F19] hover:bg-[#059669] hover:text-white transition-colors"
                    >
                      Google orqali tasdiqlash (Xalq)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGoogleModal(false)}
                      className="rounded-lg border border-[#1F2937] px-3 py-2 text-xs text-gray-400 hover:text-white"
                    >
                      Bekor
                    </button>
                  </div>
                </form>
              )}

              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-[#1F2937]" />
                <span className="absolute bg-[#111827] px-3 text-[11px] text-gray-500">
                  yoki email orqali (Rol: Fuqaro)
                </span>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-3.5">
                {mode === "signup" && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-400">
                      Ism va familiya
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Masalan: Azizbek Karimov"
                        className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-400">
                    Email manzil
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="fuqaro@example.com"
                      className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-400">
                    Parol
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kamida 6 ta belgi"
                      className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-sheen w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/20 hover:bg-[#2563EB] disabled:opacity-60"
                >
                  {mode === "signup" ? (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>Ro&apos;yxatdan o&apos;tish (Rol: Fuqaro)</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      <span>Kirish (Rol: Fuqaro)</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {/* Role explanation footer */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1F2937] text-[11px]">
            <div className="rounded-lg border border-[#10B981]/25 bg-[#10B981]/5 p-2">
              <div className="flex items-center gap-1 font-bold text-[#10B981]">
                <Users className="h-3 w-3 shrink-0" />
                <span>Xalq</span>
              </div>
              <p className="mt-0.5 text-gray-400 leading-tight">Google orqali</p>
            </div>
            <div className="rounded-lg border border-[#F59E0B]/25 bg-[#F59E0B]/5 p-2">
              <div className="flex items-center gap-1 font-bold text-[#F59E0B]">
                <BadgeCheck className="h-3 w-3 shrink-0" />
                <span>Fuqaro</span>
              </div>
              <p className="mt-0.5 text-gray-400 leading-tight">Email + parol</p>
            </div>
            <div className="rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/5 p-2">
              <div className="flex items-center gap-1 font-bold text-[#3B82F6]">
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span>Inspektor</span>
              </div>
              <p className="mt-0.5 text-gray-400 leading-tight">
                Dashboard nazorati
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
