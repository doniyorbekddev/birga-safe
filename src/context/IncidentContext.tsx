"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import {
  Incident,
  IncidentCategory,
  IncidentStatus,
  ResponsibleAgency,
  RiskLevelText,
} from "@/types/incident";
import { INITIAL_INCIDENTS } from "@/data/initialIncidents";
import {
  supabase,
  supabaseConfigIssue,
  SupabaseConfigIssue,
} from "@/lib/supabase";
import { getSavedGmailSubscribers } from "@/lib/emailSubscribers";

const STORAGE_KEY = "birga_safe_incidents_v1";
const MY_REPORTS_KEY = "birga_safe_my_reports_v1";
const UPVOTED_KEY = "birga_safe_upvoted_v1";
const AUTOPILOT_ENABLED_KEY = "birga_safe_ai_autopilot_enabled_v1";
const AUTOPILOT_EMAIL_ENABLED_KEY = "birga_safe_ai_autopilot_email_v1";
const AUTOPILOT_INTERVAL_KEY = "birga_safe_ai_autopilot_interval_v1";
const AUTOPILOT_DAILY_EMAIL_KEY = "birga_safe_ai_daily_email_v1";
const GUEST_SUBSCRIBED_EMAIL_KEY = "birga_safe_guest_email_v1";
const MAX_BROWSER_EMAILS_PER_DAY = 30;
const BROADCAST_CHANNEL_NAME = "birga-safe-incidents-sync";
const MAX_STORED_INCIDENTS = 1000;

interface SupabaseIncidentRow {
  id: string;
  title: string;
  category: string;
  risk_score: number;
  severity: string;
  agency: string;
  district: string;
  mahalla: string;
  description: string;
  status: string;
  lat: number;
  lng: number;
  image_url: string | null;
  created_at: string;
}

function normalizeCategory(raw: string): IncidentCategory {
  if (
    raw === "Yo'l xavfsizligi" ||
    raw === "Yoritish" ||
    raw === "Ochiq quduq"
  ) {
    return raw;
  }
  const lower = raw.toLowerCase();
  if (lower.includes("quduq") || lower.includes("qudug") || lower.includes("lyuk")) {
    return "Ochiq quduq";
  }
  if (lower.includes("yorit") || lower.includes("chiroq")) return "Yoritish";
  return "Yo'l xavfsizligi";
}

function normalizeStatus(raw: string): IncidentStatus {
  if (raw === "Hal qilingan" || raw === "Hal qilindi") return "Hal qilingan";
  if (raw === "Jarayonda") return "Jarayonda";
  return "Yangi";
}

function normalizeAgency(raw: string): ResponsibleAgency {
  if (
    raw === "IIV" ||
    raw === "YHXB" ||
    raw === "FVV" ||
    raw === "Obodonlashtirish" ||
    raw === "Elektr tarmoqlari"
  ) {
    return raw;
  }
  return "Obodonlashtirish";
}

function normalizeSeverity(score: number, raw?: string): RiskLevelText {
  if (raw === "Past" || raw === "O'rta" || raw === "Yuqori") return raw;
  if (score >= 80) return "Yuqori";
  if (score >= 50) return "O'rta";
  return "Past";
}

function mapRowToIncident(row: SupabaseIncidentRow): Incident {
  const score = Number.isFinite(row.risk_score) ? row.risk_score : 50;
  const category = normalizeCategory(row.category || "");
  return {
    id: row.id,
    title: row.title || "Shahar xavfsizligi signali",
    category,
    subType: row.title?.split("—")[0]?.trim() || category,
    riskScore: score,
    riskLevel: normalizeSeverity(score, row.severity),
    agency: normalizeAgency(row.agency || ""),
    district: row.district || "Toshkent",
    mahalla: row.mahalla || row.district || "Markaz",
    address: `${row.district || "Toshkent"} tumani, ${row.mahalla || "Markaz"}`,
    lat: Number(row.lat) || 41.3111,
    lng: Number(row.lng) || 69.2797,
    status: normalizeStatus(row.status || "Yangi"),
    description: row.description || "",
    createdAt: row.created_at || new Date().toISOString(),
    imageUrl: row.image_url ?? null,
    aiConfidence: 95,
    reporter: row.id.startsWith("BS-AI-")
      ? "AI Avtopilot 24/7"
      : "Fuqaro (AI-xabar)",
    upvotes: 1,
  };
}

