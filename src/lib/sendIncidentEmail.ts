import nodemailer from "nodemailer";

export interface IncidentEmailPayload {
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
  isAutopilot?: boolean;
  isSubscriptionWelcome?: boolean;
  onlyExplicitRecipients?: boolean;
  engine?: string;
  tashkentTime?: string;
}

export interface SendIncidentEmailResult {
  sent: boolean;
  mode: "gmail" | "unconfigured" | "no_recipients" | "error";
  recipients: string[];
  message: string;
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

export async function sendIncidentEmail(
  body: IncidentEmailPayload
): Promise<SendIncidentEmailResult> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const envRecipients = body.onlyExplicitRecipients
    ? []
    : (process.env.ALERT_EMAIL_TO || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

  let allRecipients = parseEmails([
    ...envRecipients,
    ...(Array.isArray(body.recipients) ? body.recipients : []),
  ]);

  if (!gmailUser || !gmailPass) {
    return {
      sent: false,
      mode: "unconfigured",
      recipients: allRecipients,
      message:
        "Gmail SMTP sozlanmagan (Vercel Environment Variables da GMAIL_USER va GMAIL_APP_PASSWORD ni kiriting).",
    };
  }

  // Fallback to GMAIL_USER only for server/admin dispatches (not guest-scoped sends)
  if (allRecipients.length === 0 && !body.onlyExplicitRecipients) {
    allRecipients = parseEmails([gmailUser]);
  }

  if (allRecipients.length === 0) {
    return {
      sent: false,
      mode: "no_recipients",
      recipients: [],
      message:
        "Qabul qiluvchi Gmail manzili ko'rsatilmagan.",
    };
  }

  try {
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

    const subject = body.isSubscriptionWelcome
      ? `✅ [Birga Safe AI 24/7] Obuna faollashtirildi — ${title}`
      : body.isTest
      ? "✅ [Birga Safe] Avtomatik Gmail xabarnoma tizimi faol"
      : body.isAutopilot
      ? `🤖 [Birga Safe AI 24/7] Risk ${riskScore}/100 — ${title}`
      : `🚨 [Birga Safe] Risk ${riskScore}/100 — ${title} (${district})`;

    const headerTag = body.isSubscriptionWelcome
      ? "BIRGA SAFE — 24/7 AI XAVFSIZLIK OBUNASI FAOLLASHTIRILDI"
      : body.isAutopilot
      ? "BIRGA SAFE — AI AVTOPILOT 24/7 AVTOMATIK XABARNOMA"
      : "BIRGA SAFE — AI SITUATSION MARKAZ (TOSHKENT)";

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0B0F19; color: #F3F4F6; padding: 24px; border-radius: 12px; max-width: 600px; margin: 0 auto;">
        <div style="border-bottom: 1px solid #1F2937; padding-bottom: 16px; margin-bottom: 18px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: ${
            body.isAutopilot ? "#10B981" : "#3B82F6"
          }; text-transform: uppercase;">
            ${headerTag}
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
              <td style="padding: 6px 0; color: #9CA3AF;">Xavf indeksi:</td>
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
            ${
              body.tashkentTime
                ? `<tr>
              <td style="padding: 6px 0; color: #9CA3AF;">Toshkent vaqti:</td>
              <td style="padding: 6px 0; color: #10B981; font-family: monospace;">${escapeHtml(
                body.tashkentTime
              )}</td>
            </tr>`
                : ""
            }
          </table>
        </div>

        <div style="background: #111827; border-left: 4px solid ${riskColor}; border-radius: 6px; padding: 14px; margin-bottom: 18px; font-size: 14px; line-height: 1.5; color: #E5E7EB;">
          ${escapeHtml(description)}
        </div>

        <div style="margin-bottom: 12px;">
          <a href="${mapsUrl}" style="display: inline-block; background: #3B82F6; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 13px; padding: 10px 16px; border-radius: 8px; margin-right: 8px;">
            📍 Google Maps da ko'rish
          </a>
          <a href="https://birga-safe.vercel.app" style="display: inline-block; background: #10B981; color: #0B0F19; text-decoration: none; font-weight: 700; font-size: 13px; padding: 10px 16px; border-radius: 8px;">
            🗺️ Birga Safe xaritasi
          </a>
        </div>

        <div style="margin-top: 20px; padding-top: 12px; border-top: 1px solid #1F2937; font-size: 11px; color: #6B7280;">
          Ushbu xabar Birga Safe AI Situatsion Markazi 24/7 tizimi tomonidan avtomatik yuborildi.
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Birga Safe AI 24/7" <${gmailUser}>`,
      to: allRecipients.join(", "),
      subject,
      html,
    });

    return {
      sent: true,
      mode: "gmail",
      recipients: allRecipients,
      message: `${allRecipients.length} ta Gmail manziliga xabarnoma yuborildi.`,
    };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("[sendIncidentEmail] Gmail send error:", error);
    return {
      sent: false,
      mode: "error",
      recipients: allRecipients,
      message: `Gmail yuborishda xatolik: ${errMsg}`,
    };
  }
}
