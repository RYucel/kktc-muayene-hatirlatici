import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Outbound, EmailMessage } from "@/lib/channels/types";
import type { SeedNotice } from "@/lib/data/private-schedule";
import type { Db } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { contacts, subscriptions } from "@/lib/db/schema";
import {
  createNoticeDraft,
  publishNotice,
} from "@/lib/services/notice-service";

export interface TestDb {
  db: Db;
  close: () => Promise<void>;
}

export async function createTestDb(): Promise<TestDb> {
  const client = new PGlite("memory://");
  const database = drizzle(client, { schema });
  await migrate(database, {
    migrationsFolder: path.resolve(process.cwd(), "drizzle"),
  });
  return {
    db: database as unknown as Db,
    close: async () => {
      await client.close();
    },
  };
}

export interface FakeOutbound {
  outbound: Outbound;
  emails: EmailMessage[];
  telegrams: Array<{ chatId: string; text: string }>;
  setFailEmail: (value: boolean) => void;
  setFailTelegram: (value: boolean) => void;
}

export function createFakeOutbound(): FakeOutbound {
  const emails: EmailMessage[] = [];
  const telegrams: Array<{ chatId: string; text: string }> = [];
  let failEmail = false;
  let failTelegram = false;

  return {
    emails,
    telegrams,
    setFailEmail: (value) => {
      failEmail = value;
    },
    setFailTelegram: (value) => {
      failTelegram = value;
    },
    outbound: {
      async sendEmail(message) {
        if (failEmail) throw new Error("Sahte e-posta hatası");
        emails.push(message);
        return { providerMessageId: `email-${emails.length}` };
      },
      async sendTelegram(chatId, text) {
        if (failTelegram) throw new Error("Sahte Telegram hatası");
        telegrams.push({ chatId, text });
        return { providerMessageId: `telegram-${telegrams.length}` };
      },
    },
  };
}

export async function publishSeedNotice(
  db: Db,
  seed: SeedNotice,
  now: Date,
  override?: Partial<SeedNotice>,
): Promise<number> {
  const merged = { ...seed, ...override };
  const created = await createNoticeDraft(
    {
      periodKey: merged.periodKey,
      title: merged.title,
      publishedOn: merged.publishedOn,
      sourceName: merged.sourceName,
      sourceUrl: merged.sourceUrl,
      sourcePdfUrl: merged.sourcePdfUrl,
      notes: merged.notes,
      windows: merged.windows,
    },
    db,
  );
  if (!created.ok) throw new Error(created.errors.join("; "));
  const published = await publishNotice(created.noticeId, db, now);
  if (!published.ok) throw new Error(published.errors.join("; "));
  return created.noticeId;
}

export async function addActiveSubscription(
  db: Db,
  input: {
    channel: "email" | "telegram";
    address: string;
    prefix: string;
    activatedAt: Date;
  },
) {
  const [contact] = await db
    .insert(contacts)
    .values({
      channel: input.channel,
      address: input.address,
      status: "active",
      verifiedAt: input.activatedAt,
      createdAt: input.activatedAt,
      updatedAt: input.activatedAt,
    })
    .returning();
  if (!contact) throw new Error("Test iletişim kaydı oluşturulamadı.");

  const [subscription] = await db
    .insert(subscriptions)
    .values({
      contactId: contact.id,
      prefix: input.prefix,
      vehicleClass: "private",
      status: "active",
      createdAt: input.activatedAt,
      activatedAt: input.activatedAt,
      updatedAt: input.activatedAt,
    })
    .returning();
  if (!subscription) throw new Error("Test aboneliği oluşturulamadı.");

  return { contact, subscription };
}
