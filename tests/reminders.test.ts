import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { SeedNotice } from "@/lib/data/private-schedule";
import type { Db } from "@/lib/db/client";
import { deliveries } from "@/lib/db/schema";
import { createManageToken } from "@/lib/security/tokens";
import {
  createNewRevisionDraft,
  publishNotice,
  updateNoticeDraft,
} from "@/lib/services/notice-service";
import { retryDelivery, runReminders } from "@/lib/services/reminder-service";
import { unsubscribeAllByToken } from "@/lib/services/subscription-service";
import {
  addActiveSubscription,
  createFakeOutbound,
  createTestDb,
  publishSeedNotice,
  type FakeOutbound,
} from "./helpers/db";

const NOTICE: SeedNotice = {
  periodKey: "2027-2028",
  revision: 1,
  title: "2027–2028 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru",
  vehicleClass: "private",
  publishedOn: null,
  sourceName: "Bayındırlık ve Ulaştırma Bakanlığı",
  sourceUrl: "https://example.com/duyurular",
  sourcePdfUrl: "https://example.com/muayene.pdf",
  notes: "",
  status: "published",
  windows: [
    { startDate: "2027-08-02", endDate: "2027-08-10", prefixes: ["K", "L"] },
    { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["DM"] },
  ],
};

const PUBLISHED_AT = new Date("2027-01-10T10:00:00.000Z");
const BEFORE_PUBLISH = new Date("2027-01-01T10:00:00.000Z");

