import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`SELECT 1`);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Sağlık kontrolü başarısız:", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
