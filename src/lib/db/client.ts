import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * PGlite ve postgres-js aynı Drizzle şemasını ve sorgu API'sini paylaşır.
 * Sorgu sonuçları şema üzerinden tiplenir; sürücüye özel sonuç tipi kullanılmaz.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<any, typeof schema>;

interface DbState {
  db: Db;
  kind: "postgres" | "pglite";
  close: () => Promise<void>;
}

const GLOBAL_KEY = "__muayene_db_state__";

function store(): Record<string, DbState | undefined> {
  return globalThis as unknown as Record<string, DbState | undefined>;
}

export function getDatabaseUrl(): string | null {
  const raw = process.env.DATABASE_URL?.trim();
  return raw ? raw : null;
}

export function isPostgresUrl(url: string | null): boolean {
  return Boolean(url && /^postgres(ql)?:\/\//.test(url));
}

export function resolvePgliteLocation(): string {
  const url = getDatabaseUrl();
  if (url?.startsWith("pglite://")) {
    const rest = url.slice("pglite://".length);
    if (rest === "memory" || rest === "memory://") return "memory://";
    // PGlite yalnızca geliştirme/test içindir; üretimde PostgreSQL kullanılır.
    // turbopackIgnore: derleme çıktısına tüm projeyi dahil etmesini engeller.
    return path.resolve(/* turbopackIgnore: true */ process.cwd(), rest || ".data/pglite");
  }
  return path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "pglite");
}

export function getDb(): Db {
  const existing = store()[GLOBAL_KEY];
  if (existing) return existing.db;

  const url = getDatabaseUrl();
  let state: DbState;

  if (!isPostgresUrl(url) && process.env.NODE_ENV === "production") {
    throw new Error(
      "Üretimde DATABASE_URL (PostgreSQL) zorunludur. Yerel PGlite yalnızca geliştirme ve test içindir.",
    );
  }

  if (isPostgresUrl(url)) {
    const sql = postgres(url as string, {
      max: 1,
      prepare: false,
      idle_timeout: 20,
      connect_timeout: 10,
    });
    state = {
      db: drizzlePostgres(sql, { schema }) as unknown as Db,
      kind: "postgres",
      close: async () => {
        await sql.end({ timeout: 5 });
      },
    };
  } else {
    const location = resolvePgliteLocation();
    if (location !== "memory://") {
      fs.mkdirSync(path.dirname(location), { recursive: true });
    }
    const client = new PGlite(location);
    state = {
      db: drizzlePglite(client, { schema }) as unknown as Db,
      kind: "pglite",
      close: async () => {
        await client.close();
      },
    };
  }

  store()[GLOBAL_KEY] = state;
  return state.db;
}

export async function closeDb(): Promise<void> {
  const existing = store()[GLOBAL_KEY];
  if (!existing) return;
  store()[GLOBAL_KEY] = undefined;
  await existing.close();
}
