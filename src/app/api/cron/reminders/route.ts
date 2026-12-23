import crypto from "node:crypto";
import { getCronSecret } from "@/lib/config";
import { runReminders } from "@/lib/services/reminder-service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function isAuthorized(request: Request): boolean {
  const secret = getCronSecret();
  if (!secret) {
    // Geliştirmede kolay test için; üretimde CRON_SECRET zorunludur.
    return process.env.NODE_ENV !== "production";
  }
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return token.length > 0 && safeEqual(token, secret);
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ ok: false, error: "Yetkisiz." }, { status: 401 });
  }

  try {
    const summary = await runReminders();
    return Response.json({
      ok: true,
      today: summary.today,
      subscriptionsChecked: summary.subscriptionsChecked,
      candidates: summary.candidates,
      sent: summary.sent,
      failed: summary.failed,
      skipped: summary.skipped,
    });
  } catch (error) {
    console.error("Hatırlatma işi başarısız:", error);
    return Response.json(
      { ok: false, error: "Hatırlatma işi çalıştırılamadı." },
      { status: 500 },
    );
  }
}
