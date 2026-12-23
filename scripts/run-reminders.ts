import "./env";
import { closeDb } from "../src/lib/db/client";
import { runReminders } from "../src/lib/services/reminder-service";

/**
 * Günlük hatırlatma işini yerelde elle çalıştırır.
 * Örnek: pnpm tsx scripts/run-reminders.ts --date=2027-07-19
 */
async function main(): Promise<void> {
  const dateArg = process.argv.find((arg) => arg.startsWith("--date="));
  const today = dateArg ? dateArg.slice("--date=".length) : undefined;

  try {
    const summary = await runReminders({ today });
    console.log(
      JSON.stringify(
        {
          today: summary.today,
          subscriptionsChecked: summary.subscriptionsChecked,
          candidates: summary.candidates,
          sent: summary.sent,
          failed: summary.failed,
          skipped: summary.skipped,
        },
        null,
        2,
      ),
    );
    for (const detail of summary.details) {
      console.log(
        `  [${detail.result}] ${detail.channel} ${detail.prefix} ${detail.kind} (${detail.campaignKey})${detail.error ? ` — ${detail.error}` : ""}`,
      );
    }
  } finally {
    await closeDb();
  }
}

main().catch((error) => {
  console.error("Hatırlatma işi başarısız:", error);
  process.exit(1);
});
