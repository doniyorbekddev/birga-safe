import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

interface NotifyEmailBody {
  id?: string;
  title?: string;
  category?: string;
  riskScore?: number;
  riskLevel?: string;
  agency?: string;
  district?: string;
  mahalla?: string;
  address?: string;
  description?: string;
  lat?: number;
  lng?: number;
  status?: string;
  recipients?: string[];
  isTest?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseEmails(list: string[]): string[] {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const unique = new Set<string>();
  for (const item of list) {
    const trimmed = item.trim().toLowerCase();
    if (emailRegex.test(trimmed)) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as NotifyEmailBody;

    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
    const envRecipients = (process.env.ALERT_EMAIL_TO || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const allRecipients = parseEmails([
      ...envRecipients,
      ...(Array.isArray(body.recipients) ? body.recipients : []),
    ]);

    if (!gmailUser || !gmailPass) {
      return NextResponse.json({
        sent: false,
        mode: "unconfigured",
        message:
          "Gmail SMTP sozlanmagan (.env.local faylida GMAIL_USER va GMAIL_APP_PASSWORD ni kiriting).",
        recipients: allRecipients,
      });
    }

    if (allRecipients.length === 0) {
      return NextResponse.json({
        sent: false,
        mode: "no_recipients",
        message:
          "Qabul qiluvchi Gmail manzili ko'rsatilmagan (ALERT_EMAIL_TO yoki Dashboard obunachilari bo'sh).",
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const riskScore = Number(body.riskScore ?? 85);
    const riskColor =
      riskScore >= 80 ? "#EF4444" : riskScore >= 50 ? "#F59E0B" : "#10B981";
    const title = body.title || "Yangi xavfsizlik signali";
    const district = body.district || "Toshkent";
    const mahalla = body.mahalla || "";
    const agency = body.agency || "Mas'ul organ";
    const description =
      body.description || "AI Situatsion Markaz orqali yangi signal qayd etildi.";
    const mapsUrl =
      body.lat && body.lng
        ? `https://maps.google.com/?q=${body.lat},${body.lng}`
        : "https://maps.google.com/?q=41.3111,69.2797";

    const subject = body.isTest
      ? "✅ [Birga Safe] Avtomatik Gmail xabarnoma tizimi faol"
      : `🚨 [Birga Safe] Risk ${riskScore}/100 — ${title} (${district})`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0B0F19; color: #F3F4F6; padding: 24px; border-radius: 12px; max-width: 600px; margin: 0 auto;">
        <div style="border-bottom: 1px solid #1F2937; padding-bottom: 16px; margin-bottom: 18px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: #3B82F6; text-transform: uppercase;">
            BIRGA SAFE — AI SITUATSION MARKAZ (TOSHKENT)
          </div>
          <h1 style="margin: 6px 0 0; font-size: 20px; color: #FFFFFF;">
            ${escapeHtml(title)}
          </h1>
        </div>

        <div style="background: #111827; border: 1px solid #1F2937; border-radius: 10px; padding: 16px; margin-bottom: 16px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Signal ID:</td>
              <td style="padding: 6px 0; color: #FFFFFF; font-family: monospace; font-weight: 700;">${escapeHtml(
                body.id || "BS-2026-NEW"
              )}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Xavf darajasi (Risk Score):</td>
              <td style="padding: 6px 0; font-weight: 700; color: ${riskColor};">
                ${riskScore} / 100 (${escapeHtml(body.riskLevel || "Yuqori")})
              </td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Tuman / Mahalla:</td>
              <td style="padding: 6px 0; color: #FFFFFF;">${escapeHtml(
                district
              )}${mahalla ? `, ${escapeHtml(mahalla)}` : ""}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Mas'ul organ:</td>
              <td style="padding: 6px 0; color: #3B82F6; font-weight: 700;">${escapeHtml(
                agency
              )}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Status:</td>
              <td style="padding: 6px 0; color: #F59E0B; font-weight: 600;">${escapeHtml(
                body.status || "Yangi"
              )}</td>
            </tr>
          </table>
        </div>

        <div style="background: #111827; border-left: 4px solid ${riskColor}; border-radius: 6px; padding: 14px; margin-bottom: 18px; font-size: 14px; line-height: 1.5; color: #E5E7EB;">
          ${escapeHtml(description)}
        </div>

        <a href="${mapsUrl}" style="display: inline-block; background: #3B82F6; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 13px; padding: 10px 18px; border-radius: 8px;">
          📍 Xaritada joylashuvni ko'rish (Google Maps)
        </a>

        <div style="margin-top: 20px; padding-top: 12px; border-top: 1px solid #1F2937; font-size: 11px; color: #6B7280;">
          Ushbu xabar Birga Safe AI Situatsion Markazi tomonidan avtomatik yuborildi.
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Birga Safe AI Markaz" <${gmailUser}>`,
      to: allRecipients.join(", "),
      subject,
      html,
    });

    return NextResponse.json({
      sent: true,
      mode: "gmail",
      recipients: allRecipients,
      message: `${allRecipients.length} ta Gmail manziliga xabarnoma yuborildi.`,
    });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[/api/notify-email] Gmail send error:", error);
    return NextResponse.json(
      {
        sent: false,
        mode: "error",
        message: `Gmail yuborishda xatolik: ${errMsg}`,
      },
      { status: 500 }
    );
  }
}
