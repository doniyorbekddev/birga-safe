import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { TASHKENT_DISTRICTS } from "@/data/districts";
import {
  Incident,
  IncidentCategory,
  ResponsibleAgency,
  RiskLevelText,
} from "@/types/incident";
import { sendIncidentEmail } from "@/lib/sendIncidentEmail";

export const maxDuration = 30;
export const dynamic = "force-dynamic";

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"] as const;

interface AutopilotScenario {
  title: string;
  subType: string;
  category: IncidentCategory;
  agency: ResponsibleAgency;
  baseRisk: number;
  description: string;
  preferredPeriod?: "night" | "rush" | "any";
}

const AI_RISK_SCENARIOS: AutopilotScenario[] = [
  {
    title: "Qopqog'isiz ochiq muhandislik qudug'i",
    subType: "Ochiq quduq",
    category: "Ochiq quduq",
    agency: "FVV",
    baseRisk: 92,
    description:
      "AI 24/7 prediktiv tahlili hududda qopqog'i shikastlangan yoki ochiq kanalizatsiya qudug'i xavfini aniqladi. Piyodalar va transport uchun tezkor to'siq o'rnatish zarur.",
    preferredPeriod: "any",
  },
  {
    title: "Chorrahadagi svetofor uzilishi xavfi",
    subType: "Ishlamayotgan svetofor",
    category: "Yo'l xavfsizligi",
    agency: "YHXB",
    baseRisk: 89,
    description:
      "Yo'l harakati oqimi va sensor ma'lumotlari asosida chorraha svetoforida uzilish va tirbandlik xavfi qayd etildi. YHXB ekipajini yo'naltirish tavsiya etiladi.",
    preferredPeriod: "rush",
  },
  {
    title: "Tungi yoritish tizimi nosoz uchastka",
    subType: "Yoritilmagan ko'cha",
    category: "Yoritish",
    agency: "Elektr tarmoqlari",
    baseRisk: 81,
    description:
      "Tungi monitoring natijasida piyodalar yo'lagi va ichki mahalla ko'chasida yoritish ustunlari o'chganligi aniqlandi. Ko'rinish darajasi past.",
    preferredPeriod: "night",
  },
  {
    title: "Maktab oldi piyodalar o'tish xavfi",
    subType: "Maktab oldi xavfli hudud",
    category: "Yo'l xavfsizligi",
    agency: "YHXB",
    baseRisk: 91,
    description:
      "Ta'lim muassasasi yaqinidagi piyodalar o'tish chizig'i xiralashgan va tezlikni cheklovchi belgi yetarli emas. Bolalar xavfsizligi uchun ustuvor chora talab etiladi.",
    preferredPeriod: "rush",
  },
  {
    title: "Asfalt qoplamasida chuqur shikastlanish",
    subType: "Yo'ldagi chuqur",
    category: "Yo'l xavfsizligi",
    agency: "Obodonlashtirish",
    baseRisk: 78,
    description:
      "Magistral qatnov qismida chuqur asfalt o'yig'i shakllangan. Keskin tormozlanish va yo'l-transport hodisasi ehtimoli oshgan.",
    preferredPeriod: "any",
  },
  {
    title: "Drenaj qudug'i panjarasi siljigan",
    subType: "Ochiq drenaj qudug'i",
    category: "Ochiq quduq",
    agency: "Obodonlashtirish",
    baseRisk: 85,
    description:
      "Yo'l chetidagi yomg'ir drenaj panjarasi joyidan siljigan. Velosipedchilar, piyodalar va jamoat transporti to'xtash joyi yaqinida xavf tug'dirmoqda.",
    preferredPeriod: "any",
  },
  {
    title: "Jamoat bekati atrofi qorong'i hudud",
    subType: "Yoritilmagan bekat",
    category: "Yoritish",
    agency: "Elektr tarmoqlari",
    baseRisk: 76,
    description:
      "Avtobus bekati va yaqin piyodalar o'tish joyida tungi yoritish ishlamayapti. Kechki soatlarda jamoat xavfsizligini kuchaytirish tavsiya etiladi.",
    preferredPeriod: "night",
  },
  {
    title: "Piyodalar o'tish joyida ko'rinish to'silgan",
    subType: "Xavfli piyodalar o'tish joyi",
    category: "Yo'l xavfsizligi",
    agency: "IIV",
    baseRisk: 83,
    description:
      "Noqonuniy to'xtash va ko'rinish cheklanganligi sababli piyodalar o'tish joyida yuqori xavf klasteri shakllanmoqda. Patrul nazorati tavsiya etiladi.",
    preferredPeriod: "rush",
  },
  {
    title: "Yerosti kommunikatsiya lyuki cho'kkan",
    subType: "Cho'kkan quduq qopqog'i",
    category: "Ochiq quduq",
    agency: "FVV",
    baseRisk: 88,
    description:
      "Kommunikatsiya lyuki qopqog'i cho'kib, transport harakatiga jiddiy xavf tug'dirmoqda. Zudlik bilan texnik ko'rik va ta'mir zarur.",
    preferredPeriod: "any",
  },
  {
    title: "Ichki mahalla yoritish liniyasi uzilgan",
    subType: "Elektr yoritish uzilishi",
    category: "Yoritish",
    agency: "Elektr tarmoqlari",
    baseRisk: 74,
    description:
      "Mahalla ichki yo'lagidagi 4 ta yoritish ustuni ketma-ket ishlamayapti. Kechki vaqtda fuqarolar harakati uchun xavf darajasi o'rtacha-yuqori.",
    preferredPeriod: "night",
  },
  {
    title: "Yuk transporti chorraha xavfi",
    subType: "Xavfli chorraha yuklamasi",
    category: "Yo'l xavfsizligi",
    agency: "YHXB",
    baseRisk: 84,
    description:
      "Katta halqa yo'li tutashmasida yo'l belgilari yetishmasligi sababli to'qnashuv xavfi ortgan. Qo'shimcha belgi va patrul tavsiya etiladi.",
    preferredPeriod: "rush",
  },
  {
    title: "Tungi patrul talab etiluvchi xavf zonasi",
    subType: "Jamoat xavfsizligi signali",
    category: "Yoritish",
    agency: "IIV",
    baseRisk: 82,
    description:
      "Kam yoritilgan bog' va ko'p qavatli uylar oralig'ida tungi xavf indeksi ko'tarildi. IIV va mahalla profilaktika inspektori nazorati tavsiya etiladi.",
    preferredPeriod: "night",
  },
];