function mapIncidentToRow(incident: Incident): SupabaseIncidentRow {
  return {
    id: incident.id,
    title: incident.title,
    category: incident.category,
    risk_score: incident.riskScore,
    severity: incident.riskLevel,
    agency: incident.agency,
    district: incident.district,
    mahalla: incident.mahalla,
    description: incident.description,
    status: incident.status,
    lat: incident.lat,
    lng: incident.lng,
    image_url: incident.imageUrl ?? null,
    created_at: incident.createdAt,
  };
}

function readLocalIncidents(): Incident[] | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Incident[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error("Failed to read incidents from localStorage:", err);
  }
  return null;
}

function readStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function writeStringArray(key: string, values: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // ignore
  }
}

export type RealtimeStatus = "live" | "local";

interface IncidentContextValue {
  incidents: Incident[];
  isLoaded: boolean;
  realtimeMode: "supabase" | "local";
  realtimeStatus: RealtimeStatus;
  configIssue: SupabaseConfigIssue;
  mySubmittedIds: string[];
  upvotedIds: string[];
  // 24/7 Autonomous AI Autopilot
  autopilotEnabled: boolean;
  autopilotEmailEnabled: boolean;
  autopilotIntervalSec: number;
  nextRunInSec: number;
  isGeneratingRisk: boolean;
  aiGeneratedCount: number;
  aiEmailsSentCount: number;
  guestSubscribedEmail: string | null;
  lastAiIncident: Incident | null;
  lastAiEngine: string | null;
  lastAiEmailStatus: string | null;
  toggleAutopilot: () => void;
  toggleAutopilotEmail: () => void;
  setAutopilotInterval: (seconds: number) => void;
  subscribeGuestEmail: (
    email: string,
    district?: string
  ) => Promise<{ ok: boolean; message: string }>;
  unsubscribeGuestEmail: () => Promise<void>;
  triggerAiRiskNow: (
    mode?: "auto" | "guest" | "admin"
  ) => Promise<Incident | null>;
  dismissLastAiIncident: () => void;
  // CRUD
  addIncident: (incident: Omit<Incident, "id" | "createdAt">) => Incident;
  updateIncidentStatus: (id: string, status: IncidentStatus) => void;
  updateStatus: (id: string, status: IncidentStatus) => void;
  updateIncidentNote: (id: string, note: string) => void;
  toggleUpvote: (id: string) => void;
  resetDemoData: () => void;
}

const IncidentContext = createContext<IncidentContextValue | undefined>(
  undefined
);

