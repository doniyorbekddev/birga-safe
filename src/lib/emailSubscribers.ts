const SUBSCRIBERS_KEY = "birga_safe_gmail_subscribers_v1";

export function getSavedGmailSubscribers(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SUBSCRIBERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function saveGmailSubscribers(emails: string[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SUBSCRIBERS_KEY, JSON.stringify(emails));
  } catch {
    // ignore storage errors
  }
}
