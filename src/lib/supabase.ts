import { createClient, SupabaseClient } from "@supabase/supabase-js";

export type SupabaseConfigIssue =
  | null
  | "missing"
  | "dashboard_url"
  | "invalid_url";

function validateSupabaseUrl(rawUrl?: string): {
  validUrl: string | null;
  issue: SupabaseConfigIssue;
} {
  if (!rawUrl) {
    return { validUrl: null, issue: "missing" };
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { validUrl: null, issue: "invalid_url" };
    }
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (
      host === "supabase.com" ||
      host === "app.supabase.com" ||
      path.includes("/dashboard")
    ) {
      return { validUrl: null, issue: "dashboard_url" };
    }
    return { validUrl: parsed.origin, issue: null };
  } catch {
    return { validUrl: null, issue: "invalid_url" };
  }
}

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

const urlValidation = validateSupabaseUrl(rawSupabaseUrl);

export const supabaseConfigIssue: SupabaseConfigIssue = !supabaseAnonKey
  ? urlValidation.issue ?? "missing"
  : urlValidation.issue;

export const isSupabaseConfigured = Boolean(
  urlValidation.validUrl && supabaseAnonKey
);

export const supabase: SupabaseClient | null =
  urlValidation.validUrl && supabaseAnonKey
    ? createClient(urlValidation.validUrl, supabaseAnonKey, {
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      })
    : null;
