import "./env";
import { and, eq } from "drizzle-orm";
import { SEED_NOTICES, type SeedNotice } from "../src/lib/data/private-schedule";
import { closeDb, getDb } from "../src/lib/db/client";
import {
  notices,
  schedulePrefixes,
  scheduleWindows,
} from "../src/lib/db/schema";
import { validateNoticeInput } from "../src/lib/services/notice-service";

async function seedNotice(seed: SeedNotice, db: ReturnType<typeof getDb>) {
  const [existing] = await db
    .select({ id: notices.id })
    .from(notices)
    .where(
      and(
        eq(notices.periodKey, seed.periodKey),
        eq(notices.revision, seed.revision),
      ),
    )
    .limit(1);
  if (existing) {
    console.log(`• ${seed.periodKey} v${seed.revision} zaten var, atlandı.`);
    return;
  }

  const validation = validateNoticeInput({
    periodKey: seed.periodKey,
    title: seed.title,
    publishedOn: seed.publishedOn,
    sourceName: seed.sourceName,
    sourceUrl: seed.sourceUrl,
    sourcePdfUrl: seed.sourcePdfUrl,
    notes: seed.notes,
    windows: seed.windows,
  });
  if (!validation.ok) {
    throw new Error(`${seed.periodKey} verisi geçersiz: ${validation.errors.join(" | ")}`);
  }
  const value = validation.value;
  const publishedAt = seed.publishedAt ? new Date(seed.publishedAt) : new Date();

  await db.transaction(async (tx) => {
    const t = tx as unknown as ReturnType<typeof getDb>;
    const [notice] = await t
      .insert(notices)
      .values({
        periodKey: value.periodKey,
        revision: seed.revision,
        title: value.title,
        vehicleClass: "private",
        publishedOn: value.publishedOn,
        sourceName: value.sourceName,
        sourceUrl: value.sourceUrl,
        sourcePdfUrl: value.sourcePdfUrl,
        notes: value.notes,
        checksum: value.checksum,
        status: "published",
        publishedAt,
      })
      .returning({ id: notices.id });
    if (!notice) throw new Error("Duyuru kaydedilemedi.");

    for (let index = 0; index < value.windows.length; index += 1) {
      const window = value.windows[index];
      const [inserted] = await t
        .insert(scheduleWindows)
        .values({
          noticeId: notice.id,
          startDate: window.startDate,
          endDate: window.endDate,
          sortOrder: index,
        })
        .returning({ id: scheduleWindows.id });
      if (!inserted) throw new Error("Pencere kaydedilemedi.");
      await t.insert(schedulePrefixes).values(
        window.prefixes.map((prefix) => ({
          noticeId: notice.id,
          windowId: inserted.id,
          prefix,
        })),
      );
    }
  });

  const prefixCount = seed.windows.reduce(
    (sum, window) => sum + window.prefixes.length,
    0,
  );
  console.log(
    `✓ ${seed.periodKey} v${seed.revision} eklendi: ${seed.windows.length} pencere, ${prefixCount} önek.`,
  );
}

async function main(): Promise<void> {
  const db = getDb();
  try {
    for (const seed of SEED_NOTICES) {
      await seedNotice(seed, db);
    }
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Tohumlama başarısız:", error);
  process.exit(1);
});
