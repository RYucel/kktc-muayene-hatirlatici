import "./env";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db/client";

/** Yalnızca geliştirme/test: tüm verileri siler. */
async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("db:reset üretim ortamında çalıştırılamaz.");
  }
  const db = getDb();
  try {
    await db.execute(sql`
      TRUNCATE TABLE
        deliveries,
        consent_events,
        telegram_connect_tokens,
        subscriptions,
        contacts,
        schedule_prefixes,
        schedule_windows,
        notices
      RESTART IDENTITY CASCADE
    `);
    console.log("Tüm tablolar temizlendi.");
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Sıfırlama başarısız:", error);
  process.exit(1);
});