describe("günlük hatırlatma işi", () => {
  let db: Db;
  let close: () => Promise<void>;
  let fake: FakeOutbound;
  let noticeId: number;

  beforeEach(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;
    fake = createFakeOutbound();
    noticeId = await publishSeedNotice(db, NOTICE, PUBLISHED_AT);
  });

  afterEach(async () => {
    await close();
  });

  it("yeni duyuruyu yalnızca önceden etkinleştirilmiş eşleşen aboneliklere duyurur, tekrarlamaz", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "k@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    await addActiveSubscription(db, {
      channel: "telegram",
      address: "100001",
      prefix: "DM",
      activatedAt: BEFORE_PUBLISH,
    });
    // Listede olmayan önek (ör. 2028) yeni duyuruda mesaj almaz.
    await addActiveSubscription(db, {
      channel: "email",
      address: "zz@example.com",
      prefix: "ZZ",
      activatedAt: BEFORE_PUBLISH,
    });
    // Duyurudan sonra etkinleştirilen abonelik duyuru mesajı almaz.
    await addActiveSubscription(db, {
      channel: "email",
      address: "late@example.com",
      prefix: "K",
      activatedAt: new Date("2027-01-11T08:00:00.000Z"),
    });

    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-01-11",
      now: new Date("2027-01-11T05:00:00.000Z"),
    });

    expect(summary.candidates).toBe(2);
    expect(summary.sent).toBe(2);
    expect(summary.failed).toBe(0);
    expect(summary.details.map((detail) => [detail.prefix, detail.channel, detail.kind])).toEqual([
      ["K", "email", "announce"],
      ["DM", "telegram", "announce"],
    ]);

    expect(fake.emails).toHaveLength(1);
    expect(fake.emails[0]?.to).toBe("k@example.com");
    expect(fake.emails[0]?.subject).toContain("muayene tarihi açıklandı");
    expect(fake.emails[0]?.html).toContain("2–10 Ağustos 2027");
    expect(fake.emails[0]?.text).toContain("/abonelikten-cik/");
    expect(fake.emails[0]?.unsubscribeOneClickUrl).toContain("/api/unsubscribe/");

    expect(fake.telegrams).toHaveLength(1);
    expect(fake.telegrams[0]?.chatId).toBe("100001");
    expect(fake.telegrams[0]?.text).toContain("Yeni duyuru");
    expect(fake.telegrams[0]?.text).toContain("11–19 Ağustos 2027");

    const rows = await db.select().from(deliveries);
    const announceRows = rows.filter((row) => row.campaignKey.startsWith("announce:"));
    expect(announceRows).toHaveLength(2);
    expect(announceRows.every((row) => row.status === "sent" && row.noticeId === noticeId)).toBe(
      true,
    );
    expect(announceRows.find((row) => row.channel === "email")?.html).toBeTruthy();

    // İkinci çalışma aynı mesajları yeniden göndermez.
    const second = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-01-11",
      now: new Date("2027-01-11T06:00:00.000Z"),
    });
    expect(second.candidates).toBe(0);
    expect(second.sent).toBe(0);
    expect(second.skipped).toBe(0);
    expect(fake.emails).toHaveLength(1);
    expect(fake.telegrams).toHaveLength(1);
  });

  it("T-14, pencere başlangıcı ve bitişten 3 gün önce hatırlatmalarını doğru günlerde gönderir", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "k@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    await addActiveSubscription(db, {
      channel: "telegram",
      address: "100002",
      prefix: "DM",
      activatedAt: BEFORE_PUBLISH,
    });

    const run = (today: string) =>
      runReminders({
        db,
        outbound: fake.outbound,
        today,
        now: new Date(`${today}T05:00:00.000Z`),
      });

    // Duyuru ilk kez duyurulur.
    await run("2027-01-11");
    expect(fake.emails).toHaveLength(1);
    expect(fake.telegrams).toHaveLength(1);

    // K: 2027-08-02..10 → T-14 07-19, açılış 08-02, son günler 08-07
    // DM: 2027-08-11..19 → T-14 07-28, açılış 08-11, son günler 08-16
    const expectations: Array<{
      today: string;
      email?: string;
      telegram?: string;
    }> = [
      { today: "2027-07-18" },
      { today: "2027-07-19", email: "14 gün kaldı" },
      { today: "2027-07-28", telegram: "14 gün kaldı" },
      { today: "2027-08-02", email: "penceresi açıldı" },
      { today: "2027-08-07", email: "Son günler" },
      { today: "2027-08-11", telegram: "Pencere açıldı" },
      { today: "2027-08-16", telegram: "Son günler" },
      { today: "2027-08-20" },
    ];

    for (const expectation of expectations) {
      const beforeEmails = fake.emails.length;
      const beforeTelegrams = fake.telegrams.length;
      const summary = await run(expectation.today);
      const newEmails = fake.emails.slice(beforeEmails);
      const newTelegrams = fake.telegrams.slice(beforeTelegrams);

      if (expectation.email) {
        expect(summary.sent).toBe(expectation.telegram ? 2 : 1);
        expect(newEmails).toHaveLength(1);
        expect(newEmails[0]?.subject).toContain(expectation.email);
      } else {
        expect(newEmails).toHaveLength(0);
      }

      if (expectation.telegram) {
        expect(newTelegrams).toHaveLength(1);
        expect(newTelegrams[0]?.text).toContain(expectation.telegram);
      } else {
        expect(newTelegrams).toHaveLength(0);
      }

      // Aynı gün ikinci çalışma mükerrer göndermez.
      const repeat = await run(expectation.today);
      expect(repeat.sent).toBe(0);
    }

    const rows = await db.select().from(deliveries);
    const kinds = rows
      .filter((row) => row.channel === "email")
      .map((row) => row.campaignKey.split(":")[0]);
    expect(kinds).toEqual(["announce", "start-14", "open", "last-days"]);
  });

  it("aynı gün etkinleştirilen abonelik o günün zamanlanmış hatırlatmasını almaz", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "same-day@example.com",
      prefix: "K",
      activatedAt: new Date("2027-07-19T06:00:00.000Z"),
    });

    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-07-19",
      now: new Date("2027-07-19T07:00:00.000Z"),
    });
    expect(summary.subscriptionsChecked).toBe(1);
    expect(summary.candidates).toBe(0);
    expect(summary.sent).toBe(0);
    expect(fake.emails).toHaveLength(0);

    // Sonraki günlerde normal hatırlatmalar çalışır.
    const open = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-08-02",
      now: new Date("2027-08-02T05:00:00.000Z"),
    });
    expect(open.sent).toBe(1);
    expect(fake.emails[0]?.subject).toContain("penceresi açıldı");
  });

  it("geçmiş günlerin hatırlatmalarını geriye dönük göndermez", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "late@example.com",
      prefix: "K",
      activatedAt: new Date("2027-08-05T06:00:00.000Z"),
    });
    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-08-06",
      now: new Date("2027-08-06T05:00:00.000Z"),
    });
    expect(summary.candidates).toBe(0);
    expect(fake.emails).toHaveLength(0);
  });

  it("pasif aboneliklere ve geçmiş pencerelere mesaj göndermez", async () => {
    // Aboneliğini durduran kişi mesaj almaz.
    const { contact } = await addActiveSubscription(db, {
      channel: "email",
      address: "stopped@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    await unsubscribeAllByToken(createManageToken(contact.id), "manage", { db });

    // Aktif olsa bile penceresi geçmişte kalan önek için duyuru/hatırlatma gitmez.
    await addActiveSubscription(db, {
      channel: "email",
      address: "old@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    const afterEnd = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-08-11",
      now: new Date("2027-08-11T05:00:00.000Z"),
    });
    expect(afterEnd.subscriptionsChecked).toBe(1);
    expect(afterEnd.candidates).toBe(0);
    expect(afterEnd.sent).toBe(0);
    expect(fake.emails).toHaveLength(0);
  });

  it("başarısız mesajı kaydeder, yönetici yeniden denemesiyle gönderir", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "retry@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-01-11",
      now: new Date("2027-01-11T05:00:00.000Z"),
    });

    fake.setFailEmail(true);
    const failedRun = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-07-19",
      now: new Date("2027-07-19T05:00:00.000Z"),
    });
    expect(failedRun.failed).toBe(1);
    expect(failedRun.sent).toBe(0);

    const failedRows = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.status, "failed"));
    expect(failedRows).toHaveLength(1);
    const failed = failedRows[0];
    expect(failed?.error).toContain("Sahte e-posta hatası");
    expect(failed?.attempts).toBe(1);
    expect(failed?.html).toBeTruthy();
    expect(failed?.campaignKey.startsWith("start-14:")).toBe(true);

    // İş yeniden çalıştırıldığında başarısız kayıt mükerrer oluşturulmaz.
    const rerun = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-07-19",
      now: new Date("2027-07-19T06:00:00.000Z"),
    });
    expect(rerun.candidates).toBe(0);
    expect(rerun.skipped).toBe(0);
    expect(rerun.failed).toBe(0);
    expect(rerun.sent).toBe(0);

    fake.setFailEmail(false);
    if (!failed) throw new Error("başarısız kayıt yok");
    const retried = await retryDelivery(failed.id, {
      db,
      outbound: fake.outbound,
      now: new Date("2027-07-19T07:00:00.000Z"),
    });
    expect(retried.ok).toBe(true);

    const [after] = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.id, failed.id));
    expect(after?.status).toBe("sent");
    expect(after?.attempts).toBe(2);
    expect(after?.error).toBeNull();
    expect(after?.sentAt?.toISOString()).toBe("2027-07-19T07:00:00.000Z");
    expect(fake.emails.at(-1)?.subject).toContain("14 gün kaldı");

    const secondRetry = await retryDelivery(failed.id, { db, outbound: fake.outbound });
    expect(secondRetry.ok).toBe(false);

    const missing = await retryDelivery(999999, { db, outbound: fake.outbound });
    expect(missing.ok).toBe(false);
  });

  it("düzeltilmiş sürüm yalnızca değişen, eklenen ve çıkarılan öneklere mesaj gönderir", async () => {
    const subscriptions = [
      { prefix: "K", address: "k@example.com" },
      { prefix: "L", address: "l@example.com" },
      { prefix: "DM", address: "dm@example.com" },
      { prefix: "NA", address: "na@example.com" },
    ];
    for (const item of subscriptions) {
      await addActiveSubscription(db, {
        channel: "email",
        address: item.address,
        prefix: item.prefix,
        activatedAt: BEFORE_PUBLISH,
      });
    }
    await addActiveSubscription(db, {
      channel: "email",
      address: "late@example.com",
      prefix: "L",
      activatedAt: new Date("2027-02-05T10:00:00.000Z"),
    });

    const revisionDraft = await createNewRevisionDraft(noticeId, db);
    if (!revisionDraft.ok) throw new Error("sürüm taslağı oluşturulamadı");
    const updated = await updateNoticeDraft(
      revisionDraft.noticeId,
      {
        periodKey: NOTICE.periodKey,
        title: NOTICE.title,
        publishedOn: null,
        sourceName: NOTICE.sourceName,
        sourceUrl: NOTICE.sourceUrl,
        sourcePdfUrl: NOTICE.sourcePdfUrl,
        notes: "Düzeltme: K listeden çıkarıldı, L'nin tarihi değişti, NA eklendi.",
        windows: [
          // DM değişmedi
          { startDate: "2027-08-11", endDate: "2027-08-19", prefixes: ["DM"] },
          // L'nin tarihi değişti
          { startDate: "2027-08-21", endDate: "2027-08-29", prefixes: ["L"] },
          // NA yeni eklendi (K çıkarıldı)
          { startDate: "2027-09-01", endDate: "2027-09-10", prefixes: ["NA"] },
        ],
      },
      db,
    );
    expect(updated.ok).toBe(true);
    const published = await publishNotice(
      revisionDraft.noticeId,
      db,
      new Date("2027-02-01T10:00:00.000Z"),
    );
    expect(published.ok).toBe(true);

    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-02-02",
      now: new Date("2027-02-02T05:00:00.000Z"),
    });

    const byRecipient = new Map(fake.emails.map((email) => [email.to, email] as const));
    expect([...byRecipient.keys()].sort()).toEqual([
      "k@example.com",
      "l@example.com",
      "na@example.com",
    ]);
    expect(fake.emails.some((email) => email.to === "dm@example.com")).toBe(false);
    expect(fake.emails.some((email) => email.to === "late@example.com")).toBe(false);

    // K: listeden çıkarıldı
    expect(byRecipient.get("k@example.com")?.subject).toContain("artık listelenmiyor");
    expect(byRecipient.get("k@example.com")?.text).toContain("K öneki yer almıyor");

    // L: tarih değişti
    expect(byRecipient.get("l@example.com")?.subject).toContain("takvimi güncellendi");
    expect(byRecipient.get("l@example.com")?.html).toContain("21–29 Ağustos 2027");

    // NA: yeni eklendi
    expect(byRecipient.get("na@example.com")?.html).toContain("1–10 Eylül 2027");

    expect(summary.sent).toBe(3);
    const rows = await db.select().from(deliveries);
    const removed = rows.find((row) => row.campaignKey.startsWith("removed:"));
    expect(removed?.campaignKey).toBe(`removed:${revisionDraft.noticeId}`);
    // L ve NA için iki announce kaydı; DM değişmediği için kayıt yok.
    expect(rows.filter((row) => row.campaignKey.startsWith("announce:"))).toHaveLength(2);

    // Aynı sürümde değişmeyen önekler bir sonraki gün de mesaj almaz.
    fake.emails.length = 0;
    const nextDay = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-02-03",
      now: new Date("2027-02-03T05:00:00.000Z"),
    });
    expect(nextDay.sent).toBe(0);
    expect(fake.emails).toHaveLength(0);
  });

  it("içerik olarak aynı düzeltme sürümü hiçbir aboneye mesaj göndermez", async () => {
    await addActiveSubscription(db, {
      channel: "email",
      address: "k@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    await addActiveSubscription(db, {
      channel: "telegram",
      address: "100003",
      prefix: "DM",
      activatedAt: BEFORE_PUBLISH,
    });

    const revisionDraft = await createNewRevisionDraft(noticeId, db);
    if (!revisionDraft.ok) throw new Error("sürüm taslağı oluşturulamadı");
    await publishNotice(
      revisionDraft.noticeId,
      db,
      new Date("2027-02-01T10:00:00.000Z"),
    );

    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2027-02-02",
      now: new Date("2027-02-02T05:00:00.000Z"),
    });
    expect(summary.candidates).toBe(0);
    expect(summary.sent).toBe(0);
    expect(fake.emails).toHaveLength(0);
    expect(fake.telegrams).toHaveLength(0);
  });

  it("duyuru günü T-14 gününe denk gelirse yalnızca duyuru mesajı gönderilir", async () => {
    const freshNotice: SeedNotice = {
      ...NOTICE,
      periodKey: "2028-2029",
      title: "2028–2029 Yılı Motorlu Araçlar Muayenesi Hakkında Duyuru",
      windows: [
        { startDate: "2028-08-02", endDate: "2028-08-10", prefixes: ["K"] },
      ],
    };
    await addActiveSubscription(db, {
      channel: "email",
      address: "k2@example.com",
      prefix: "K",
      activatedAt: BEFORE_PUBLISH,
    });
    const freshId = await publishSeedNotice(
      db,
      freshNotice,
      new Date("2028-07-19T06:00:00.000Z"),
    );
    expect(freshId).toBeGreaterThan(0);

    const summary = await runReminders({
      db,
      outbound: fake.outbound,
      today: "2028-07-19",
      now: new Date("2028-07-19T07:00:00.000Z"),
    });

    // 2028 duyurusunun T-14 günü 2028-07-19; aynı gün duyuru da yayımlandığı
    // için yalnızca tek "announce" mesajı gider.
    expect(summary.sent).toBe(1);
    expect(fake.emails).toHaveLength(1);
    expect(fake.emails[0]?.subject).toContain("muayene tarihi açıklandı");
    expect(fake.emails[0]?.subject).not.toContain("14 gün");
    const rows = await db.select().from(deliveries);
    expect(rows.some((row) => row.campaignKey.startsWith("start-14:"))).toBe(false);
    expect(rows.some((row) => row.campaignKey.startsWith("announce:"))).toBe(true);
  });
});