function getTashkentTimeInfo() {
  const now = new Date();
  const tashkentMs = now.getTime() + 5 * 60 * 60 * 1000;
  const tashkentDate = new Date(tashkentMs);
  const hour = tashkentDate.getUTCHours();
  const minute = tashkentDate.getUTCMinutes();
  const pad = (n: number) => String(n).padStart(2, "0");
  const period: "night" | "rush" | "day" =
    hour >= 20 || hour < 6
      ? "night"
      : (hour >= 7 && hour <= 10) || (hour >= 17 && hour <= 19)
      ? "rush"
      : "day";

  return {
    hour,
    formatted: `${pad(hour)}:${pad(minute)} (Toshkent)`,
    period,
  };
}

function getRiskLevel(score: number): RiskLevelText {
  if (score >= 80) return "Yuqori";
  if (score >= 50) return "O'rta";
  return "Past";
}

function normalizeCategory(raw: string): IncidentCategory {
  if (raw === "Yo'l xavfsizligi" || raw === "Yoritish" || raw === "Ochiq quduq") {
    return raw;
  }
  const lower = raw.toLowerCase();
  if (lower.includes("quduq") || lower.includes("qudug") || lower.includes("lyuk")) {
    return "Ochiq quduq";
  }
  if (lower.includes("yorit") || lower.includes("chiroq") || lower.includes("qorong")) {
    return "Yoritish";
  }
  return "Yo'l xavfsizligi";
}

function normalizeAgency(raw: string): ResponsibleAgency {
  const upper = raw.toUpperCase();
  if (upper.includes("YHXB")) return "YHXB";
  if (upper.includes("FVV")) return "FVV";
  if (upper.includes("IIV")) return "IIV";
  if (upper.includes("ELEKTR")) return "Elektr tarmoqlari";
  return "Obodonlashtirish";
}

function generateIncidentId(): string {
  const suffix = `${Date.now().toString().slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 4)
    .toUpperCase()}`;
  return `BS-AI-${suffix}`;
}

function getValidSupabaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      host === "supabase.com" ||
      host === "app.supabase.com" ||
      path.includes("/dashboard")
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

