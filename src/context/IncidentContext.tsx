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
import { supabase } from "@/lib/supabase";

const STORAGE_KEY = "birga_safe_incidents_v1";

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
  if (raw === "Yo'l xavfsizligi" || raw === "Yoritish" || raw === "Ochiq quduq") {
    return raw;
  }
  const lower = raw.toLowerCase();
  if (lower.includes("quduq") || lower.includes("lyuk")) return "Ochiq quduq";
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
    reporter: "Fuqaro (AI-xabar)",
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

interface IncidentContextValue {
  incidents: Incident[];
  isLoaded: boolean;
  realtimeMode: "supabase" | "local";
  addIncident: (incident: Omit<Incident, "id" | "createdAt">) => Incident;
  updateIncidentStatus: (id: string, status: IncidentStatus) => void;
  updateStatus: (id: string, status: IncidentStatus) => void;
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

  useEffect(() => {
    incidentsRef.current = incidents;
  }, [incidents]);

  useEffect(() => {
    let isMounted = true;
    const client = supabase;

    async function loadInitialData() {
      if (!client) {
        const localData = readLocalIncidents();
        if (isMounted) {
          if (localData) setIncidents(localData);
          setRealtimeMode("local");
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
          .order("created_at", { ascending: false });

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
            setIncidents([...remoteIncidents, ...remainingDemo]);
          } else {
            // If Supabase table is empty, show initial demo incidents
            setIncidents(INITIAL_INCIDENTS);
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
          setIsLoaded(true);
        }
      }
    }

    loadInitialData();

    // Auto-sync across browser tabs when localStorage changes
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

    // Auto-refresh when returning to the tab or regaining internet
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
        document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
        window.removeEventListener("online", handleVisibilityOrOnline);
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
            return [incoming, ...prev];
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
            prev.map((item) => (item.id === updated.id ? updated : item))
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
      .subscribe();

    return () => {
      isMounted = false;
      window.removeEventListener("storage", handleStorageSync);
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      window.removeEventListener("online", handleVisibilityOrOnline);
      client.removeChannel(channel);
    };
  }, []);

  // Persist to localStorage as seamless offline/fallback cache
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents));
    } catch (err) {
      console.error("Failed to persist incidents to localStorage:", err);
    }
  }, [incidents, isLoaded]);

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
      };

      // Optimistic UI update
      setIncidents((prev) => [newIncident, ...prev]);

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
    []
  );

  const updateIncidentStatus = useCallback(
    (id: string, status: IncidentStatus) => {
      const normalized = normalizeStatus(status);
      const existing = incidentsRef.current.find((item) => item.id === id);
      const updatedIncident = existing
        ? { ...existing, status: normalized }
        : undefined;

      // Optimistic UI update
      setIncidents((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: normalized } : item
        )
      );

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
    []
  );

  const resetDemoData = useCallback(() => {
    setIncidents(INITIAL_INCIDENTS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <IncidentContext.Provider
      value={{
        incidents,
        isLoaded,
        realtimeMode,
        addIncident,
        updateIncidentStatus,
        updateStatus: updateIncidentStatus,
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
