import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/client";
import { notices } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  archiveNotice,
  createNewRevisionDraft,
  createNoticeDraft,
  getNoticeWithSchedule,
  listNotices,
  publishNotice,
  updateNoticeDraft,
  validateNoticeInput,
  type NoticeInput,
} from "@/lib/services/notice-service";
import { createTestDb } from "./helpers/db";

function baseInput(overrides: Partial<NoticeInput> = {}): NoticeInput {
  return {
    periodKey: "2027-2028",
    title: "2027–2028 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru",
    publishedOn: null,
    sourceName: "Bayındırlık ve Ulaştırma Bakanlığı",
    sourceUrl: "https://example.com/duyurular",
    sourcePdfUrl: "https://example.com/duyuru.pdf",
    notes: null,
    windows: [
      { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K", "L"] },
      { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["NA", "NB"] },
    ],
    ...overrides,
  };
}

describe("duyuru doğrulama", () => {
  it("geçerli girdiyi normalize eder, önekleri büyük harfe çevirip sıralar", () => {
    const result = validateNoticeInput(
      baseInput({
        windows: [
          { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["nb", "NA", "na"] },
          { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["k", "ç", "Ç"] },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.windows).toEqual([
      { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K", "C"] },
      { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["NB", "NA"] },
    ]);
    expect(result.value.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(result.value.publishedOn).toBeNull();
  });

  it("eksik ve hatalı alanların tamamını raporlar", () => {
    const result = validateNoticeInput(
      baseInput({
        periodKey: "2027",
        title: "kısa",
        publishedOn: "2027-02-30",
        sourceUrl: "ftp://example.com",
        sourcePdfUrl: "pdf",
        windows: [
          { startDate: "2027-08-10", endDate: "2027-08-02", prefixes: ["K", "123"] },
          { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K"] },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const joined = result.errors.join("\n");
    expect(joined).toContain("YYYY-YYYY");
    expect(joined).toContain("en az 5 karakter");
    expect(joined).toContain("Yayım tarihi");
    expect(joined).toContain("Kaynak sayfa");
    expect(joined).toContain("Resmî duyuru");
    expect(joined).toContain("sonra olamaz");
    expect(joined).toContain('"123"');
    expect(joined).toContain("çakışıyor");
  });

  it("aynı öneki iki farklı pencereye bağlamaya izin vermez", () => {
    const result = validateNoticeInput(
      baseInput({
        windows: [
          { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K", "L"] },
          { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["L"] },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((error) => error.includes("L öneki"))).toBe(true);
  });

  it("pencere olmadan veya boş önekli pencereyi kabul etmez", () => {
    const empty = validateNoticeInput(baseInput({ windows: [] }));
    expect(empty.ok).toBe(false);
    const noPrefixes = validateNoticeInput(
      baseInput({
        windows: [{ startDate: "2027-08-02", endDate: "2027-08-10", prefixes: [] }],
      }),
    );
    expect(noPrefixes.ok).toBe(false);
  });
});

describe("duyuru yaşam döngüsü", () => {
  let db: Db;
  let close: () => Promise<void>;

  beforeEach(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;
  });

  afterEach(async () => {
    await close();
  });

  it("taslak oluşturur, günceller, yayımlar ve arşivler", async () => {
    const created = await createNoticeDraft(baseInput(), db);
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    let data = await getNoticeWithSchedule(created.noticeId, db);
    expect(data?.notice.status).toBe("draft");
    expect(data?.notice.revision).toBe(1);
    expect(data?.windows.map((window) => window.prefixes)).toEqual([
      ["K", "L"],
      ["NA", "NB"],
    ]);

    const updated = await updateNoticeDraft(
      created.noticeId,
      baseInput({
        notes: "Gözden geçirildi",
        windows: [
          { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K"] },
        ],
      }),
      db,
    );
    expect(updated.ok).toBe(true);
    data = await getNoticeWithSchedule(created.noticeId, db);
    expect(data?.notice.notes).toBe("Gözden geçirildi");
    expect(data?.windows).toHaveLength(1);
    expect(data?.windows[0]?.prefixes).toEqual(["K"]);

    const publishedAt = new Date("2027-01-10T10:00:00.000Z");
    const published = await publishNotice(created.noticeId, db, publishedAt);
    expect(published.ok).toBe(true);
    if (published.ok) {
      expect(published.notice.status).toBe("published");
      expect(published.notice.publishedAt?.toISOString()).toBe(
        publishedAt.toISOString(),
      );
    }

    const editAfterPublish = await updateNoticeDraft(
      created.noticeId,
      baseInput(),
      db,
    );
    expect(editAfterPublish.ok).toBe(false);
    if (!editAfterPublish.ok) {
      expect(editAfterPublish.errors[0]).toContain("taslak");
    }

    const republish = await publishNotice(created.noticeId, db);
    expect(republish.ok).toBe(false);

    await archiveNotice(created.noticeId, db);
    data = await getNoticeWithSchedule(created.noticeId, db);
    expect(data?.notice.status).toBe("archived");

    const publishArchived = await publishNotice(created.noticeId, db);
    expect(publishArchived.ok).toBe(false);
    if (!publishArchived.ok) {
      expect(publishArchived.errors[0]).toContain("Arşivlenmiş");
    }

    const rows = await db.select().from(notices).where(eq(notices.id, created.noticeId));
    expect(rows[0]?.status).toBe("archived");
  });

  it("yeni sürüm taslağı önceki listeyi kopyalar, yayımlayınca önceki sürümü arşivler", async () => {
    const created = await createNoticeDraft(baseInput(), db);
    if (!created.ok) throw new Error("taslak oluşturulamadı");
    await publishNotice(created.noticeId, db, new Date("2027-01-10T10:00:00.000Z"));

    const revision = await createNewRevisionDraft(created.noticeId, db);
    expect(revision.ok).toBe(true);
    if (!revision.ok) return;

    const revisionData = await getNoticeWithSchedule(revision.noticeId, db);
    expect(revisionData?.notice.revision).toBe(2);
    expect(revisionData?.notice.status).toBe("draft");
    expect(revisionData?.notice.publishedOn).toBeNull();
    expect(revisionData?.windows.map((window) => window.prefixes)).toEqual([
      ["K", "L"],
      ["NA", "NB"],
    ]);

    // 1. sürüm hâlâ yayında; 2. sürüm taslak olduğu için ziyaretçilere görünmez.
    const firstBefore = await getNoticeWithSchedule(created.noticeId, db);
    expect(firstBefore?.notice.status).toBe("published");

    await publishNotice(revision.noticeId, db, new Date("2027-02-01T10:00:00.000Z"));
    const firstAfter = await getNoticeWithSchedule(created.noticeId, db);
    const secondAfter = await getNoticeWithSchedule(revision.noticeId, db);
    expect(firstAfter?.notice.status).toBe("archived");
    expect(secondAfter?.notice.status).toBe("published");

    const list = await listNotices(db);
    expect(list).toHaveLength(2);
    expect(list.map((item) => item.prefixCount)).toEqual([4, 4]);
    expect(list.every((item) => item.windowCount === 2)).toBe(true);
  });

  it("aynı dönem için ikinci taslak sürüm numarasını artırır", async () => {
    const first = await createNoticeDraft(baseInput(), db);
    const second = await createNoticeDraft(baseInput({ title: "İkinci taslak başlığı" }), db);
    if (!first.ok || !second.ok) throw new Error("taslak oluşturulamadı");
    const a = await getNoticeWithSchedule(first.noticeId, db);
    const b = await getNoticeWithSchedule(second.noticeId, db);
    expect(a?.notice.revision).toBe(1);
    expect(b?.notice.revision).toBe(2);
  });
});