export function IncidentProvider({ children }: { children: React.ReactNode }) {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const incidentsRef = useRef<Incident[]>(INITIAL_INCIDENTS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [realtimeMode, setRealtimeMode] = useState<"supabase" | "local">(
    "local"
  );
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>("local");
  const [mySubmittedIds, setMySubmittedIds] = useState<string[]>([]);
  const [upvotedIds, setUpvotedIds] = useState<string[]>([]);

  // 24/7 Autonomous AI Autopilot state
  const [autopilotEnabled, setAutopilotEnabled] = useState<boolean>(true);
  const [autopilotEmailEnabled, setAutopilotEmailEnabled] =
    useState<boolean>(true);
  const [autopilotIntervalSec, setAutopilotIntervalSec] = useState<number>(45);
  const [nextRunInSec, setNextRunInSec] = useState<number>(45);
  const [isGeneratingRisk, setIsGeneratingRisk] = useState<boolean>(false);
  const [aiEmailsSentCount, setAiEmailsSentCount] = useState<number>(0);
  const [guestSubscribedEmail, setGuestSubscribedEmail] = useState<
    string | null
  >(null);
  const [lastAiIncident, setLastAiIncident] = useState<Incident | null>(null);
  const [lastAiEngine, setLastAiEngine] = useState<string | null>(null);
  const [lastAiEmailStatus, setLastAiEmailStatus] = useState<string | null>(
    null
  );

  const isGeneratingRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    incidentsRef.current = incidents;
  }, [incidents]);

  const aiGeneratedCount = incidents.filter(
    (inc) => inc.id.startsWith("BS-AI-") || inc.reporter === "AI Avtopilot 24/7"
  ).length;

  const broadcastIncidents = useCallback((next: Incident[]) => {
    try {
      channelRef.current?.postMessage({ type: "sync", incidents: next });
    } catch {
      // ignore
    }
  }, []);

  // Load persisted autopilot & guest subscription settings
  useEffect(() => {
    try {
      const savedEnabled = localStorage.getItem(AUTOPILOT_ENABLED_KEY);
      if (savedEnabled === "false") setAutopilotEnabled(false);

      const savedEmailEnabled = localStorage.getItem(
        AUTOPILOT_EMAIL_ENABLED_KEY
      );
      if (savedEmailEnabled === "false") setAutopilotEmailEnabled(false);

      const savedGuest = localStorage.getItem(GUEST_SUBSCRIBED_EMAIL_KEY);
      if (savedGuest && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(savedGuest)) {
        setGuestSubscribedEmail(savedGuest);
      }

      const savedInterval = Number(
        localStorage.getItem(AUTOPILOT_INTERVAL_KEY)
      );
      if ([30, 45, 90, 300].includes(savedInterval)) {
        setAutopilotIntervalSec(savedInterval);
        setNextRunInSec(savedInterval);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const client = supabase;

    setMySubmittedIds(readStringArray(MY_REPORTS_KEY));
    setUpvotedIds(readStringArray(UPVOTED_KEY));

    if (typeof BroadcastChannel !== "undefined") {
      try {
        const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        channelRef.current = bc;
        bc.onmessage = (event) => {
          if (
            isMounted &&
            event.data?.type === "sync" &&
            Array.isArray(event.data.incidents)
          ) {
            setIncidents(event.data.incidents as Incident[]);
          }
        };
      } catch {
        // ignore if unsupported
      }
    }

    async function loadInitialData() {
      if (!client) {
        const localData = readLocalIncidents();
        if (isMounted) {
          if (localData) setIncidents(localData);
          setRealtimeMode("local");
          setRealtimeStatus("local");
          setIsLoaded(true);
        }
        return;
      }

      try {
        const { data, error } = await client
          .from("incidents")
          .select(
            "id, title, category, risk_score, severity, agency, district, mahalla, description, status, lat, lng, image_url, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(MAX_STORED_INCIDENTS);

        if (error) {
          throw error;
        }

        if (isMounted) {
          if (data && data.length > 0) {
            const remoteIncidents = (data as SupabaseIncidentRow[]).map(
              mapRowToIncident
            );
            const remoteIds = new Set(remoteIncidents.map((item) => item.id));
            const remainingDemo = INITIAL_INCIDENTS.filter(
              (item) => !remoteIds.has(item.id)
            );
            setIncidents(
              [...remoteIncidents, ...remainingDemo].slice(
                0,
                MAX_STORED_INCIDENTS
              )
            );
          } else {
            const localData = readLocalIncidents();
            setIncidents(localData || INITIAL_INCIDENTS);
          }
          setRealtimeMode("supabase");
          setIsLoaded(true);
        }
      } catch (err) {
        console.warn(
          "Supabase fetch failed, falling back to localStorage:",
          err
        );
        const localData = readLocalIncidents();
        if (isMounted) {
          if (localData) setIncidents(localData);
          setRealtimeMode("local");
          setRealtimeStatus("local");
          setIsLoaded(true);
        }
      }
    }

    loadInitialData();

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Incident[];
          if (Array.isArray(parsed) && parsed.length > 0 && isMounted) {
            setIncidents(parsed);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", handleStorageSync);

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === "visible" && client) {
        loadInitialData();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityOrOnline);
    window.addEventListener("online", handleVisibilityOrOnline);

    if (!client) {
      return () => {
        isMounted = false;
        window.removeEventListener("storage", handleStorageSync);
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityOrOnline
        );
        window.removeEventListener("online", handleVisibilityOrOnline);
        channelRef.current?.close();
        channelRef.current = null;
      };
    }

    const channel = client
      .channel("birga-safe-incidents-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "incidents",
        },
        (payload) => {
          if (!isMounted || !payload.new) return;
          const incoming = mapRowToIncident(payload.new as SupabaseIncidentRow);
          setIncidents((prev) => {
            if (prev.some((item) => item.id === incoming.id)) {
              return prev.map((item) =>
                item.id === incoming.id ? incoming : item
              );
            }
            return [incoming, ...prev].slice(0, MAX_STORED_INCIDENTS);
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "incidents",
        },
        (payload) => {
          if (!isMounted || !payload.new) return;
          const updated = mapRowToIncident(payload.new as SupabaseIncidentRow);
          setIncidents((prev) =>
            prev.map((item) =>
              item.id === updated.id
                ? {
                    ...item,
                    ...updated,
                    inspectorNote: item.inspectorNote,
                    upvotes: item.upvotes,
                  }
                : item
            )
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "incidents",
        },
        (payload) => {
          if (!isMounted || !payload.old) return;
          const deletedId = (payload.old as { id?: string }).id;
          if (!deletedId) return;
          setIncidents((prev) => prev.filter((item) => item.id !== deletedId));
        }
      )
      .subscribe((status) => {
        if (!isMounted) return;
        setRealtimeStatus(status === "SUBSCRIBED" ? "live" : "local");
      });

    return () => {
      isMounted = false;
      window.removeEventListener("storage", handleStorageSync);
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      window.removeEventListener("online", handleVisibilityOrOnline);
      client.removeChannel(channel);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents));
    } catch {
      try {
        // Fallback: keep all incidents but strip heavy base64 image previews from older entries
        const compact = incidents.map((item, idx) =>
          idx < 10 ? item : { ...item, imageUrl: null }
        );
        localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      } catch (err) {
        console.error("Failed to persist incidents to localStorage:", err);
      }
    }
  }, [incidents, isLoaded]);

  // Trigger 24/7 AI Risk Generator (/api/ai-autopilot)
  // - mode="admin": inspector explicitly triggered from /admin -> sends to ALERT_EMAIL_TO + admin subscribers
  // - mode="guest" / "auto": ONLY sends to the visitor's own subscribed Gmail (onlyExplicitRecipients: true), NEVER spamming ALERT_EMAIL_TO
  const triggerAiRiskNow = useCallback(
    async (mode: "auto" | "guest" | "admin" = "guest"): Promise<Incident | null> => {
      if (isGeneratingRef.current) return null;
      isGeneratingRef.current = true;
      setIsGeneratingRisk(true);

      try {
        const recentTitles = incidentsRef.current
          .slice(0, 10)
          .map((i) => i.title);
        const recentDistricts = incidentsRef.current
          .slice(0, 4)
          .map((i) => i.district);

        const todayKey = new Date().toISOString().slice(0, 10);
        let dailyCount = 0;
        try {
          const rawDaily = localStorage.getItem(AUTOPILOT_DAILY_EMAIL_KEY);
          if (rawDaily) {
            const parsed = JSON.parse(rawDaily) as {
              date?: string;
              count?: number;
            };
            if (parsed.date === todayKey && typeof parsed.count === "number") {
              dailyCount = parsed.count;
            }
          }
        } catch {
          dailyCount = 0;
        }

        const isAdminDispatch = mode === "admin";
        const recipients = isAdminDispatch
          ? getSavedGmailSubscribers()
          : guestSubscribedEmail
          ? [guestSubscribedEmail]
          : [];
        const onlyExplicitRecipients = !isAdminDispatch;

        const withinDailyLimit = dailyCount < MAX_BROWSER_EMAILS_PER_DAY;
        const shouldSendEmail = isAdminDispatch
          ? autopilotEmailEnabled
          : Boolean(
              autopilotEmailEnabled &&
                guestSubscribedEmail &&
                (mode === "guest" || withinDailyLimit)
            );

        const res = await fetch("/api/ai-autopilot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recentTitles,
            recentDistricts,
            recipients,
            sendEmail: shouldSendEmail,
            onlyExplicitRecipients,
          }),
        });

        if (!res.ok) return null;
        const data = (await res.json()) as {
          ok?: boolean;
          incident?: Incident;
          engine?: string;
          tashkentTime?: string;
          email?: { sent?: boolean; message?: string };
        };

        if (!data.ok || !data.incident) return null;

        const generated = data.incident;
        setIncidents((prev) => {
          if (prev.some((item) => item.id === generated.id)) return prev;
          const next = [generated, ...prev].slice(0, MAX_STORED_INCIDENTS);
          broadcastIncidents(next);
          return next;
        });
        setLastAiIncident(generated);
        setLastAiEngine(data.engine || "predictive-ai-24-7");

        if (shouldSendEmail && data.email) {
          const stamp = data.tashkentTime || "";
          setLastAiEmailStatus(
            stamp
              ? `${stamp} — ${data.email.message || ""}`
              : data.email.message || null
          );
          if (data.email.sent) {
            const nextCount = dailyCount + 1;
            setAiEmailsSentCount(nextCount);
            try {
              localStorage.setItem(
                AUTOPILOT_DAILY_EMAIL_KEY,
                JSON.stringify({ date: todayKey, count: nextCount })
              );
            } catch {
              // ignore
            }
          }
        } else if (!isAdminDispatch && !guestSubscribedEmail) {
          setLastAiEmailStatus(null);
        } else if (!autopilotEmailEnabled) {
          setLastAiEmailStatus("AI Gmail xabarnomalari o'chirilgan.");
        } else if (!withinDailyLimit) {
          setLastAiEmailStatus(
            `Kunlik Gmail himoya limiti (${MAX_BROWSER_EMAILS_PER_DAY}) ga yetildi.`
          );
        }

        setNextRunInSec(autopilotIntervalSec);
        return generated;
      } catch (err) {
        console.warn("AI Autopilot cycle skipped:", err);
        return null;
      } finally {
        isGeneratingRef.current = false;
        setIsGeneratingRisk(false);
      }
    },
    [
      autopilotEmailEnabled,
      autopilotIntervalSec,
      broadcastIncidents,
      guestSubscribedEmail,
    ]
  );

  // 24/7 continuous 1-second ticker that auto-fires AI risk generation
  useEffect(() => {
    if (!isLoaded || !autopilotEnabled) return;

    const timer = window.setInterval(() => {
      setNextRunInSec((prev) => {
        if (prev <= 1) {
          void triggerAiRiskNow("auto");
          return autopilotIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isLoaded, autopilotEnabled, autopilotIntervalSec, triggerAiRiskNow]);

  const subscribeGuestEmail = useCallback(
    async (
      email: string,
      district?: string
    ): Promise<{ ok: boolean; message: string }> => {
      const clean = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        return {
          ok: false,
          message: "Iltimos, to'g'ri Gmail manzilini kiriting.",
        };
      }
      try {
        const res = await fetch("/api/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: clean, district }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            message: data.message || "Obuna bo'lishda xatolik yuz berdi.",
          };
        }
        setGuestSubscribedEmail(clean);
        setAutopilotEmailEnabled(true);
        try {
          localStorage.setItem(GUEST_SUBSCRIBED_EMAIL_KEY, clean);
          localStorage.setItem(AUTOPILOT_EMAIL_ENABLED_KEY, "true");
        } catch {
          // ignore
        }
        return {
          ok: true,
          message:
            data.message ||
            `${clean} obuna qilindi! Tasdiqlovchi xabar Gmailga yuborildi.`,
        };
      } catch {
        return {
          ok: false,
          message: "Tarmoq xatosi yuz berdi. Qayta urinib ko'ring.",
        };
      }
    },
    []
  );

  const unsubscribeGuestEmail = useCallback(async () => {
    const current = guestSubscribedEmail;
    setGuestSubscribedEmail(null);
    setLastAiEmailStatus(null);
    try {
      localStorage.removeItem(GUEST_SUBSCRIBED_EMAIL_KEY);
    } catch {
      // ignore
    }
    if (current) {
      await fetch("/api/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: current }),
      }).catch(() => undefined);
    }
  }, [guestSubscribedEmail]);

  const toggleAutopilot = useCallback(() => {
    setAutopilotEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOPILOT_ENABLED_KEY, String(next));
      } catch {
        // ignore
      }
      if (next) setNextRunInSec(autopilotIntervalSec);
      return next;
    });
  }, [autopilotIntervalSec]);

  const toggleAutopilotEmail = useCallback(() => {
    setAutopilotEmailEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOPILOT_EMAIL_ENABLED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setAutopilotInterval = useCallback((seconds: number) => {
    setAutopilotIntervalSec(seconds);
    setNextRunInSec(seconds);
    try {
      localStorage.setItem(AUTOPILOT_INTERVAL_KEY, String(seconds));
    } catch {
      // ignore
    }
  }, []);

  const dismissLastAiIncident = useCallback(() => {
    setLastAiIncident(null);
    setLastAiEmailStatus(null);
  }, []);

  const addIncident = useCallback(
    (newIncidentData: Omit<Incident, "id" | "createdAt">): Incident => {
      const uniqueSuffix = `${Date.now().toString().slice(-4)}${Math.random()
        .toString(36)
        .slice(2, 4)
        .toUpperCase()}`;
      const newIncident: Incident = {
        ...newIncidentData,
        id: `BS-2026-${uniqueSuffix}`,
        createdAt: new Date().toISOString(),
        upvotes: newIncidentData.upvotes ?? 1,
      };

      setIncidents((prev) => {
        const next = [newIncident, ...prev].slice(0, MAX_STORED_INCIDENTS);
        broadcastIncidents(next);
        return next;
      });

      setMySubmittedIds((prev) => {
        const next = [
          newIncident.id,
          ...prev.filter((id) => id !== newIncident.id),
        ];
        writeStringArray(MY_REPORTS_KEY, next);
        return next;
      });

      if (supabase) {
        supabase
          .from("incidents")
          .insert(mapIncidentToRow(newIncident))
          .then(({ error }) => {
            if (error) {
              console.warn(
                "Supabase insert failed, kept in localStorage fallback:",
                error.message
              );
            }
          });
      }

      return newIncident;
    },
    [broadcastIncidents]
  );

  const updateIncidentStatus = useCallback(
    (id: string, status: IncidentStatus) => {
      const normalized = normalizeStatus(status);
      const existing = incidentsRef.current.find((item) => item.id === id);
      const resolvedAt =
        normalized === "Hal qilingan" ? new Date().toISOString() : null;
      const updatedIncident = existing
        ? { ...existing, status: normalized, resolvedAt }
        : undefined;

      setIncidents((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, status: normalized, resolvedAt } : item
        );
        broadcastIncidents(next);
        return next;
      });

      if (supabase) {
        const query = updatedIncident
          ? supabase
              .from("incidents")
              .upsert(mapIncidentToRow(updatedIncident), { onConflict: "id" })
          : supabase
              .from("incidents")
              .update({ status: normalized })
              .eq("id", id);

        query.then(({ error }) => {
          if (error) {
            console.warn(
              "Supabase status sync failed, kept in localStorage fallback:",
              error.message
            );
          }
        });
      }
    },
    [broadcastIncidents]
  );

  const updateIncidentNote = useCallback(
    (id: string, note: string) => {
      const trimmed = note.trim();
      setIncidents((prev) => {
        const next = prev.map((item) =>
          item.id === id ? { ...item, inspectorNote: trimmed } : item
        );
        broadcastIncidents(next);
        return next;
      });
    },
    [broadcastIncidents]
  );

  const toggleUpvote = useCallback(
    (id: string) => {
      setUpvotedIds((prevIds) => {
        const already = prevIds.includes(id);
        const nextIds = already
          ? prevIds.filter((item) => item !== id)
          : [...prevIds, id];
        writeStringArray(UPVOTED_KEY, nextIds);

        setIncidents((prevInc) => {
          const nextInc = prevInc.map((inc) => {
            if (inc.id !== id) return inc;
            const current = inc.upvotes ?? 1;
            return {
              ...inc,
              upvotes: Math.max(1, current + (already ? -1 : 1)),
            };
          });
          broadcastIncidents(nextInc);
          return nextInc;
        });

        return nextIds;
      });
    },
    [broadcastIncidents]
  );

  const resetDemoData = useCallback(() => {
    setIncidents(INITIAL_INCIDENTS);
    setLastAiIncident(null);
    broadcastIncidents(INITIAL_INCIDENTS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [broadcastIncidents]);

  return (
    <IncidentContext.Provider
      value={{
        incidents,
        isLoaded,
        realtimeMode,
        realtimeStatus,
        configIssue: supabaseConfigIssue,
        mySubmittedIds,
        upvotedIds,
        autopilotEnabled,
        autopilotEmailEnabled,
        autopilotIntervalSec,
        nextRunInSec,
        isGeneratingRisk,
        aiGeneratedCount,
        aiEmailsSentCount,
        guestSubscribedEmail,
        lastAiIncident,
        lastAiEngine,
        lastAiEmailStatus,
        toggleAutopilot,
        toggleAutopilotEmail,
        setAutopilotInterval,
        subscribeGuestEmail,
        unsubscribeGuestEmail,
        triggerAiRiskNow,
        dismissLastAiIncident,
        addIncident,
        updateIncidentStatus,
        updateStatus: updateIncidentStatus,
        updateIncidentNote,
        toggleUpvote,
        resetDemoData,
      }}
    >
      {children}
    </IncidentContext.Provider>
  );
}

export function useIncidents() {
  const ctx = useContext(IncidentContext);
  if (!ctx) {
    throw new Error("useIncidents must be used within IncidentProvider");
  }
  return ctx;
}
