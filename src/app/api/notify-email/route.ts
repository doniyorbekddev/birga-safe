import { NextRequest, NextResponse } from "next/server";
import {
  IncidentEmailPayload,
  sendIncidentEmail,
} from "@/lib/sendIncidentEmail";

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
