export function getAppUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getEmailFrom(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    "Muayene Hatırlatıcı <merhaba@localhost>"
  );
}

export function getTelegramBotUsername(): string | null {
  const value = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  return value || null;
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
}

export function getTelegramWebhookSecret(): string | null {
  return process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || null;
}

export function getCronSecret(): string | null {
  return process.env.CRON_SECRET?.trim() || null;
}

export function getAdminEmail(): string | null {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
}

export function getAdminPassword(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

export function getContactEmail(): string | null {
  return process.env.CONTACT_EMAIL?.trim() || null;
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}
