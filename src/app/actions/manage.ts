"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { normalizePrefixParam } from "@/lib/domain/plate";
import {
  removeSubscriptionByPrefix,
  unsubscribeAllByToken,
} from "@/lib/services/subscription-service";

export async function removeSubscriptionAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const prefix = String(formData.get("prefix") ?? "");
  const result = await removeSubscriptionByPrefix(token, prefix);
  revalidatePath(`/yonet/${token}`);
  const normalized = normalizePrefixParam(prefix) ?? "";
  if (!result.ok) {
    redirect(`/yonet/${encodeURIComponent(token)}?hata=1`);
  }
  redirect(`/yonet/${encodeURIComponent(token)}?kaldirildi=${normalized}`);
}

export async function unsubscribeAllFromManageAction(
  formData: FormData,
): Promise<void> {
  const token = String(formData.get("token") ?? "");
  await unsubscribeAllByToken(token, "manage");
  revalidatePath(`/yonet/${token}`);
  redirect(`/yonet/${encodeURIComponent(token)}?dururuldu=1`);
}

export async function confirmUnsubscribeAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  await unsubscribeAllByToken(token, "unsubscribe");
  redirect(
    `/abonelikten-cik/${encodeURIComponent(token)}?tamam=1`,
  );
}
