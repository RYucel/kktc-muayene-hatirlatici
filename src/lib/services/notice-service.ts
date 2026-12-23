import crypto from "node:crypto";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import {
  notices,
  schedulePrefixes,
  scheduleWindows,
  type Notice,
  type NoticeStatus,
} from "@/lib/db/schema";
import { isValidIsoDate } from "@/lib/domain/dates";
import { normalizePlateInput } from "@/lib/domain/plate";

export interface NoticeWindowInput {
  startDate: string;
  endDate: string;
  prefixes: string[];
}

export interface NoticeInput {
  periodKey: string;
  title: string;
  publishedOn: string | null;
  sourceName: string;
  sourceUrl: string;
  sourcePdfUrl: string;
  notes: string | null;
  windows: NoticeWindowInput[];
}

export interface NormalizedNoticeInput {
  periodKey: string;
  title: string;
  publishedOn: string | null;
  sourceName: string;
  sourceUrl: string;
  sourcePdfUrl: string;
  notes: string | null;
  checksum: string;
  windows: NoticeWindowInput[];
}

export type ValidationResult =
  | { ok: true; value: NormalizedNoticeInput }
  | { ok: false; errors: string[] };

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizePrefixToken(raw: string): string | null {
  const token = normalizePlateInput(raw);
  if (!/^[A-Z]{1,2}$/.test(token)) return null;
  return token;
}

