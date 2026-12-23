import { asc, desc, eq, inArray } from "drizzle-orm";
import { NOTICE_2026_2027 } from "@/lib/data/private-schedule";
import { getDb, type Db } from "@/lib/db/client";
import {
  notices,
  schedulePrefixes,
  scheduleWindows,
  type Notice,
} from "@/lib/db/schema";
import { todayNicosia } from "@/lib/domain/dates";
import {
  summarizePrefixLookup,
  type PrefixLookup,
  type ScheduleWindowView,
} from "@/lib/domain/schedule";

export interface PublishedSchedule {
  notices: Notice[];
  windows: ScheduleWindowView[];
  /** windowId -> önekler */
  prefixesByWindow: Map<number, string[]>;
  /** önek -> pencere kimlikleri */
  windowIdsByPrefix: Map<string, number[]>;
}

export async function getPublishedSchedule(
  db: Db = getDb(),
): Promise<PublishedSchedule> {
  const noticeRows = await db
    .select()
    .from(notices)
    .where(eq(notices.status, "published"))
    .orderBy(desc(notices.publishedAt), desc(notices.id));

  const empty: PublishedSchedule = {
    notices: [],
    windows: [],
    prefixesByWindow: new Map(),
    windowIdsByPrefix: new Map(),
  };
  if (noticeRows.length === 0) return empty;

  const noticeById = new Map(noticeRows.map((notice) => [notice.id, notice]));
  const noticeIds = noticeRows.map((notice) => notice.id);

  const windowRows = await db
    .select()
    .from(scheduleWindows)
    .where(inArray(scheduleWindows.noticeId, noticeIds))
    .orderBy(asc(scheduleWindows.startDate), asc(scheduleWindows.id));

  const prefixRows = await db
    .select()
    .from(schedulePrefixes)
    .where(inArray(schedulePrefixes.noticeId, noticeIds));

  const prefixesByWindow = new Map<number, string[]>();
  const windowIdsByPrefix = new Map<string, number[]>();
  for (const row of prefixRows) {
    const list = prefixesByWindow.get(row.windowId) ?? [];
    list.push(row.prefix);
    prefixesByWindow.set(row.windowId, list);

    const ids = windowIdsByPrefix.get(row.prefix) ?? [];
    ids.push(row.windowId);
    windowIdsByPrefix.set(row.prefix, ids);
  }

  const windows: ScheduleWindowView[] = windowRows.flatMap((window) => {
    const notice = noticeById.get(window.noticeId);
    if (!notice) return [];
    return [
      {
        windowId: window.id,
        noticeId: notice.id,
        periodKey: notice.periodKey,
        revision: notice.revision,
        noticeTitle: notice.title,
        sourceName: notice.sourceName,
        sourceUrl: notice.sourceUrl,
        sourcePdfUrl: notice.sourcePdfUrl,
        publishedOn: notice.publishedOn,
        startDate: window.startDate,
        endDate: window.endDate,
      },
    ];
  });

  return {
    notices: noticeRows,
    windows,
    prefixesByWindow,
    windowIdsByPrefix,
  };
}

export async function lookupPrefix(
  prefix: string,
  today: string = todayNicosia(),
  db: Db = getDb(),
): Promise<PrefixLookup> {
  const schedule = await getPublishedSchedule(db);
  const windowIds = new Set(schedule.windowIdsByPrefix.get(prefix) ?? []);
  const matched = schedule.windows.filter((window) =>
    windowIds.has(window.windowId),
  );
  return summarizePrefixLookup(prefix, matched, today);
}

export interface ScheduleStats {
  noticeCount: number;
  windowCount: number;
  prefixCount: number;
  activeNotice: Notice | null;
  earliestUpcoming: ScheduleWindowView | null;
  latestEnd: string | null;
}

export async function getScheduleStats(db: Db = getDb()): Promise<ScheduleStats> {
  const schedule = await getPublishedSchedule(db);
  const today = todayNicosia();
  const uniquePrefixes = new Set(schedule.windowIdsByPrefix.keys());
  const upcoming = schedule.windows
    .filter((window) => window.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const upcomingOrLatest = upcoming[0] ?? null;

  const activeNotice =
    schedule.notices.find((notice) => notice.periodKey === "2026-2027") ??
    schedule.notices[0] ??
    null;

  return {
    noticeCount: schedule.notices.length,
    windowCount: schedule.windows.length,
    prefixCount: uniquePrefixes.size,
    activeNotice,
    earliestUpcoming: upcomingOrLatest,
    latestEnd: schedule.windows.reduce<string | null>(
      (latest, window) =>
        latest === null || window.endDate > latest ? window.endDate : latest,
      null,
    ),
  };
}

export function getDefaultNoticeDraft() {
  return NOTICE_2026_2027;
}
