import { NextRequest, NextResponse } from "next/server";
import {
  IncidentEmailPayload,
  sendIncidentEmail,
} from "@/lib/sendIncidentEmail";

export const dynamic = "force-dynamic";

export async function GET() {
  const gmailUser = process.env.GMAIL_USER?.trim() || "";
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim() || "";
  const alertRecipients = (process.env.ALERT_EMAIL_TO || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return NextResponse.json({
    smtpConfigured: Boolean(gmailUser && gmailPass),
    hasAlertEmailTo: alertRecipients.length > 0,
    serverRecipientCount: alertRecipients.length > 0 ? alertRecipients.length : gmailUser ? 1 : 0,
    usingSenderAsFallback: Boolean(gmailUser && alertRecipients.length === 0),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as IncidentEmailPayload;
    const result = await sendIncidentEmail(body);
    return NextResponse.json(result, {
      status: result.mode === "error" ? 500 : 200,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/notify-email] Request error:", error);
    return NextResponse.json(
      {
        sent: false,
        mode: "error",
        recipients: [],
        message: `Gmail so'rovida xatolik: ${errMsg}`,
      },
      { status: 500 }
    );
  }
}
