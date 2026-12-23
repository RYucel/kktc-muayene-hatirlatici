import { buildCalendarIcs, type CalendarEventInput } from "@/lib/domain/calendar";
import { todayNicosia } from "@/lib/domain/dates";
import { normalizePrefixParam } from "@/lib/domain/plate";
import { resultUrl } from "@/lib/security/links";
import { lookupPrefix } from "@/lib/services/schedule-repository";

export const dynamic = "force-dynamic";

const TEXT_HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "no-store",
};

/**
 * Önekin güncel muayene penceresini tek etkinliklik .ics dosyası olarak indirir.
 * Apple Calendar, Samsung Calendar ve Google Takvim içe aktarma ile uyumludur.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ prefix: string }> },
) {
  const { prefix: rawPrefix } = await context.params;
  const prefix = normalizePrefixParam(rawPrefix);
  if (!prefix) {
    return new Response("Geçersiz plaka öneki.", {
      status: 404,
      headers: TEXT_HEADERS,
    });
  }

  const today = todayNicosia();
  const lookup = await lookupPrefix(prefix, today);
  const primary = lookup.primary;

  if (!primary || primary.phase === "passed") {
    return new Response(
      "Bu önek için takvime eklenecek güncel bir muayene penceresi bulunmuyor.",
      { status: 404, headers: TEXT_HEADERS },
    );
  }

  const input: CalendarEventInput = {
    prefix,
    startDate: primary.startDate,
    endDate: primary.endDate,
    periodLabel: primary.periodKey.replace("-", " – "),
    revision: primary.revision,
    noticeTitle: primary.noticeTitle,
    sourceName: primary.sourceName,
    sourcePdfUrl: primary.sourcePdfUrl,
    resultUrl: resultUrl(prefix),
  };

  const ics = buildCalendarIcs(input);

  return new Response(ics, {
    status: 200,
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="muayene-${prefix}.ics"`,
      "cache-control": "no-store",
    },
  });
}
