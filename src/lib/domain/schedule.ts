import { diffDays } from "./dates";

export type WindowPhase = "upcoming" | "open" | "passed";
export type LookupState = "upcoming" | "open" | "passed" | "not_listed";

export interface ScheduleWindowView {
  windowId: number;
  noticeId: number;
  periodKey: string;
  revision: number;
  noticeTitle: string;
  sourceName: string;
  sourceUrl: string;
  sourcePdfUrl: string;
  publishedOn: string | null;
  startDate: string;
  endDate: string;
}

export interface LookupWindow extends ScheduleWindowView {
  phase: WindowPhase;
  daysUntilStart: number;
  daysUntilEnd: number;
}

export interface PrefixLookup {
  prefix: string;
  windows: LookupWindow[];
  open: LookupWindow | null;
  upcoming: LookupWindow | null;
  latestPassed: LookupWindow | null;
  primary: LookupWindow | null;
  state: LookupState;
}

export function getWindowPhase(
  startDate: string,
  endDate: string,
  today: string,
): WindowPhase {
  if (today < startDate) return "upcoming";
  if (today > endDate) return "passed";
  return "open";
}

export function toLookupWindow(
  window: ScheduleWindowView,
  today: string,
): LookupWindow {
  return {
    ...window,
    phase: getWindowPhase(window.startDate, window.endDate, today),
    daysUntilStart: diffDays(today, window.startDate),
    daysUntilEnd: diffDays(today, window.endDate),
  };
}

export function sortByStart<T extends { startDate: string; windowId: number }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const byDate = a.startDate.localeCompare(b.startDate);
    return byDate !== 0 ? byDate : a.windowId - b.windowId;
  });
}

/**
 * Bir önekin yayımlanmış pencereler içindeki durumunu hesaplar.
 * Öncelik: açık pencere > en yakın gelecek pencere > en son geçmiş pencere.
 */
export function summarizePrefixLookup(
  prefix: string,
  rawWindows: ScheduleWindowView[],
  today: string,
): PrefixLookup {
  const windows = sortByStart(rawWindows.map((item) => toLookupWindow(item, today)));

  const open = windows.find((item) => item.phase === "open") ?? null;
  const upcoming = windows.find((item) => item.phase === "upcoming") ?? null;
  const passed = windows.filter((item) => item.phase === "passed");
  const latestPassed = passed.length > 0 ? passed[passed.length - 1] : null;
  const primary = open ?? upcoming ?? latestPassed;
  const state: LookupState = primary ? primary.phase : "not_listed";

  return { prefix, windows, open, upcoming, latestPassed, primary, state };
}