async function persistToSupabase(incident: Incident): Promise<boolean> {
  const url = getValidSupabaseUrl();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return false;

  try {
    const sb = createClient(url, key);
    const { error } = await sb.from("incidents").insert({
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
      image_url: null,
      created_at: incident.createdAt,
    });
    if (error) {
      console.warn("[/api/ai-autopilot] Supabase insert error:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[/api/ai-autopilot] Supabase persistence failed:", err);
    return false;
  }
}

async function generateWithGemini(
  districtName: string,
  mahallaName: string,
  tashkentTime: string,
  period: string,
  recentTitles: string[]
): Promise<{
  title: string;
  subType: string;
  category: IncidentCategory;
  riskScore: number;
  agency: ResponsibleAgency;
  description: string;
  model: string;
} | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const prompt = `Sen "Birga Safe" — Toshkent shahri 24/7 Avtonom AI Situatsion Markazining prediktiv xavf tahlilchisisan.
Hozirgi Toshkent vaqti: ${tashkentTime} (davr: ${period}).
Tuman: ${districtName}, Mahalla: ${mahallaName}.
Quyidagi yaqinda qayd etilgan sarlavhalarni TAKRORLAMA: ${recentTitles.slice(0, 6).join("; ") || "yo'q"}.

Ushbu hudud va vaqt uchun 1 ta realistik shahar xavfsizligi prediktiv riskini FAQAT qat'iy JSON formatida (o'zbek tili, lotin yozuvida) yarat:
{
  "title": "qisqa aniq sarlavha (4-7 so'z, tumanni qo'shmasdan)",
  "subType": "qisqa muammo turi (2-4 so'z)",
  "category": "Yo'l xavfsizligi" | "Yoritish" | "Ochiq quduq",
  "riskScore": 58 dan 97 gacha butun son,
  "agency": "IIV" | "YHXB" | "FVV" | "Obodonlashtirish" | "Elektr tarmoqlari",
  "description": "2 gapdan iborat rasmiy AI-monitoring tahlili va tavsiyasi"
}`;

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.75,
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText: string =
        data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!rawText) continue;

      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (!match) continue;

      const parsed = JSON.parse(match[0]) as Record<string, unknown>;
      const score = Math.max(
        55,
        Math.min(98, Math.round(Number(parsed.riskScore) || 82))
      );

      return {
        title: String(parsed.title || "Prediktiv xavfsizlik signali").slice(0, 90),
        subType: String(parsed.subType || "AI Prediktiv signal").slice(0, 50),
        category: normalizeCategory(String(parsed.category || "")),
        riskScore: score,
        agency: normalizeAgency(String(parsed.agency || "Obodonlashtirish")),
        description: String(
          parsed.description ||
            "AI 24/7 monitoring tizimi ushbu hududda yuqori xavf ehtimolini aniqladi."
        ),
        model,
      };
    } catch {
      continue;
    }
  }

  return null;
}

function buildSmartAutopilotRisk(
  recentTitles: string[],
  period: "night" | "rush" | "day"
) {
  const preferred = AI_RISK_SCENARIOS.filter((s) => {
    const notRecent = !recentTitles.some((t) =>
      t.toLowerCase().includes(s.title.toLowerCase().slice(0, 18))
    );
    if (!notRecent) return false;
    if (period === "night") {
      return s.preferredPeriod === "night" || s.preferredPeriod === "any";
    }
    if (period === "rush") {
      return s.preferredPeriod === "rush" || s.preferredPeriod === "any";
    }
    return true;
  });

  const pool = preferred.length > 0 ? preferred : AI_RISK_SCENARIOS;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const jitterScore = Math.max(
    56,
    Math.min(98, picked.baseRisk + Math.floor(Math.random() * 9) - 4)
  );

  return {
    title: picked.title,
    subType: picked.subType,
    category: picked.category,
    riskScore: jitterScore,
    agency: picked.agency,
    description: picked.description,
  };
}

