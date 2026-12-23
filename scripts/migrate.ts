import "./env";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import {
  getDatabaseUrl,
  isPostgresUrl,
  resolvePgliteLocation,
} from "../src/lib/db/client";

const migrationsFolder = path.resolve(process.cwd(), "drizzle");

async function main(): Promise<void> {
  const url = getDatabaseUrl();
  if (isPostgresUrl(url)) {
    const sql = postgres(url as string, { max: 1, connect_timeout: 15 });
    try {
      await migratePostgres(drizzlePostgres(sql), { migrationsFolder });
      console.log("PostgreSQL veritabanına migrasyonlar uygulandı.");
    } finally {
      await sql.end({ timeout: 5 });
    }
    return;
  }

  const location = resolvePgliteLocation();
  if (location !== "memory://") {
    fs.mkdirSync(path.dirname(location), { recursive: true });
  }
  const client = new PGlite(location);
  try {
    await migratePglite(drizzlePglite(client), { migrationsFolder });
    console.log(`PGlite veritabanına migrasyonlar uygulandı (${location}).`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("Migrasyon başarısız:", error);
  process.exit(1);
});
