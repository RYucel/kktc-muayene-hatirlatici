"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createAdminSession,
  destroyAdminSession,
  requireAdmin,
  verifyAdminCredentials,
} from "@/lib/auth/admin";
import { parseNoticeWindowsText } from "@/lib/domain/notice-text";
import {
  archiveNotice,
  createNewRevisionDraft,
  createNoticeDraft,
  publishNotice,
  updateNoticeDraft,
} from "@/lib/services/notice-service";
import { retryDelivery, runReminders } from "@/lib/services/reminder-service";

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prev: LoginState | null,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!verifyAdminCredentials(email, password)) {
    return { error: "E-posta veya şifre hatalı." };
  }
  await createAdminSession(email.trim().toLowerCase());
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await destroyAdminSession();
  redirect("/admin/login");
}

export interface NoticeFormState {
  errors?: string[];
}

export async function saveNoticeAction(
  _prev: NoticeFormState | null,
  formData: FormData,
): Promise<NoticeFormState> {
  await requireAdmin();

  const noticeIdRaw = String(formData.get("noticeId") ?? "").trim();
  const noticeId = noticeIdRaw ? Number(noticeIdRaw) : null;
  if (noticeIdRaw && (!Number.isInteger(noticeId) || (noticeId ?? 0) <= 0)) {
    return { errors: ["Geçersiz duyuru kimliği."] };
  }

  const windowsText = String(formData.get("windowsText") ?? "");
  const parsed = parseNoticeWindowsText(windowsText);
  if (parsed.errors.length > 0) {
    return { errors: parsed.errors.slice(0, 30) };
  }

  const input = {
    periodKey: String(formData.get("periodKey") ?? ""),
    title: String(formData.get("title") ?? ""),
    publishedOn: String(formData.get("publishedOn") ?? "").trim() || null,
    sourceName: String(formData.get("sourceName") ?? ""),
    sourceUrl: String(formData.get("sourceUrl") ?? ""),
    sourcePdfUrl: String(formData.get("sourcePdfUrl") ?? ""),
    notes: String(formData.get("notes") ?? "").trim() || null,
    windows: parsed.windows,
  };

  if (noticeId) {
    const result = await updateNoticeDraft(noticeId, input);
    if (!result.ok) return { errors: result.errors.slice(0, 30) };
    revalidatePath("/admin/duyurular");
    revalidatePath(`/admin/duyurular/${noticeId}`);
    redirect(`/admin/duyurular/${noticeId}?kaydedildi=1`);
  }

  const result = await createNoticeDraft(input);
  if (!result.ok) return { errors: result.errors.slice(0, 30) };
  revalidatePath("/admin/duyurular");
  redirect(`/admin/duyurular/${result.noticeId}?kaydedildi=1`);
}

export async function publishNoticeAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("noticeId"));
  const result = await publishNotice(id);
  revalidatePath("/admin");
  revalidatePath("/admin/duyurular");
  revalidatePath(`/admin/duyurular/${id}`);
  if (!result.ok) {
    redirect(
      `/admin/duyurular/${id}?hata=${encodeURIComponent(result.errors[0] ?? "Duyuru yayımlanamadı.")}`,
    );
  }
  redirect(`/admin/duyurular/${id}?yayinlandi=1`);
}

export async function createRevisionAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("noticeId"));
  const result = await createNewRevisionDraft(id);
  revalidatePath("/admin/duyurular");
  if (!result.ok) {
    redirect(
      `/admin/duyurular/${id}?hata=${encodeURIComponent(result.errors[0] ?? "Yeni sürüm oluşturulamadı.")}`,
    );
  }
  redirect(`/admin/duyurular/${result.noticeId}?surum=1`);
}

export async function archiveNoticeAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("noticeId"));
  await archiveNotice(id);
  revalidatePath("/admin");
  revalidatePath("/admin/duyurular");
  revalidatePath(`/admin/duyurular/${id}`);
  redirect("/admin/duyurular?arsivlendi=1");
}

export async function retryDeliveryAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("deliveryId"));
  const result = await retryDelivery(id);
  revalidatePath("/admin/mesajlar");
  revalidatePath("/admin");
  if (!result.ok) {
    redirect(
      `/admin/mesajlar?hata=${encodeURIComponent(result.error)}`,
    );
  }
  redirect("/admin/mesajlar?yeniden=1");
}

export async function runRemindersAction(): Promise<void> {
  await requireAdmin();
  const summary = await runReminders();
  revalidatePath("/admin");
  revalidatePath("/admin/mesajlar");
  redirect(
    `/admin?islem=1&bugun=${summary.today}&aday=${summary.candidates}&gonderilen=${summary.sent}&atlanan=${summary.skipped}&basarisiz=${summary.failed}`,
  );
}
