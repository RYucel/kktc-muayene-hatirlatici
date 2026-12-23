"use server";

import { ServiceError, subscribeEmail } from "@/lib/services/subscription-service";
import { createTelegramConnectLink } from "@/lib/services/telegram-service";

export interface SubscribeActionState {
  ok: boolean;
  message: string;
}

export async function subscribeEmailAction(
  _prev: SubscribeActionState | null,
  formData: FormData,
): Promise<SubscribeActionState> {
  const prefix = String(formData.get("prefix") ?? "");
  const email = String(formData.get("email") ?? "");

  try {
    const result = await subscribeEmail({ prefix, email });
    return { ok: true, message: result.message };
  } catch (error) {
    if (error instanceof ServiceError) {
      return { ok: false, message: error.message };
    }
    console.error("subscribeEmailAction hatası:", error);
    return {
      ok: false,
      message: "Beklenmeyen bir sorun oluştu. Lütfen biraz sonra tekrar deneyin.",
    };
  }
}

export interface TelegramActionState {
  url?: string;
  error?: string;
}

export async function startTelegramAction(
  _prev: TelegramActionState | null,
  formData: FormData,
): Promise<TelegramActionState> {
  const prefix = String(formData.get("prefix") ?? "");
  try {
    const result = await createTelegramConnectLink({ prefix });
    if (!result.ok) return { error: result.error };
    return { url: result.url };
  } catch (error) {
    console.error("startTelegramAction hatası:", error);
    return {
      error: "Telegram bağlantısı şu an oluşturulamadı. Lütfen tekrar deneyin.",
    };
  }
}
