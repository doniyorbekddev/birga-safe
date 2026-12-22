import { NextRequest, NextResponse } from "next/server";
import { AIAnalysisResult, IncidentCategory, ResponsibleAgency, RiskLevelText } from "@/types/incident";

interface AnalyzeRequestBody {
  imageBase64?: string;
  mimeType?: string;
  comment?: string;
  district?: string;
  fileName?: string;
}

const FALLBACK_SCENARIOS: Array<{
  keywords: string[];
  result: AIAnalysisResult;
}> = [
  {
    keywords: ["quduq", "lyuk", "люк", "kolodes", "manhole", "qopqoq"],
    result: {
      muammo_turi: "Ochiq kanalizatsiya qudug'i",
      kategoriya: "Ochiq quduq",
      xavf_darajasi: 93,
      daraja_matni: "Yuqori",
      tegishli_organ: "FVV",
      qisqa_tavsif:
        "Tasvirda qopqog'isiz ochiq muhandislik qudug'i aniqlandi. Piyodalar va transport vositalari uchun o'ta yuqori jarohatlanish xavfi mavjud. Zudlik bilan to'siq o'rnatish va qopqoq bilan yopish tavsiya etiladi.",
      source: "fallback",
    },
  },
  {
    keywords: ["svetofor", "светофор", "traffic", "chorraha", "signal"],
    result: {
      muammo_turi: "Ishlamayotgan svetofor",
      kategoriya: "Yo'l xavfsizligi",
      xavf_darajasi: 89,
      daraja_matni: "Yuqori",
      tegishli_organ: "YHXB",
      qisqa_tavsif:
        "Chorrahadagi svetofor qurilmasi ishlamayotgani yoki noto'g'ri rejimda ekanligi qayd etildi. Tirbandlik va yo'l-transport hodisasi ehtimoli yuqori.",
      source: "fallback",
    },
  },
  {
    keywords: ["chiroq", "yorit", "qorong", "тёмн", "темн", "свет", "light", "dark", "lamp"],
    result: {
      muammo_turi: "Yoritilmagan ko'cha uchastkasi",
      kategoriya: "Yoritish",
      xavf_darajasi: 74,
      daraja_matni: "O'rta",
      tegishli_organ: "Elektr tarmoqlari",
      qisqa_tavsif:
        "Ko'cha yoritish ustunlari ishlamayotgani sababli hududda ko'rinish darajasi keskin pasaygan. Tungi vaqtda piyodalar xavfsizligi va jamoat tartibini ta'minlash uchun ta'mir talab etiladi.",
      source: "fallback",
    },
  },
  {
    keywords: ["maktab", "bolalar", "школа", "school", "zebra", "o'tish"],
    result: {
      muammo_turi: "Maktab oldi xavfli piyodalar hududi",
      kategoriya: "Yo'l xavfsizligi",
      xavf_darajasi: 91,
      daraja_matni: "Yuqori",
      tegishli_organ: "YHXB",
      qisqa_tavsif:
        "Ta'lim muassasasi yaqinida piyodalar o'tish chiziqlari va ogohlantiruvchi belgilar talabga javob bermaydi. O'quvchilar xavfsizligi uchun tezkor chora ko'rish lozim.",
      source: "fallback",
    },
  },
  {
    keywords: ["chuqur", "yama", "яма", "asfalt", "yo'l", "дорог", "pothole"],
    result: {
      muammo_turi: "Yo'l qatnov qismidagi chuqur",
      kategoriya: "Yo'l xavfsizligi",
      xavf_darajasi: 78,
      daraja_matni: "O'rta",
      tegishli_organ: "Obodonlashtirish",
      qisqa_tavsif:
        "Asfalt qoplamasida chuqur shikastlanish aniqlandi. Transport vositalari harakatiga to'sqinlik qilib, favqulodda tormozlanish va YTH xavfini keltirib chiqarmoqda.",
      source: "fallback",
    },
  },
];

function inferCategory(muammoTuri: string): IncidentCategory {
  const lower = muammoTuri.toLowerCase();
  if (lower.includes("quduq") || lower.includes("lyuk") || lower.includes("drenaj")) {
    return "Ochiq quduq";
  }
  if (lower.includes("yorit") || lower.includes("chiroq") || lower.includes("qorong")) {
    return "Yoritish";
  }
  return "Yo'l xavfsizligi";
}

