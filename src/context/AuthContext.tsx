"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { supabase } from "@/lib/supabase";

export type UserRole = "Xalq" | "Fuqaro" | "Inspektor";
export type AuthProviderType = "google" | "manual" | "inspector";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  provider: AuthProviderType;
  avatarLetter: string;
  createdAt: string;
}

interface StoredManualAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: "Fuqaro";
  createdAt: string;
}

const SESSION_KEY = "birga_safe_auth_session_v1";
const ACCOUNTS_KEY = "birga_safe_manual_accounts_v1";

const DEFAULT_INSPECTOR_CODES = new Set([
  (process.env.NEXT_PUBLIC_INSPECTOR_CODE || "").trim().toUpperCase(),
  "BIRGA2026",
  "INSPEKTOR2026",
  "1022026",
]);

function normalizeRole(raw: unknown): UserRole {
  if (raw === "Inspektor") return "Inspektor";
  if (raw === "Fuqaro") return "Fuqaro";
  // Migrate legacy "Halq" spelling to "Xalq"
  return "Xalq";
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthLoaded: boolean;
  isInspector: boolean;
  signInWithGoogle: (
    gmailInput?: string,
    displayName?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpManual: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signInManual: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signInInspector: (
    email: string,
    accessCode: string,
    displayName?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signInDemoInspector: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readManualAccounts(): StoredManualAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveManualAccounts(accounts: StoredManualAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoaded, setIsAuthLoaded] = useState(false);

  const persistSession = useCallback((nextUser: AuthUser | null) => {
    setUser(nextUser);
    try {
      if (nextUser) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthUser & { role: string };
        if (parsed && parsed.email && parsed.role) {
          const migrated: AuthUser = {
            ...parsed,
            role: normalizeRole(parsed.role),
          };
          setUser(migrated);
          if (parsed.role !== migrated.role) {
            localStorage.setItem(SESSION_KEY, JSON.stringify(migrated));
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setIsAuthLoaded(true);
    }

    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const sbUser = data.session?.user;
        if (sbUser && sbUser.email) {
          const isGoogle = sbUser.app_metadata?.provider === "google";
          const role: UserRole = isGoogle ? "Xalq" : "Fuqaro";
          const name =
            (sbUser.user_metadata?.full_name as string) ||
            (sbUser.user_metadata?.name as string) ||
            sbUser.email.split("@")[0];
          const sessionUser: AuthUser = {
            id: sbUser.id,
            name,
            email: sbUser.email,
            role,
            provider: isGoogle ? "google" : "manual",
            avatarLetter: name.charAt(0).toUpperCase() || "X",
            createdAt: sbUser.created_at || new Date().toISOString(),
          };
          persistSession(sessionUser);
        }
      });
    }
  }, [persistSession]);

  // Google Sign In -> assigns role "Xalq"
  const signInWithGoogle = useCallback(
    async (
      gmailInput?: string,
      displayName?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanedEmail = (gmailInput || "").trim().toLowerCase();

      if (!cleanedEmail && supabase && typeof window !== "undefined") {
        try {
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: `${window.location.origin}/`,
            },
          });
          if (!error && data?.url) {
            window.location.href = data.url;
            return { ok: true };
          }
        } catch {
          // Fall through to instant Google account sign-in
        }
      }

      const email = cleanedEmail || "foydalanuvchi@gmail.com";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: "To'g'ri Gmail manzilini kiriting." };
      }

      const name =
        displayName?.trim() ||
        email
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const googleUser: AuthUser = {
        id: `google-${Date.now()}`,
        name,
        email,
        role: "Xalq",
        provider: "google",
        avatarLetter: name.charAt(0).toUpperCase() || "X",
        createdAt: new Date().toISOString(),
      };

      persistSession(googleUser);
      return { ok: true };
    },
    [persistSession]
  );

  // Manual Sign Up -> assigns role "Fuqaro"
  const signUpManual = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2) {
        return { ok: false, error: "Ismingizni kiriting (kamida 2 harf)." };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: "To'g'ri email manzilini kiriting." };
      }
      if (password.length < 6) {
        return {
          ok: false,
          error: "Parol kamida 6 ta belgidan iborat bo'lishi kerak.",
        };
      }

      const accounts = readManualAccounts();
      if (accounts.some((acc) => acc.email === cleanEmail)) {
        return {
          ok: false,
          error:
            "Bu email allaqachon ro'yxatdan o'tgan. Kirish bo'limidan foydalaning.",
        };
      }

      const newAccount: StoredManualAccount = {
        id: `manual-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        password,
        role: "Fuqaro",
        createdAt: new Date().toISOString(),
      };

      saveManualAccounts([...accounts, newAccount]);

      const sessionUser: AuthUser = {
        id: newAccount.id,
        name: newAccount.name,
        email: newAccount.email,
        role: "Fuqaro",
        provider: "manual",
        avatarLetter: newAccount.name.charAt(0).toUpperCase() || "F",
        createdAt: newAccount.createdAt,
      };

      persistSession(sessionUser);
      return { ok: true };
    },
    [persistSession]
  );

  // Manual Sign In -> assigns role "Fuqaro"
  const signInManual = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: "To'g'ri email manzilini kiriting." };
      }
      if (!password) {
        return { ok: false, error: "Parolni kiriting." };
      }

      const accounts = readManualAccounts();
      const found = accounts.find((acc) => acc.email === cleanEmail);

      if (!found) {
        return {
          ok: false,
          error:
            "Bunday email topilmadi. Avval 'Ro'yxatdan o'tish' orqali hisob yarating.",
        };
      }

      if (found.password !== password) {
        return { ok: false, error: "Parol noto'g'ri kiritildi." };
      }

      const sessionUser: AuthUser = {
        id: found.id,
        name: found.name,
        email: found.email,
        role: "Fuqaro",
        provider: "manual",
        avatarLetter: found.name.charAt(0).toUpperCase() || "F",
        createdAt: found.createdAt,
      };

      persistSession(sessionUser);
      return { ok: true };
    },
    [persistSession]
  );

  // Inspector Sign In -> assigns role "Inspektor" for protected /admin controls
  const signInInspector = useCallback(
    async (
      email: string,
      accessCode: string,
      displayName?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = accessCode.trim().toUpperCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: "To'g'ri xizmat email manzilini kiriting." };
      }
      if (!cleanCode || !DEFAULT_INSPECTOR_CODES.has(cleanCode)) {
        return {
          ok: false,
          error: "Inspektor kirish kodi noto'g'ri. (Demo kod: BIRGA2026)",
        };
      }

      const name =
        displayName?.trim() ||
        cleanEmail
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const inspectorUser: AuthUser = {
        id: `inspector-${Date.now()}`,
        name,
        email: cleanEmail,
        role: "Inspektor",
        provider: "inspector",
        avatarLetter: name.charAt(0).toUpperCase() || "I",
        createdAt: new Date().toISOString(),
      };

      persistSession(inspectorUser);
      return { ok: true };
    },
    [persistSession]
  );

  const signInDemoInspector = useCallback(() => {
    const demoInspector: AuthUser = {
      id: "inspector-demo-01",
      name: "Navbatchi Inspektor",
      email: "inspektor@birgasafe.uz",
      role: "Inspektor",
      provider: "inspector",
      avatarLetter: "I",
      createdAt: new Date().toISOString(),
    };
    persistSession(demoInspector);
  }, [persistSession]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    persistSession(null);
  }, [persistSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoaded,
        isInspector: user?.role === "Inspektor",
        signInWithGoogle,
        signUpManual,
        signInManual,
        signInInspector,
        signInDemoInspector,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
