export const APP_TIME_ZONE = "Europe/Nicosia";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Europe/Nicosia takvimine göre YYYY-MM-DD döndürür. */
export function toIsoDateInTimeZone(
  date: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Tarih hesaplanamadı.");
  }

  return `${year}-${month}-${day}`;
}

export function todayNicosia(now: Date = new Date()): string {
  return toIsoDateInTimeZone(now, APP_TIME_ZONE);
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseIsoDate(value: string): Date {
  if (!isValidIsoDate(value)) {
    throw new Error(`Geçersiz tarih: ${value}`);
  }
  return new Date(`${value}T00:00:00.000Z`);
}

export function addDays(date: string, days: number): string {
  const parsed = parseIsoDate(date);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

/** to - from; iki tarih arasındaki gün farkı. */
export function diffDays(from: string, to: string): number {
  const ms = parseIsoDate(to).getTime() - parseIsoDate(from).getTime();
  return Math.round(ms / 86_400_000);
}

function dateParts(value: string): { day: number; month: string; year: number } {
  const date = parseIsoDate(value);
  const day = date.getUTCDate();
  const month = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "UTC",
    month: "long",
  }).format(date);
  const year = date.getUTCFullYear();
  return { day, month, year };
}

export function formatLongDate(value: string): string {
  const { day, month, year } = dateParts(value);
  return `${day} ${month} ${year}`;
}

export function formatDayMonth(value: string): string {
  const { day, month } = dateParts(value);
  return `${day} ${month}`;
}

/** "2–10 Ağustos 2027", "30 Ağustos – 10 Eylül 2027", "28 Aralık 2026 – 6 Ocak 2027" */
export function formatWindow(start: string, end: string): string {
  const a = dateParts(start);
  const b = dateParts(end);

  if (a.year === b.year && a.month === b.month) {
    if (a.day === b.day) return `${a.day} ${a.month} ${a.year}`;
    return `${a.day}–${b.day} ${a.month} ${a.year}`;
  }

  if (a.year === b.year) {
    return `${a.day} ${a.month} – ${b.day} ${b.month} ${a.year}`;
  }

  return `${a.day} ${a.month} ${a.year} – ${b.day} ${b.month} ${b.year}`;
}

export function formatDateTimeNicosia(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: APP_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTimeUtc(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