function computeChecksum(input: {
  periodKey: string;
  title: string;
  publishedOn: string | null;
  windows: NoticeWindowInput[];
}): string {
  const canonical = JSON.stringify({
    periodKey: input.periodKey,
    title: input.title,
    publishedOn: input.publishedOn,
    windows: [...input.windows]
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((window) => ({
        startDate: window.startDate,
        endDate: window.endDate,
        prefixes: [...window.prefixes].sort(),
      })),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Duyuru formunu doğrular. Hataların tamamı tek seferde döndürülür.
 * Önekler büyük harfe çevrilir; aynı pencere içindeki tekrarlar ayıklanır.
 */
export function validateNoticeInput(input: NoticeInput): ValidationResult {
  const errors: string[] = [];

  const periodKey = input.periodKey.trim();
  if (!/^\d{4}-\d{4}$/.test(periodKey)) {
    errors.push("Duyuru dönemi 2027-2028 biçiminde olmalı (YYYY-YYYY).");
  }

  const title = input.title.trim();
  if (title.length < 5) errors.push("Duyuru başlığı en az 5 karakter olmalı.");
  if (title.length > 200) errors.push("Duyuru başlığı 200 karakteri geçemez.");

  const publishedOn = input.publishedOn?.trim() || null;
  if (publishedOn && !isValidIsoDate(publishedOn)) {
    errors.push("Yayım tarihi geçerli bir tarih olmalı.");
  }

  const sourceName = input.sourceName.trim();
  if (sourceName.length < 2) errors.push("Kaynak kurum adı zorunlu.");

  const sourceUrl = input.sourceUrl.trim();
  if (!isHttpUrl(sourceUrl)) errors.push("Kaynak sayfa bağlantısı geçerli bir http(s) adresi olmalı.");

  const sourcePdfUrl = input.sourcePdfUrl.trim();
  if (!isHttpUrl(sourcePdfUrl)) {
    errors.push("Resmî duyuru bağlantısı geçerli bir http(s) adresi olmalı.");
  }

  const notes = input.notes?.trim() || null;
  if (notes && notes.length > 2000) errors.push("Notlar 2000 karakteri geçemez.");

  const rawWindows = Array.isArray(input.windows) ? input.windows : [];
  if (rawWindows.length === 0) {
    errors.push("En az bir muayene penceresi eklenmeli.");
  }
  if (rawWindows.length > 60) {
    errors.push("Tek duyuruda 60'tan fazla pencere olamaz.");
  }

  const prefixOwner = new Map<string, number>();
  const windows: NoticeWindowInput[] = [];

  rawWindows.forEach((window, index) => {
    const label = `Pencere ${index + 1}`;
    const startDate = window.startDate?.trim() ?? "";
    const endDate = window.endDate?.trim() ?? "";

    if (!isValidIsoDate(startDate)) errors.push(`${label}: başlangıç tarihi geçersiz.`);
    if (!isValidIsoDate(endDate)) errors.push(`${label}: bitiş tarihi geçersiz.`);
    if (isValidIsoDate(startDate) && isValidIsoDate(endDate) && startDate > endDate) {
      errors.push(`${label}: başlangıç tarihi bitiş tarihinden sonra olamaz.`);
    }

    const seenInWindow = new Set<string>();
    const prefixes: string[] = [];
    const rawPrefixes = Array.isArray(window.prefixes) ? window.prefixes : [];

    for (const raw of rawPrefixes) {
      const token = raw?.trim();
      if (!token) continue;
      const normalized = normalizePrefixToken(token);
      if (!normalized) {
        errors.push(`${label}: "${token}" geçerli bir plaka öneki değil (1–2 harf olmalı).`);
        continue;
      }
      if (seenInWindow.has(normalized)) continue;

      const owner = prefixOwner.get(normalized);
      if (owner !== undefined && owner !== index) {
        errors.push(
          `${label}: ${normalized} öneki ${owner + 1}. pencerede zaten var. Bir önek aynı duyuruda yalnızca bir pencereye bağlanabilir.`,
        );
        continue;
      }

      seenInWindow.add(normalized);
      prefixOwner.set(normalized, index);
      prefixes.push(normalized);
    }

    if (prefixes.length === 0) {
      errors.push(`${label}: en az bir plaka öneki girilmeli.`);
    }

    windows.push({ startDate, endDate, prefixes });
  });

  if (rawWindows.length > 600) {
    errors.push("Tek duyuruda 600'den fazla önek olamaz.");
  } else {
    const totalPrefixes = windows.reduce((sum, window) => sum + window.prefixes.length, 0);
    if (totalPrefixes > 600) {
      errors.push("Tek duyuruda toplam 600'den fazla önek olamaz.");
    }
  }

  const sorted = [...windows].sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (let i = 1; i < sorted.length; i += 1) {
    const previous = sorted[i - 1];
    const current = sorted[i];
    if (previous.endDate && current.startDate && current.startDate <= previous.endDate) {
      errors.push(
        `Tarih aralıkları çakışıyor: ${previous.startDate}–${previous.endDate} ile ${current.startDate}–${current.endDate}.`,
      );
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const sortedWindows = [...windows].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );

  return {
    ok: true,
    value: {
      periodKey,
      title,
      publishedOn,
      sourceName,
      sourceUrl,
      sourcePdfUrl,
      notes,
      checksum: computeChecksum({ periodKey, title, publishedOn, windows: sortedWindows }),
      windows: sortedWindows,
    },
  };
}

export interface NoticeWindowWithPrefixes {
  id: number;
  startDate: string;
  endDate: string;
  sortOrder: number;
  prefixes: string[];
}

export interface NoticeWithSchedule {
  notice: Notice;
  windows: NoticeWindowWithPrefixes[];
}

export async function getNoticeWithSchedule(
  noticeId: number,
  db: Db = getDb(),
): Promise<NoticeWithSchedule | null> {
  const [notice] = await db
    .select()
    .from(notices)
    .where(eq(notices.id, noticeId))
    .limit(1);
  if (!notice) return null;

  const windowRows = await db
    .select()
    .from(scheduleWindows)
    .where(eq(scheduleWindows.noticeId, noticeId))
    .orderBy(asc(scheduleWindows.startDate), asc(scheduleWindows.id));

  const prefixRows = await db
    .select()
    .from(schedulePrefixes)
    .where(eq(schedulePrefixes.noticeId, noticeId));

  const prefixesByWindow = new Map<number, string[]>();
  for (const row of prefixRows) {
    const list = prefixesByWindow.get(row.windowId) ?? [];
    list.push(row.prefix);
    prefixesByWindow.set(row.windowId, list);
  }

  return {
    notice,
    windows: windowRows.map((window) => ({
      id: window.id,
      startDate: window.startDate,
      endDate: window.endDate,
      sortOrder: window.sortOrder,
      prefixes: prefixesByWindow.get(window.id) ?? [],
    })),
  };
}

export interface NoticeListItem extends Notice {
  windowCount: number;
  prefixCount: number;
}

export async function listNotices(db: Db = getDb()): Promise<NoticeListItem[]> {
  const noticeRows = await db
    .select()
    .from(notices)
    .orderBy(desc(notices.createdAt), desc(notices.id));
  if (noticeRows.length === 0) return [];

  const windows = await db.select().from(scheduleWindows);
  const prefixes = await db.select().from(schedulePrefixes);

  const windowCount = new Map<number, number>();
  for (const window of windows) {
    windowCount.set(window.noticeId, (windowCount.get(window.noticeId) ?? 0) + 1);
  }
  const prefixCount = new Map<number, number>();
  for (const prefix of prefixes) {
    prefixCount.set(prefix.noticeId, (prefixCount.get(prefix.noticeId) ?? 0) + 1);
  }

  return noticeRows.map((notice) => ({
    ...notice,
    windowCount: windowCount.get(notice.id) ?? 0,
    prefixCount: prefixCount.get(notice.id) ?? 0,
  }));
}

async function nextRevisionForPeriod(
  periodKey: string,
  db: Db,
): Promise<number> {
  const rows = await db
    .select({ revision: notices.revision })
    .from(notices)
    .where(eq(notices.periodKey, periodKey));
  return rows.reduce((max, row) => Math.max(max, row.revision), 0) + 1;
}

async function insertScheduleRows(
  tx: Db,
  noticeId: number,
  windows: NoticeWindowInput[],
): Promise<void> {
  for (let index = 0; index < windows.length; index += 1) {
    const window = windows[index];
    const [inserted] = await tx
      .insert(scheduleWindows)
      .values({
        noticeId,
        startDate: window.startDate,
        endDate: window.endDate,
        sortOrder: index,
      })
      .returning({ id: scheduleWindows.id });
    if (!inserted) throw new Error("Muayene penceresi kaydedilemedi.");

    if (window.prefixes.length > 0) {
      await tx.insert(schedulePrefixes).values(
        window.prefixes.map((prefix) => ({
          noticeId,
          windowId: inserted.id,
          prefix,
        })),
      );
    }
  }
}

export async function createNoticeDraft(
  input: NoticeInput,
  db: Db = getDb(),
): Promise<{ ok: true; noticeId: number } | { ok: false; errors: string[] }> {
  const validation = validateNoticeInput(input);
  if (!validation.ok) return validation;
  const value = validation.value;

  const noticeId = await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const revision = await nextRevisionForPeriod(value.periodKey, t);
    const [notice] = await t
      .insert(notices)
      .values({
        periodKey: value.periodKey,
        revision,
        title: value.title,
        vehicleClass: "private",
        publishedOn: value.publishedOn,
        sourceName: value.sourceName,
        sourceUrl: value.sourceUrl,
        sourcePdfUrl: value.sourcePdfUrl,
        notes: value.notes,
        checksum: value.checksum,
        status: "draft",
      })
      .returning({ id: notices.id });
    if (!notice) throw new Error("Duyuru taslağı oluşturulamadı.");
    await insertScheduleRows(t, notice.id, value.windows);
    return notice.id;
  });

  return { ok: true, noticeId };
}

export async function updateNoticeDraft(
  noticeId: number,
  input: NoticeInput,
  db: Db = getDb(),
): Promise<{ ok: true } | { ok: false; errors: string[] }> {
  const existing = await getNoticeWithSchedule(noticeId, db);
  if (!existing) return { ok: false, errors: ["Duyuru bulunamadı."] };
  if (existing.notice.status !== "draft") {
    return {
      ok: false,
      errors: [
        "Yalnızca taslak duyurular düzenlenebilir. Yayımlanmış bir duyuruyu düzeltmek için yeni sürüm oluşturun.",
      ],
    };
  }

  const validation = validateNoticeInput(input);
  if (!validation.ok) return validation;
  const value = validation.value;

  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    await t
      .update(notices)
      .set({
        periodKey: value.periodKey,
        title: value.title,
        publishedOn: value.publishedOn,
        sourceName: value.sourceName,
        sourceUrl: value.sourceUrl,
        sourcePdfUrl: value.sourcePdfUrl,
        notes: value.notes,
        checksum: value.checksum,
        updatedAt: new Date(),
      })
      .where(eq(notices.id, noticeId));

    await t
      .delete(scheduleWindows)
      .where(eq(scheduleWindows.noticeId, noticeId));
    await insertScheduleRows(t, noticeId, value.windows);
  });

  return { ok: true };
}

