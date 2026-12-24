import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendIncidentEmail } from "@/lib/sendIncidentEmail";
import { TASHKENT_DISTRICTS } from "@/data/districts";

export const dynamic = "force-dynamic";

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

async function saveSubscriberToSupabase(email: string): Promise<boolean> {
  const url = getValidSupabaseUrl();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return false;

  try {
    const sb = createClient(url, key);
    const { error } = await sb
      .from("email_subscribers")
      .upsert(
        { email, active: true, subscribed_at: new Date().toISOString() },
        { onConflict: "email" }
      );
    return !error;
  } catch {
    return false;
  }
}

async function removeSubscriberFromSupabase(email: string): Promise<boolean> {
  const url = getValidSupabaseUrl();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return false;

  try {
    const sb = createClient(url, key);
    const { error } = await sb
      .from("email_subscribers")
      .update({ active: false })
      .eq("email", email);
    return !error;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; district?: string };
    const cleanEmail = (body.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        {
          ok: false,
          message: "Iltimos, to'g'ri Gmail manzilini kiriting.",
        },
        { status: 400 }
      );
    }

    const district =
      TASHKENT_DISTRICTS.find((d) => d.name === body.district) ||
      TASHKENT_DISTRICTS[0];

    const savedInCloud = await saveSubscriberToSupabase(cleanEmail);

    const now = new Date();
    const tashkent = new Date(now.getTime() + 5 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const tashkentTime = `${pad(tashkent.getUTCHours())}:${pad(
      tashkent.getUTCMinutes()
    )} (Toshkent)`;

    const emailResult = await sendIncidentEmail({
      id: "BS-OBUNA-247",
      title: `Siz Birga Safe AI 24/7 xabarnomalariga obuna bo'ldingiz!`,
      category: "Yo'l xavfsizligi",
      riskScore: 85,
      riskLevel: "Yuqori",
      agency: "YHXB",
      district: district.name,
      mahalla: district.mahallas[0] || district.name,
      description:
        "Tabriklaymiz! Endi Toshkent shahri bo'yicha AI Avtopilot 24/7 tomonidan aniqlangan xavfsizlik risklari va tezkor ogohlantirishlar avtomatik ravishda ushbu Gmail manzilingizga yuborib boriladi.",
      lat: district.lat,
      lng: district.lng,
      status: "Yangi",
      recipients: [cleanEmail],
      onlyExplicitRecipients: true,
      isSubscriptionWelcome: true,
      tashkentTime,
    });

    return NextResponse.json({
      ok: true,
      email: cleanEmail,
      savedInCloud,
      welcomeEmail: emailResult,
      message: emailResult.sent
        ? `${cleanEmail} obuna qilindi va tasdiqlovchi xabar yuborildi!`
        : `${cleanEmail} obuna ro'yxatiga qo'shildi.`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, message: `Obuna xatoligi: ${msg}` },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const cleanEmail = (body.email || "").trim().toLowerCase();
    if (cleanEmail) {
      await removeSubscriberFromSupabase(cleanEmail);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
