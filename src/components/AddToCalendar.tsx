import { CalendarPlus, ExternalLink, Smartphone } from "lucide-react";
import { buildGoogleCalendarUrl, type CalendarEventInput } from "@/lib/domain/calendar";
import type { LookupWindow } from "@/lib/domain/schedule";
import { resultUrl } from "@/lib/security/links";
import { btnSecondary } from "@/lib/ui";

interface AddToCalendarProps {
  prefix: string;
  window: LookupWindow;
}

export function AddToCalendar({ prefix, window }: AddToCalendarProps) {
  const input: CalendarEventInput = {
    prefix,
    startDate: window.startDate,
    endDate: window.endDate,
    periodLabel: window.periodKey.replace("-", " – "),
    revision: window.revision,
    noticeTitle: window.noticeTitle,
    sourceName: window.sourceName,
    sourcePdfUrl: window.sourcePdfUrl,
    resultUrl: resultUrl(prefix),
  };
  const googleCalendarUrl = buildGoogleCalendarUrl(input);

  return (
    <section
      aria-labelledby="calendar-heading"
      className="mt-6 rounded-xl border border-line bg-paper/50 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-soft text-teal">
          <CalendarPlus className="size-4.5" aria-hidden />
        </span>
        <div>
          <h3
            id="calendar-heading"
            className="font-display text-lg leading-tight text-ink"
          >
            Takviminize ekleyin
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Muayene pencereniz tüm gün süren bir etkinlik olarak telefonunuzun
            takvimine eklenir; hesap veya e-posta doğrulaması gerekmez. Duyuru
            düzeltilirse kaydı yeniden eklemeniz yeterlidir.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <a
          href={googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btnSecondary} w-full sm:w-auto`}
        >
          <CalendarPlus className="size-4" aria-hidden />
          Google Takvim&apos;e ekle
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
        <a
          href={`/takvim/${encodeURIComponent(prefix)}`}
          download={`muayene-${prefix}.ics`}
          className={`${btnSecondary} w-full sm:w-auto`}
        >
          <Smartphone className="size-4" aria-hidden />
          Apple / telefon takvimi (.ics)
        </a>
      </div>
    </section>
  );
}
