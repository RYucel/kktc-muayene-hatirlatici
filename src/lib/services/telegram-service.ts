import { defaultOutbound } from "@/lib/channels/senders";
import type { Outbound } from "@/lib/channels/types";
import { getAppUrl, getTelegramBotUsername } from "@/lib/config";
import { getDb } from "@/lib/db/client";
import { telegramConnectTokens } from "@/lib/db/schema";
import { formatWindow } from "@/lib/domain/dates";
import { normalizePrefixParam } from "@/lib/domain/plate";
import { manageUrl } from "@/lib/security/links";
import { createOpaqueToken, hashOpaqueToken } from "@/lib/security/tokens";
import {
  connectTelegram,
  getTelegramOverview,
  ServiceError,
  unsubscribeTelegramChat,
  type ServiceOptions,
} from "./subscription-service";

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    text?: string;
    chat?: { id?: number | string; type?: string };
    from?: { id?: number; username?: string; first_name?: string };
  };
}

export async function createTelegramConnectLink(
  input: { prefix: string },
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<{ ok: true; url: string; expiresAt: Date } | { ok: false; error: string }> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const prefix = normalizePrefixParam(input.prefix);
  if (!prefix) return { ok: false, error: "Geçersiz plaka öneki." };

  const username = getTelegramBotUsername();
  if (!username) {
    return {
      ok: false,
      error:
        "Telegram bağlantısı henüz yapılandırılmadı. Şimdilik e-posta ile abone olabilirsiniz.",
    };
  }

  const token = createOpaqueToken(24);
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
  await db.insert(telegramConnectTokens).values({
    tokenHash: hashOpaqueToken(token),
    prefix,
    vehicleClass: "private",
    expiresAt,
  });

  return {
    ok: true,
    url: `https://t.me/${username}?start=${encodeURIComponent(token)}`,
    expiresAt,
  };
}

async function reply(
  outbound: Outbound,
  chatId: string,
  text: string,
): Promise<void> {
  try {
    await outbound.sendTelegram(chatId, text);
  } catch (error) {
    console.error("Telegram yanıtı gönderilemedi:", error);
  }
}

function helpText(): string {
  return [
    "Merhaba! Ben Muayene Hatırlatıcı botuyum.",
    "",
    "Özel aracınızın muayene zamanı yaklaşınca e-posta veya Telegram ile ücretsiz hatırlatma gönderiyorum.",
    "",
    "Abone olmak için siteden plakanızı girip Telegram seçeneğini kullanın:",
    getAppUrl(),
    "",
    "Komutlar:",
    "/aboneliklerim — aktif aboneliklerinizi gösterir",
    "/dur — Telegram hatırlatmalarınızı durdurur",
  ].join("\n");
}

/**
 * Telegram webhook update'ini işler. Ağ çağrıları dışında yan etkisi yoktur;
 * testlerde sahte outbound ve PGlite veritabanı enjekte edilebilir.
 */
export async function handleTelegramUpdate(
  update: TelegramUpdate,
  options: ServiceOptions = {},
): Promise<{ handled: boolean }> {
  const db = options.db ?? getDb();
  const outbound = options.outbound ?? defaultOutbound;
  const now = options.now ?? new Date();

  const message = update.message;
  const chatIdRaw = message?.chat?.id;
  const text = message?.text?.trim();
  if (!message || chatIdRaw === undefined || !text) return { handled: false };

  const chatId = String(chatIdRaw);
  if (message.chat?.type && message.chat.type !== "private") {
    await reply(
      outbound,
      chatId,
      "Bu bot yalnızca bireysel sohbetlerde çalışır. Lütfen botla özelden yazışın.",
    );
    return { handled: true };
  }

  const [rawCommand, ...args] = text.split(/\s+/);
  const command = rawCommand.toLowerCase().split("@")[0];

  if (command === "/start") {
    const payload = args[0];
    if (!payload) {
      await reply(outbound, chatId, helpText());
      return { handled: true };
    }

    try {
      await connectTelegram({
        token: payload,
        chatId,
        db,
        outbound,
        now,
      });
    } catch (error) {
      if (error instanceof ServiceError) {
        await reply(outbound, chatId, error.message);
      } else {
        console.error("Telegram bağlantısı kurulamadı:", error);
        await reply(
          outbound,
          chatId,
          "Bağlantı sırasında bir sorun oluştu. Lütfen siteden yeni bir bağlantı alıp tekrar deneyin.",
        );
      }
    }
    return { handled: true };
  }

  if (command === "/aboneliklerim") {
    const overview = await getTelegramOverview(chatId, { db, now });
    if (!overview) {
      await reply(
        outbound,
        chatId,
        "Henüz bir Telegram aboneliğiniz yok. Siteden plakanızı girip Telegram ile abone olabilirsiniz.",
      );
      return { handled: true };
    }

    const active = overview.subscriptions.filter(
      (subscription) => subscription.status === "active",
    );
    if (active.length === 0) {
      await reply(
        outbound,
        chatId,
        "Aktif Telegram aboneliğiniz görünmüyor. Siteden yeni abonelik oluşturabilirsiniz.",
      );
      return { handled: true };
    }

    const lines = ["Aktif abonelikleriniz:"];
    for (const subscription of active) {
      const primary = subscription.lookup.primary;
      if (!primary) {
        lines.push(
          `• ${subscription.prefix}: Şu an yayımlanmış özel araç listesinde yok; yeni duyuru izleniyor.`,
        );
      } else {
        lines.push(
          `• ${subscription.prefix}: ${formatWindow(primary.startDate, primary.endDate)} (${primary.phase === "upcoming" ? "yaklaşıyor" : primary.phase === "open" ? "şu anda açık" : "geçmiş"}).`,
        );
      }
    }
    lines.push("", `Aboneliklerini web'den yönet: ${manageUrl(overview.contact.id)}`);
    await reply(outbound, chatId, lines.join("\n"));
    return { handled: true };
  }

  if (command === "/dur" || command === "/iptal") {
    const result = await unsubscribeTelegramChat(chatId, { db, now });
    await reply(
      outbound,
      chatId,
      result.ok
        ? "Telegram hatırlatmalarınız durduruldu. Tekrar abone olmak isterseniz siteden yeni bir bağlantı alabilirsiniz."
        : "Zaten aktif bir Telegram aboneliğiniz yok.",
    );
    return { handled: true };
  }

  await reply(outbound, chatId, helpText());
  return { handled: true };
}