export async function publishNotice(
  noticeId: number,
  db: Db = getDb(),
  now: Date = new Date(),
): Promise<{ ok: true; notice: Notice } | { ok: false; errors: string[] }> {
  const existing = await getNoticeWithSchedule(noticeId, db);
  if (!existing) return { ok: false, errors: ["Duyuru bulunamadı."] };
  if (existing.notice.status === "published") {
    return { ok: false, errors: ["Bu sürüm zaten yayında."] };
  }
  if (existing.notice.status !== "draft") {
    return {
      ok: false,
      errors: ["Arşivlenmiş sürüm yeniden yayımlanamaz; yeni sürüm oluşturun."],
    };
  }

  const validation = validateNoticeInput({
    periodKey: existing.notice.periodKey,
    title: existing.notice.title,
    publishedOn: existing.notice.publishedOn,
    sourceName: existing.notice.sourceName,
    sourceUrl: existing.notice.sourceUrl,
    sourcePdfUrl: existing.notice.sourcePdfUrl,
    notes: existing.notice.notes,
    windows: existing.windows.map((window) => ({
      startDate: window.startDate,
      endDate: window.endDate,
      prefixes: window.prefixes,
    })),
  });
  if (!validation.ok) return validation;

  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    await t
      .update(notices)
      .set({ status: "archived", updatedAt: now })
      .where(
        and(
          eq(notices.periodKey, existing.notice.periodKey),
          eq(notices.status, "published"),
          ne(notices.id, noticeId),
        ),
      );
    await t
      .update(notices)
      .set({
        status: "published",
        publishedAt: now,
        updatedAt: now,
        checksum: validation.value.checksum,
      })
      .where(eq(notices.id, noticeId));
  });

  const updated = await db
    .select()
    .from(notices)
    .where(eq(notices.id, noticeId))
    .limit(1);
  if (!updated[0]) return { ok: false, errors: ["Duyuru yayımlandı ancak okunamadı."] };
  return { ok: true, notice: updated[0] };
}

