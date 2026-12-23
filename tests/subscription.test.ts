import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import {
  consentEvents,
  contacts,
  deliveries,
  subscriptions,
} from "@/lib/db/schema";
import { NOTICE_2026_2027 } from "@/lib/data/private-schedule";
import { createManageToken, createUnsubscribeToken } from "@/lib/security/tokens";
import {
  getManageData,
  removeSubscriptionByPrefix,
  ServiceError,
  subscribeEmail,
  unsubscribeAllByToken,
  verifyEmailAndActivate,
} from "@/lib/services/subscription-service";
import {
  createFakeOutbound,
  createTestDb,
  publishSeedNotice,
  type FakeOutbound,
} from "./helpers/db";

const PUBLISHED_AT = new Date("2026-12-01T09:00:00.000Z");

function extractToken(text: string, path: string): string {
  const match = new RegExp(`${path.replace("/", "\\/")}\\?token=([A-Za-z0-9_\\-.%]+)`).exec(
    text,
  );
  if (!match) throw new Error(`${path} bağlantısı e-postada bulunamadı.`);
  return decodeURIComponent(match[1]);
}

describe("e-posta aboneliği ve yönetim", () => {
  let db: Db;
  let close: () => Promise<void>;
  let fake: FakeOutbound;

  beforeEach(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;
    fake = createFakeOutbound();
    await publishSeedNotice(db, NOTICE_2026_2027, PUBLISHED_AT);
  });

  afterEach(async () => {
    await close();
  });

  it("çift onay akışı: doğrulama gönderir, doğrulanınca aktifleşir ve karşılama gönderir", async () => {
    const signupAt = new Date("2027-01-15T10:00:00.000Z");
    const first = await subscribeEmail(
      { prefix: "k", email: "  AYSE@Example.com " },
      { db, outbound: fake.outbound, now: signupAt },
    );
    expect(first.status).toBe("verification_sent");
    expect(fake.emails).toHaveLength(1);
    expect(fake.emails[0]?.to).toBe("ayse@example.com");
    expect(fake.emails[0]?.subject).toContain("doğrulayın");
    expect(fake.emails[0]?.html).toContain("/dogrula?token=");

    // Doğrulanmadan önce abonelik pending, hatırlatma alacak durumda değil.
    const pendingContact = (await db.select().from(contacts))[0];
    const pendingSub = (await db.select().from(subscriptions))[0];
    expect(pendingContact?.status).toBe("pending");
    expect(pendingSub?.status).toBe("pending");
    expect(pendingSub?.prefix).toBe("K");
    expect(pendingSub?.vehicleClass).toBe("private");

    const verifyToken = extractToken(fake.emails[0]?.text ?? "", "/dogrula");
    const verifiedAt = new Date("2027-01-15T10:05:00.000Z");
    const verified = await verifyEmailAndActivate(verifyToken, {
      db,
      outbound: fake.outbound,
      now: verifiedAt,
    });
    expect(verified.ok).toBe(true);

    const activeContact = (await db.select().from(contacts))[0];
    const activeSub = (await db.select().from(subscriptions))[0];
    expect(activeContact?.status).toBe("active");
    expect(activeContact?.verifiedAt?.toISOString()).toBe(verifiedAt.toISOString());
    expect(activeSub?.status).toBe("active");
    expect(activeSub?.activatedAt?.toISOString()).toBe(verifiedAt.toISOString());

    // Karşılama e-postası: 2027 penceresi ve yönetim/çıkış bağlantıları.
    expect(fake.emails).toHaveLength(2);
    const welcome = fake.emails[1];
    expect(welcome?.subject).toContain("aboneliğiniz aktif");
    expect(welcome?.html).toContain("2–10 Ağustos 2027");
    expect(welcome?.text).toContain("/yonet/");
    expect(welcome?.text).toContain("/abonelikten-cik/");
    expect(welcome?.unsubscribeOneClickUrl).toContain("/api/unsubscribe/");
    expect(welcome?.unsubscribeUrl).toContain("/abonelikten-cik/");

    // Aynı doğrulama bağlantısı ikinci kez karşılama göndermez.
    const again = await verifyEmailAndActivate(verifyToken, {
      db,
      outbound: fake.outbound,
      now: new Date("2027-01-15T10:10:00.000Z"),
    });
    expect(again.ok).toBe(true);
    expect(fake.emails).toHaveLength(2);

    const events = await db.select().from(consentEvents);
    expect(events.map((event) => event.action)).toEqual([
      "email_subscribe_requested",
      "email_verified",
    ]);
  });

  it("geçersiz veya başka amaçlı belirteçle doğrulama yapılamaz", async () => {
    const result = await verifyEmailAndActivate("bozuk.token", {
      db,
      outbound: fake.outbound,
    });
    expect(result.ok).toBe(false);
    expect(await verifyEmailAndActivate(createManageToken(1), { db })).toEqual({
      ok: false,
    });
  });

  it("geçersiz önek ve e-postayı reddeder", async () => {
    await expect(
      subscribeEmail({ prefix: "123", email: "a@b.co" }, { db, outbound: fake.outbound }),
    ).rejects.toMatchObject({ code: "validation" });
    await expect(
      subscribeEmail({ prefix: "K", email: "gecersiz" }, { db, outbound: fake.outbound }),
    ).rejects.toMatchObject({ code: "validation" });
    expect(fake.emails).toHaveLength(0);
  });

  it("doğrulanmış adres yeni araç eklediğinde abonelik hemen aktifleşir", async () => {
    const t1 = new Date("2027-01-15T10:00:00.000Z");
    await subscribeEmail({ prefix: "K", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });
    const verifyToken = extractToken(fake.emails[0]?.text ?? "", "/dogrula");
    await verifyEmailAndActivate(verifyToken, { db, outbound: fake.outbound, now: t1 });
    fake.emails.length = 0;

    const t2 = new Date("2027-01-16T10:00:00.000Z");
    const added = await subscribeEmail(
      { prefix: "ZZ", email: "ayse@example.com" },
      { db, outbound: fake.outbound, now: t2 },
    );
    expect(added.status).toBe("active");
    expect(fake.emails).toHaveLength(1);
    expect(fake.emails[0]?.subject).toContain("izleme aboneliğiniz aktif");
    expect(fake.emails[0]?.subject).not.toContain("doğrulayın");

    const subs = await db.select().from(subscriptions);
    expect(subs).toHaveLength(2);
    expect(subs.every((sub) => sub.status === "active")).toBe(true);

    // Aynı araca yeniden abone olmak yönetim bağlantısını hatırlatır, yeni abonelik açmaz.
    const duplicate = await subscribeEmail(
      { prefix: "K", email: "ayse@example.com" },
      { db, outbound: fake.outbound, now: new Date("2027-01-17T10:00:00.000Z") },
    );
    expect(duplicate.status).toBe("already_active");
    expect(await db.select().from(subscriptions)).toHaveLength(2);
    const lastEmail = fake.emails[fake.emails.length - 1];
    expect(lastEmail?.text).toContain("/yonet/");
  });

  it("doğrulama e-postası bir saat içinde en fazla 5 kez gönderilir", async () => {
    // createdAt veritabanı saatinden gelir; bu testte gerçek zaman kullanılır.
    const now = new Date();
    for (let i = 0; i < 5; i += 1) {
      await subscribeEmail(
        { prefix: "K", email: "limit@example.com" },
        { db, outbound: fake.outbound, now },
      );
    }
    await expect(
      subscribeEmail(
        { prefix: "K", email: "limit@example.com" },
        { db, outbound: fake.outbound, now },
      ),
    ).rejects.toBeInstanceOf(ServiceError);
    expect(fake.emails).toHaveLength(5);
    const failed = await db
      .select()
      .from(deliveries)
      .where(eq(deliveries.status, "failed"));
    expect(failed).toHaveLength(0);
  });

  it("doğrulama e-postası gönderilemezse hata verir ve kaydı failed tutar", async () => {
    fake.setFailEmail(true);
    await expect(
      subscribeEmail(
        { prefix: "K", email: "hata@example.com" },
        { db, outbound: fake.outbound, now: new Date("2027-01-15T10:00:00.000Z") },
      ),
    ).rejects.toMatchObject({ code: "provider" });
    const rows = await db.select().from(deliveries);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe("failed");
    expect(rows[0]?.html).toBeTruthy();
  });

  it("yönetim bağlantısı abonelikleri pencereleriyle listeler, tek aracı kaldırır", async () => {
    const t1 = new Date("2027-01-15T10:00:00.000Z");
    await subscribeEmail({ prefix: "K", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });
    const verifyToken = extractToken(fake.emails[0]?.text ?? "", "/dogrula");
    const verified = await verifyEmailAndActivate(verifyToken, {
      db,
      outbound: fake.outbound,
      now: t1,
    });
    if (!verified.ok) throw new Error("doğrulanamadı");
    await subscribeEmail(
      { prefix: "DM", email: "ayse@example.com" },
      { db, outbound: fake.outbound, now: t1 },
    );
    const manageToken = createManageToken(verified.contactId);

    const data = await getManageData(manageToken, {
      db,
      now: new Date("2027-07-20T10:00:00.000Z"),
    });
    expect(data?.subscriptions).toHaveLength(2);
    const k = data?.subscriptions.find((sub) => sub.prefix === "K");
    expect(k?.lookup.primary?.startDate).toBe("2027-08-02");
    expect(k?.lookup.primary?.phase).toBe("upcoming");
    expect(k?.lookup.primary?.daysUntilStart).toBe(13);
    expect(k?.lookup.primary?.noticeTitle).toBe(NOTICE_2026_2027.title);

    expect(await getManageData("bozuk", { db })).toBeNull();
    expect(await getManageData(createUnsubscribeToken(verified.contactId), { db })).toBeNull();

    const removed = await removeSubscriptionByPrefix(manageToken, "k", {
      db,
      now: new Date("2027-07-20T10:00:00.000Z"),
    });
    expect(removed.ok).toBe(true);
    expect((await removeSubscriptionByPrefix(manageToken, "K", { db })).ok).toBe(false);

    const afterRemove = await getManageData(manageToken, { db });
    expect(afterRemove?.subscriptions.find((sub) => sub.prefix === "K")?.status).toBe(
      "unsubscribed",
    );
    expect(afterRemove?.contact.status).toBe("active");

    // Kalan son aracı da kaldırınca kişi pasifleşir.
    await removeSubscriptionByPrefix(manageToken, "DM", { db });
    const afterLast = await getManageData(manageToken, { db });
    expect(afterLast?.contact.status).toBe("unsubscribed");
  });

  it("tüm abonelikleri durdurma hem yönetim hem çıkış belirteciyle çalışır", async () => {
    const t1 = new Date("2027-01-15T10:00:00.000Z");
    await subscribeEmail({ prefix: "K", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });
    const verifyToken = extractToken(fake.emails[0]?.text ?? "", "/dogrula");
    const verified = await verifyEmailAndActivate(verifyToken, {
      db,
      outbound: fake.outbound,
      now: t1,
    });
    if (!verified.ok) throw new Error("doğrulanamadı");
    const { contactId } = verified;
    await subscribeEmail({ prefix: "DM", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });

    // Çıkış belirteci yönetim amacıyla kullanılamaz.
    const wrongPurpose = await unsubscribeAllByToken(
      createUnsubscribeToken(contactId),
      "manage",
      { db },
    );
    expect(wrongPurpose.ok).toBe(false);

    const stopped = await unsubscribeAllByToken(
      createUnsubscribeToken(contactId),
      "unsubscribe",
      { db, now: new Date("2027-02-01T10:00:00.000Z") },
    );
    expect(stopped.ok).toBe(true);
    const contact = (await db.select().from(contacts))[0];
    const subs = await db.select().from(subscriptions);
    expect(contact?.status).toBe("unsubscribed");
    expect(contact?.unsubscribedAt?.toISOString()).toBe("2027-02-01T10:00:00.000Z");
    expect(subs.every((sub) => sub.status === "unsubscribed")).toBe(true);

    // Çıkış sonrası aynı adresle yeniden abone olunursa doğrulama yeniden istenir.
    fake.emails.length = 0;
    const resub = await subscribeEmail(
      { prefix: "K", email: "ayse@example.com" },
      { db, outbound: fake.outbound, now: new Date("2027-02-02T10:00:00.000Z") },
    );
    expect(resub.status).toBe("verification_sent");
    const contactAfter = (await db.select().from(contacts))[0];
    expect(contactAfter?.status).toBe("pending");
    expect(fake.emails[0]?.subject).toContain("doğrulayın");
  });

  it("yönetimden tümünü durdurmak da tüm aktif ve bekleyen abonelikleri kapatır", async () => {
    const t1 = new Date("2027-01-15T10:00:00.000Z");
    await subscribeEmail({ prefix: "K", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });
    const verified = await verifyEmailAndActivate(
      extractToken(fake.emails[0]?.text ?? "", "/dogrula"),
      { db, outbound: fake.outbound, now: t1 },
    );
    if (!verified.ok) throw new Error("doğrulanamadı");
    const manageToken = createManageToken(verified.contactId);
    await subscribeEmail({ prefix: "NA", email: "ayse@example.com" }, { db, outbound: fake.outbound, now: t1 });

    const result = await unsubscribeAllByToken(manageToken, "manage", { db });
    expect(result.ok).toBe(true);
    expect((await db.select().from(contacts))[0]?.status).toBe("unsubscribed");
    const subs = await db.select().from(subscriptions);
    expect(subs).toHaveLength(2);
    expect(subs.every((sub) => sub.status === "unsubscribed")).toBe(true);
  });
});
