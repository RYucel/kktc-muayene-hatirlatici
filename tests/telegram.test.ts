import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NOTICE_2026_2027 } from "@/lib/data/private-schedule";
import type { Db } from "@/lib/db/client";
import { contacts, deliveries, subscriptions } from "@/lib/db/schema";
import {
  createTelegramConnectLink,
  handleTelegramUpdate,
} from "@/lib/services/telegram-service";
import {
  createFakeOutbound,
  createTestDb,
  publishSeedNotice,
  type FakeOutbound,
} from "./helpers/db";

function privateMessage(chatId: number, text: string) {
  return {
    update_id: 1,
    message: {
      message_id: 1,
      text,
      chat: { id: chatId, type: "private" },
      from: { id: chatId, first_name: "Test" },
    },
  };
}

describe("Telegram bağlantısı ve komutları", () => {
  let db: Db;
  let close: () => Promise<void>;
  let fake: FakeOutbound;

  beforeEach(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;
    fake = createFakeOutbound();
    await publishSeedNotice(
      db,
      NOTICE_2026_2027,
      new Date("2026-12-01T09:00:00.000Z"),
    );
  });

  afterEach(async () => {
    await close();
  });

  it("bağlantı üretir, /start <token> ile aboneliği aktifleştirir ve tek kullanımı engeller", async () => {
    const now = new Date("2027-01-15T10:00:00.000Z");
    const link = await createTelegramConnectLink({ prefix: "k" }, { db, now });
    expect(link.ok).toBe(true);
    if (!link.ok) return;
    expect(link.url).toMatch(/^https:\/\/t\.me\/MuayeneTestBot\?start=/);
    expect(link.url).not.toContain("K%20123");
    expect(link.expiresAt.toISOString()).toBe("2027-01-15T10:30:00.000Z");

    const token = decodeURIComponent(link.url.split("?start=")[1] ?? "");
    const handled = await handleTelegramUpdate(
      privateMessage(555001, `/start ${token}`),
      { db, outbound: fake.outbound, now },
    );
    expect(handled.handled).toBe(true);

    const contactRows = await db.select().from(contacts);
    const subRows = await db.select().from(subscriptions);
    expect(contactRows).toHaveLength(1);
    expect(contactRows[0]).toMatchObject({
      channel: "telegram",
      address: "555001",
      status: "active",
    });
    expect(subRows).toHaveLength(1);
    expect(subRows[0]).toMatchObject({ prefix: "K", status: "active", vehicleClass: "private" });

    // Karşılama mesajı: pencere tarihi, resmî bağlantı ve yönetim bağlantısı.
    expect(fake.telegrams).toHaveLength(1);
    const welcome = fake.telegrams[0];
    expect(welcome?.chatId).toBe("555001");
    expect(welcome?.text).toContain("2–10 Ağustos 2027");
    expect(welcome?.text).toContain("/dur");
    expect(welcome?.text).toContain("/yonet/");

    const welcomeDeliveries = await db.select().from(deliveries);
    expect(welcomeDeliveries).toHaveLength(1);
    expect(welcomeDeliveries[0]).toMatchObject({
      channel: "telegram",
      status: "sent",
      recipient: "555001",
    });
    expect(welcomeDeliveries[0]?.campaignKey).toMatch(/^welcome:/);

    // Aynı bağlantı ikinci kez kullanılamaz.
    await handleTelegramUpdate(privateMessage(555001, `/start ${token}`), {
      db,
      outbound: fake.outbound,
      now,
    });
    expect(await db.select().from(subscriptions)).toHaveLength(1);
    expect(fake.telegrams).toHaveLength(2);
    expect(fake.telegrams[1]?.text).toContain("Bağlantı geçersiz");
  });

  it("süresi dolmuş bağlantıyı reddeder", async () => {
    const now = new Date("2027-01-15T10:00:00.000Z");
    const link = await createTelegramConnectLink({ prefix: "K" }, { db, now });
    if (!link.ok) throw new Error("bağlantı üretilemedi");
    const token = decodeURIComponent(link.url.split("?start=")[1] ?? "");

    await handleTelegramUpdate(
      privateMessage(555002, `/start ${token}`),
      { db, outbound: fake.outbound, now: new Date("2027-01-15T10:31:00.000Z") },
    );
    expect(await db.select().from(contacts)).toHaveLength(0);
    expect(fake.telegrams[0]?.text).toContain("süresi dolmuş");
  });

  it("geçersiz önekle bağlantı üretmez", async () => {
    const result = await createTelegramConnectLink({ prefix: "K 123" }, { db });
    expect(result.ok).toBe(false);
  });

  it("/aboneliklerim ve /dur komutları abonelik durumunu yansıtır", async () => {
    const now = new Date("2027-01-15T10:00:00.000Z");
    const link = await createTelegramConnectLink({ prefix: "K" }, { db, now });
    if (!link.ok) throw new Error("bağlantı üretilemedi");
    const token = decodeURIComponent(link.url.split("?start=")[1] ?? "");
    await handleTelegramUpdate(privateMessage(777, `/start ${token}`), {
      db,
      outbound: fake.outbound,
      now,
    });
    fake.telegrams.length = 0;

    await handleTelegramUpdate(privateMessage(777, "/aboneliklerim"), {
      db,
      outbound: fake.outbound,
      now: new Date("2027-07-20T10:00:00.000Z"),
    });
    expect(fake.telegrams[0]?.text).toContain("K: 2–10 Ağustos 2027 (yaklaşıyor)");

    await handleTelegramUpdate(privateMessage(777, "/dur"), {
      db,
      outbound: fake.outbound,
      now: new Date("2027-07-21T10:00:00.000Z"),
    });
    expect(fake.telegrams[1]?.text).toContain("durduruldu");
    expect((await db.select().from(contacts))[0]?.status).toBe("unsubscribed");
    expect((await db.select().from(subscriptions))[0]?.status).toBe("unsubscribed");

    await handleTelegramUpdate(privateMessage(777, "/aboneliklerim"), {
      db,
      outbound: fake.outbound,
      now,
    });
    expect(fake.telegrams[2]?.text).toBeTruthy();
    expect(fake.telegrams[2]?.text).not.toContain("Aktif abonelikleriniz");

    await handleTelegramUpdate(privateMessage(888, "/dur"), {
      db,
      outbound: fake.outbound,
      now,
    });
    expect(fake.telegrams[3]?.text).toContain("Zaten aktif");
  });

  it("grup sohbetlerine ve boş güncellemelere doğru yanıt verir", async () => {
    const handled = await handleTelegramUpdate(
      {
        update_id: 5,
        message: {
          text: "/start",
          chat: { id: -100123, type: "group" },
        },
      },
      { db, outbound: fake.outbound },
    );
    expect(handled.handled).toBe(true);
    expect(fake.telegrams[0]?.text).toContain("yalnızca bireysel");

    const empty = await handleTelegramUpdate({ update_id: 6 }, { db, outbound: fake.outbound });
    expect(empty.handled).toBe(false);

    await handleTelegramUpdate(privateMessage(999, "/start"), {
      db,
      outbound: fake.outbound,
    });
    expect(fake.telegrams[1]?.text).toContain("Komutlar");
  });
});
