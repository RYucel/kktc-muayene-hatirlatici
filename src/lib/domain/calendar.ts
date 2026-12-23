import { addDays, APP_TIME_ZONE, formatWindow, isValidIsoDate } from "./dates";

export interface CalendarEventInput {
  prefix: string;
  /** Resmî pencerenin ilk günü (dahil), YYYY-MM-DD. */
  startDate: string;
  /** Resmî pencerenin son günü (dahil), YYYY-MM-DD. */
  endDate: string;
  /** Ör. "2026 – 2027" */
  periodLabel: string;
  revision: number;
  noticeTitle: string;
  sourceName: string;
  sourcePdfUrl: string;
  resultUrl: string;
}

export interface CalendarIcsOptions {
  /** Testlerde DTSTAMP ve geçmiş alarmları sabitlemek için. */
  now?: Date;
}

const GOOGLE_CALENDAR_RENDER_URL =
  "https://calendar.google.com/calendar/render";

function compactDate(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

export function calendarEventTitle(prefix: string): string {
  return `Muayene penceresi · ${prefix} plakası`;
}

export function calendarEventDescription(input: CalendarEventInput): string {
  return [
    `${input.prefix} harf önekiyle başlayan özel araçlar için resmî muayene penceresi: ${formatWindow(input.startDate, input.endDate)}.`,
    "",
    `Dönem: ${input.periodLabel}`,
    `Kaynak: ${input.noticeTitle} — ${input.sourceName}`,
    `Resmî duyuru: ${input.sourcePdfUrl}`,
    `Ayrıntılar: ${input.resultUrl}`,
    "",
    "Muayene Hatırlatıcı bağımsız bir bilgilendirme aracıdır; bağlayıcı olan resmî duyurudur.",
  ].join("\n");
}

export function buildGoogleCalendarUrl(input: CalendarEventInput): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: calendarEventTitle(input.prefix),
    // Google Takvim'de tüm gün etkinliğin bitiş tarihi hariçtir.
    dates: `${compactDate(input.startDate)}/${compactDate(addDays(input.endDate, 1))}`,
    details: calendarEventDescription(input),
    ctz: APP_TIME_ZONE,
  });
  return `${GOOGLE_CALENDAR_RENDER_URL}?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** RFC 5545: içerik satırları 75 okteti geçemez; UTF-8 karakteri bölünmez. */
function foldIcsLine(line: string, maxBytes = 75): string {
  const encoder = new TextEncoder();
  const segments: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (currentBytes + charBytes > maxBytes) {
      segments.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  segments.push(current);
  return segments.join("\r\n");
}

function icsUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/** Europe/Nicosia yerel saatini (varsayılan 09:00) UTC Date'e çevirir. */
function nicosiaLocalHourToUtc(isoDate: string, hour: number): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, 0, 0);
  let guess = target;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: APP_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));

    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    const localAsUtc = Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second"),
    );
    const diff = target - localAsUtc;
    if (diff === 0) break;
    guess += diff;
  }

  return new Date(guess);
}

interface CalendarReminder {
  date: string;
  description: string;
}

/** Hatırlatma aboneliğiyle aynı takvim: 14 gün önce, başlangıç günü, bitmeden 3 gün önce. */
function reminderAlarms(input: CalendarEventInput): CalendarReminder[] {
  return [
    {
      date: addDays(input.startDate, -14),
      description: `${input.prefix} plakalı aracınızın muayene penceresine 14 gün kaldı.`,
    },
    {
      date: input.startDate,
      description: `${input.prefix} plakalı aracınızın muayene penceresi bugün başladı.`,
    },
    {
      date: addDays(input.endDate, -3),
      description: `${input.prefix} plakalı aracınızın muayene penceresinin bitmesine 3 gün kaldı.`,
    },
  ];
}

export function buildCalendarIcs(
  input: CalendarEventInput,
  options: CalendarIcsOptions = {},
): string {
  if (!isValidIsoDate(input.startDate) || !isValidIsoDate(input.endDate)) {
    throw new Error("Takvim kaydı için geçersiz pencere tarihi.");
  }
  if (input.endDate < input.startDate) {
    throw new Error("Takvim kaydında bitiş tarihi başlangıçtan önce olamaz.");
  }

  const now = options.now ?? new Date();
  const title = calendarEventTitle(input.prefix);
  const description = calendarEventDescription(input);
  const uid = `muayene-${input.prefix.toLowerCase()}-${input.startDate}-${input.endDate}@kktc-muayene-hatirlatici`;

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Muayene Hatirlatici//KKTC Ozel Arac Muayene//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsUtcStamp(now)}`,
    `SEQUENCE:${Math.max(0, Math.trunc(input.revision))}`,
    `DTSTART;VALUE=DATE:${compactDate(input.startDate)}`,
    `DTEND;VALUE=DATE:${compactDate(addDays(input.endDate, 1))}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${input.resultUrl}`,
    "TRANSP:TRANSPARENT",
  ];

  for (const alarm of reminderAlarms(input)) {
    const triggerAt = nicosiaLocalHourToUtc(alarm.date, 9);
    if (triggerAt.getTime() <= now.getTime()) continue;
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(alarm.description)}`,
      `TRIGGER;VALUE=DATE-TIME:${icsUtcStamp(triggerAt)}`,
      "END:VALARM",
    );
  }

  lines.push("END:VEVENT", "END:VCALENDAR");

  return `${lines.map((line) => foldIcsLine(line)).join("\r\n")}\r\n`;
}
