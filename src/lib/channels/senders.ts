import { getEmailFrom, isTelegramConfigured } from "@/lib/config";
import type { EmailMessage, Outbound, SendResult } from "./types";

function parseFromAddress(value: string): { name: string; email: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
  if (match) {
    return {
      name: match[1].replace(/^"|"$/g, "").trim() || "Muayene Hatırlatıcı",
      email: match[2].trim(),
    };
  }
  return { name: "Muayene Hatırlatıcı", email: value.trim() };
}

async function sendWithBrevo(message: EmailMessage): Promise<SendResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) throw new Error("BREVO_API_KEY tanımlı değil.");

  const headers: Record<string, string> = {};
  if (message.unsubscribeUrl) {
    const parts = [`<${message.unsubscribeUrl}>`];
    if (message.unsubscribeOneClickUrl) {
      parts.push(
        `<${message.unsubscribeOneClickUrl}>, List-Unsubscribe=One-Click`,
      );
    }
    headers["List-Unsubscribe"] = parts.join(", ");
    if (message.unsubscribeOneClickUrl) {
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: parseFromAddress(getEmailFrom()),
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
      headers,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Brevo gönderimi başarısız (${response.status}): ${detail.slice(0, 300)}`);
  }

  const data = (await response.json().catch(() => ({}))) as {
    messageId?: string;
  };
  return { providerMessageId: data.messageId ?? null };
}

async function sendWithResend(message: EmailMessage): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("RESEND_API_KEY tanımlı değil.");

  const headers: Record<string, string> = {};
  if (message.unsubscribeUrl) {
    const parts = [`<${message.unsubscribeUrl}>`];
    if (message.unsubscribeOneClickUrl) {
      parts.push(
        `<${message.unsubscribeOneClickUrl}>, List-Unsubscribe=One-Click`,
      );
    }
    headers["List-Unsubscribe"] = parts.join(", ");
    if (message.unsubscribeOneClickUrl) {
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: getEmailFrom(),
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend gönderimi başarısız (${response.status}): ${detail.slice(0, 300)}`);
  }

  const data = (await response.json().catch(() => ({}))) as { id?: string };
  return { providerMessageId: data.id ?? null };
}

async function sendWithConsole(message: EmailMessage): Promise<SendResult> {
  console.info(
    [
      "",
      "────────── GELİŞTİRME E-POSTASI ──────────",
      `Kime: ${message.to}`,
      `Konu: ${message.subject}`,
      "Metin:",
      message.text,
      "─────────────────────────────────────────",
      "",
    ].join("\n"),
  );
  return { providerMessageId: `console-${Date.now()}` };
}

export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const provider = (process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "console");
  if (provider === "brevo") return sendWithBrevo(message);
  if (provider === "resend") return sendWithResend(message);
  return sendWithConsole(message);
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
): Promise<SendResult> {
  if (!isTelegramConfigured()) {
    throw new Error("TELEGRAM_BOT_TOKEN tanımlı değil.");
  }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: { message_id?: number };
    description?: string;
  };

  if (!response.ok || !data.ok) {
    throw new Error(
      `Telegram gönderimi başarısız (${response.status}): ${data.description ?? "bilinmeyen hata"}`,
    );
  }

  return {
    providerMessageId: data.result?.message_id
      ? String(data.result.message_id)
      : null,
  };
}

export const defaultOutbound: Outbound = {
  sendEmail,
  sendTelegram: sendTelegramMessage,
};
