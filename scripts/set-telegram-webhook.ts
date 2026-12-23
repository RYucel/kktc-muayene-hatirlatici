import "./env";
import { getAppUrl } from "../src/lib/config";

/**
 * Telegram botunun webhook adresini ayarlar.
 * Gerekli ortam değişkenleri: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, APP_URL
 */
async function main(): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN tanımlı değil.");
  if (!secret) throw new Error("TELEGRAM_WEBHOOK_SECRET tanımlı değil.");

  const url = `${getAppUrl()}/api/telegram/webhook`;
  if (!/^https:\/\//.test(url)) {
    throw new Error(
      `Telegram webhook adresi HTTPS olmalı. APP_URL şu an: ${getAppUrl()}`,
    );
  }

  const response = await fetch(
    `https://api.telegram.org/bot${token}/setWebhook`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url,
        secret_token: secret,
        allowed_updates: ["message"],
      }),
    },
  );
  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
  };
  if (!response.ok || !data.ok) {
    throw new Error(
      `setWebhook başarısız (${response.status}): ${data.description ?? "bilinmeyen hata"}`,
    );
  }
  console.log(`Telegram webhook ayarlandı: ${url}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
