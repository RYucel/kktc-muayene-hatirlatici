import crypto from "node:crypto";
import { getTelegramWebhookSecret } from "@/lib/config";
import {
  handleTelegramUpdate,
  type TelegramUpdate,
} from "@/lib/services/telegram-service";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  const secret = getTelegramWebhookSecret();
  if (secret) {
    const provided =
      request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (!provided || !safeEqual(provided, secret)) {
      return Response.json({ ok: false, error: "Yetkisiz." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return Response.json(
      { ok: false, error: "TELEGRAM_WEBHOOK_SECRET tanımlı değil." },
      { status: 503 },
    );
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return Response.json({ ok: true });
  }

  try {
    await handleTelegramUpdate(update);
  } catch (error) {
    // Telegram'ın aynı güncellemeyi tekrar tekrar göndermemesi için 200 döneriz.
    console.error("Telegram güncellemesi işlenemedi:", error);
  }
  return Response.json({ ok: true });
}
