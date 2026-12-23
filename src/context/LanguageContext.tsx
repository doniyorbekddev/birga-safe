"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { IncidentCategory, IncidentStatus, RiskLevelText } from "@/types/incident";

export type Locale = "uz" | "ru";

const LANG_STORAGE_KEY = "birga_safe_lang_v1";

interface LanguageContextValue {
  lang: Locale;
  setLang: (next: Locale) => void;
  toggleLang: () => void;
  t: (uz: string, ru: string) => string;
  translateCategory: (cat: IncidentCategory) => string;
  translateStatus: (status: IncidentStatus) => string;
  translateRiskLevel: (level: RiskLevelText) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const CATEGORY_RU: Record<IncidentCategory, string> = {
  "Yo'l xavfsizligi": "Дорожная безопасность",
  Yoritish: "Освещение",
  "Ochiq quduq": "Открытый люк",
};

const STATUS_RU: Record<IncidentStatus, string> = {
  Yangi: "Новый",
  Jarayonda: "В работе",
  "Hal qilingan": "Решено",
};

const RISK_RU: Record<RiskLevelText, string> = {
  Past: "Низкий",
  "O'rta": "Средний",
  Yuqori: "Высокий",
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Locale>("uz");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "uz" || saved === "ru") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = useCallback((next: Locale) => {
    setLangState(next);
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "uz" ? "ru" : "uz");
  }, [lang, setLang]);

  const t = useCallback(
    (uz: string, ru: string) => (lang === "ru" ? ru : uz),
    [lang]
  );

  const translateCategory = useCallback(
    (cat: IncidentCategory) => (lang === "ru" ? CATEGORY_RU[cat] || cat : cat),
    [lang]
  );

  const translateStatus = useCallback(
    (status: IncidentStatus) =>
      lang === "ru" ? STATUS_RU[status] || status : status,
    [lang]
  );

  const translateRiskLevel = useCallback(
    (level: RiskLevelText) => (lang === "ru" ? RISK_RU[level] || level : level),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        translateCategory,
        translateStatus,
        translateRiskLevel,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