export async function createNewRevisionDraft(
  sourceNoticeId: number,
  db: Db = getDb(),
): Promise<{ ok: true; noticeId: number } | { ok: false; errors: string[] }> {
  const source = await getNoticeWithSchedule(sourceNoticeId, db);
  if (!source) return { ok: false, errors: ["Kaynak duyuru bulunamadı."] };

  const noticeId = await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const revision = await nextRevisionForPeriod(source.notice.periodKey, t);
    const [draft] = await t
      .insert(notices)
      .values({
        periodKey: source.notice.periodKey,
        revision,
        title: source.notice.title,
        vehicleClass: source.notice.vehicleClass,
        publishedOn: source.notice.publishedOn,
        sourceName: source.notice.sourceName,
        sourceUrl: source.notice.sourceUrl,
        sourcePdfUrl: source.notice.sourcePdfUrl,
        notes: source.notice.notes,
        checksum: source.notice.checksum,
        status: "draft",
      })
      .returning({ id: notices.id });
    if (!draft) throw new Error("Yeni sürüm taslağı oluşturulamadı.");
    await insertScheduleRows(
      t,
      draft.id,
      source.windows.map((window) => ({
        startDate: window.startDate,
        endDate: window.endDate,
        prefixes: window.prefixes,
      })),
    );
    return draft.id;
  });

  return { ok: true, noticeId };
}

export async function archiveNotice(
  noticeId: number,
  db: Db = getDb(),
): Promise<{ ok: boolean }> {
  await db
    .update(notices)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(notices.id, noticeId));
  return { ok: true };
}

export const NOTICE_STATUS_LABELS: Record<NoticeStatus, string> = {
  draft: "Taslak",
  published: "Yayında",
  archived: "Arşiv",
};