async function fetchSupabaseSubscribers(): Promise<string[]> {
  const url = getValidSupabaseUrl();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return [];
  try {
    const sb = createClient(url, key);
    const { data, error } = await sb
      .from("email_subscribers")
      .select("email")
      .eq("active", true)
      .limit(100);
    if (error || !Array.isArray(data)) return [];
    return data
      .map((row) => String((row as { email?: string }).email || "").trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function runAutopilot(req: NextRequest) {
  let recentTitles: string[] = [];
  let recentDistricts: string[] = [];
  const queryTo = req.nextUrl.searchParams.get("to") || "";
  let recipients: string[] = queryTo
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  let shouldSendEmail = req.nextUrl.searchParams.get("sendEmail") !== "0";
  let onlyExplicitRecipients = false;

  if (req.method === "POST") {
    try {
      const body = (await req.json()) as {
        recentTitles?: string[];
        recentDistricts?: string[];
        recipients?: string[];
        sendEmail?: boolean;
        onlyExplicitRecipients?: boolean;
      };
      if (Array.isArray(body.recentTitles)) {
        recentTitles = body.recentTitles.slice(0, 12);
      }
      if (Array.isArray(body.recentDistricts)) {
        recentDistricts = body.recentDistricts.slice(0, 5);
      }
      if (Array.isArray(body.recipients)) {
        recipients = body.recipients.filter(
          (e): e is string => typeof e === "string"
        );
      }
      if (typeof body.sendEmail === "boolean") {
        shouldSendEmail = body.sendEmail;
      }
      if (typeof body.onlyExplicitRecipients === "boolean") {
        onlyExplicitRecipients = body.onlyExplicitRecipients;
      }
    } catch {
      // optional body
    }
  } else {
    // 24/7 Server Cron GET: also include any active public subscribers saved in Supabase
    const cloudSubscribers = await fetchSupabaseSubscribers();
    recipients = [...recipients, ...cloudSubscribers];
  }

  const timeInfo = getTashkentTimeInfo();

  // Pick a district preferring ones not used in the last couple of cycles
  const availableDistricts = TASHKENT_DISTRICTS.filter(
    (d) => !recentDistricts.slice(0, 3).includes(d.name)
  );
  const districtPool =
    availableDistricts.length > 0 ? availableDistricts : TASHKENT_DISTRICTS;
  const district =
    districtPool[Math.floor(Math.random() * districtPool.length)];
  const mahalla =
    district.mahallas[Math.floor(Math.random() * district.mahallas.length)] ||
    district.name;

  // Realistic GPS jitter within ~1.4 km of district center
  const lat = Number(
    (district.lat + (Math.random() - 0.5) * 0.022).toFixed(5)
  );
  const lng = Number(
    (district.lng + (Math.random() - 0.5) * 0.026).toFixed(5)
  );

  const geminiResult = await generateWithGemini(
    district.name,
    mahalla,
    timeInfo.formatted,
    timeInfo.period,
    recentTitles
  );

  const chosen =
    geminiResult || buildSmartAutopilotRisk(recentTitles, timeInfo.period);
  const engine = geminiResult
    ? `gemini:${geminiResult.model}`
    : "predictive-ai-24-7";

  const incident: Incident = {
    id: generateIncidentId(),
    title: `${chosen.title} — ${district.name}`,
    category: chosen.category,
    subType: chosen.subType,
    riskScore: chosen.riskScore,
    riskLevel: getRiskLevel(chosen.riskScore),
    agency: chosen.agency,
    district: district.name,
    mahalla,
    address: `${district.name} tumani, ${mahalla} mahallasi (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    lat,
    lng,
    status: "Yangi",
    description: `${chosen.description} [AI Avtopilot 24/7 • ${timeInfo.formatted}]`,
    createdAt: new Date().toISOString(),
    imageUrl: null,
    aiConfidence: geminiResult
      ? 96
      : 92 + Math.floor(Math.random() * 6),
    reporter: "AI Avtopilot 24/7",
    upvotes: 1,
  };

  const [savedToSupabase, emailResult] = await Promise.all([
    persistToSupabase(incident),
    shouldSendEmail
      ? sendIncidentEmail({
          id: incident.id,
          title: incident.title,
          category: incident.category,
          riskScore: incident.riskScore,
          riskLevel: incident.riskLevel,
          agency: incident.agency,
          district: incident.district,
          mahalla: incident.mahalla,
          address: incident.address,
          description: incident.description,
          lat: incident.lat,
          lng: incident.lng,
          status: incident.status,
          recipients,
          onlyExplicitRecipients,
          isAutopilot: true,
          engine,
          tashkentTime: timeInfo.formatted,
        })
      : Promise.resolve({
          sent: false,
          mode: "no_recipients" as const,
          recipients: [],
          message: "",
        }),
  ]);

  return NextResponse.json({
    ok: true,
    incident,
    engine,
    tashkentTime: timeInfo.formatted,
    savedToSupabase,
    email: emailResult,
  });
}

export async function GET(req: NextRequest) {
  return runAutopilot(req);
}

export async function POST(req: NextRequest) {
  return runAutopilot(req);
}