function normalizeAgency(raw: string): ResponsibleAgency {
  const upper = raw.toUpperCase();
  if (upper.includes("YHXB") || upper.includes("YHXBB")) return "YHXB";
  if (upper.includes("FVV")) return "FVV";
  if (upper.includes("IIV")) return "IIV";
  if (upper.includes("ELEKTR")) return "Elektr tarmoqlari";
  return "Obodonlashtirish";
}

function normalizeRiskLevel(score: number, raw?: string): RiskLevelText {
  if (raw === "Past" || raw === "O'rta" || raw === "Yuqori") return raw;
  if (score >= 80) return "Yuqori";
  if (score >= 50) return "O'rta";
  return "Past";
}

function buildFallbackAnalysis(body: AnalyzeRequestBody): AIAnalysisResult {
  const combined = `${body.comment || ""} ${body.fileName || ""}`.toLowerCase();
  for (const scenario of FALLBACK_SCENARIOS) {
    if (scenario.keywords.some((kw) => combined.includes(kw))) {
      return {
        ...scenario.result,
        qisqa_tavsif: body.district
          ? `${body.district} tumani hududida: ${scenario.result.qisqa_tavsif}`
          : scenario.result.qisqa_tavsif,
      };
    }
  }

  const seed = (body.imageBase64?.length || 0) + (body.comment?.length || 0);
  const picked = FALLBACK_SCENARIOS[seed % FALLBACK_SCENARIOS.length].result;
  return {
    ...picked,
    qisqa_tavsif: body.district
      ? `${body.district} tumani hududida: ${picked.qisqa_tavsif}`
      : picked.qisqa_tavsif,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AnalyzeRequestBody;
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return NextResponse.json(buildFallbackAnalysis(body));
    }

    const base64Data = body.imageBase64?.includes(",")
      ? body.imageBase64.split(",")[1]
      : body.imageBase64;
    const mimeType = body.mimeType || "image/jpeg";

    const prompt = `Sen "Birga Safe" — Toshkent shahri AI Situatsion Markazining kompyuter ko'rish tahlilchisisan.
Yuborilgan rasm va foydalanuvchi izohini tahlil qilib, FAQAT quyidagi qat'iy JSON formatida o'zbek tilida (lotin yozuvida) javob qaytar:
{
  "muammo_turi": "qisqa muammo nomi (masalan: Ochiq quduq, Ishlamayotgan svetofor, Yoritilmagan ko'cha, Yo'ldagi chuqur, Maktab oldi xavfli hudud)",
  "xavf_darajasi": 0 dan 100 gacha butun son,
  "daraja_matni": "Past" | "O'rta" | "Yuqori",
  "tegishli_organ": "IIV" | "YHXB" | "FVV" | "Obodonlashtirish" | "Elektr tarmoqlari",
  "qisqa_tavsif": "2-3 gapdan iborat aniq va rasmiy tahliliy tavsif"
}
Tuman: ${body.district || "Toshkent shahri"}
Foydalanuvchi izohi: ${body.comment || "Izoh kiritilmagan"}`;

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (base64Data) {
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Data,
        },
      });
    }

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return NextResponse.json(buildFallbackAnalysis(body));
    }

    const data = await geminiResponse.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(buildFallbackAnalysis(body));
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const xavfDarajasi = Math.max(
      0,
      Math.min(100, Math.round(Number(parsed.xavf_darajasi) || 75))
    );
    const muammoTuri = String(parsed.muammo_turi || "Shahar xavfsizligi muammosi");

    const result: AIAnalysisResult = {
      muammo_turi: muammoTuri,
      kategoriya: inferCategory(muammoTuri),
      xavf_darajasi: xavfDarajasi,
      daraja_matni: normalizeRiskLevel(xavfDarajasi, parsed.daraja_matni),
      tegishli_organ: normalizeAgency(String(parsed.tegishli_organ || "Obodonlashtirish")),
      qisqa_tavsif: String(
        parsed.qisqa_tavsif ||
          "AI tahlil tizimi tomonidan xavfli holat aniqlandi va tegishli organga yo'naltirildi."
      ),
      source: "gemini",
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Analyze API error:", error);
    return NextResponse.json(buildFallbackAnalysis({}));
  }
}
