import { and, count, desc, eq, gte } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import {
  contacts,
  deliveries,
  notices,
  schedulePrefixes,
  scheduleWindows,
  subscriptions,
  type Delivery,
  type DeliveryStatus,
} from "@/lib/db/schema";
import { todayNicosia } from "@/lib/domain/dates";
import { getWindowPhase } from "@/lib/domain/schedule";
import { getPublishedSchedule } from "./schedule-repository";

export interface UpcomingWindow {
  windowId: number;
  periodKey: string;
  startDate: string;
  endDate: string;
  prefixCount: number;
  prefixPreview: string[];
  phase: "upcoming" | "open";
}

export interface AdminStats {
  noticeCount: number;
  publishedNoticeCount: number;
  windowCount: number;
  prefixCount: number;
  activeContactCount: number;
  pendingContactCount: number;
  activeSubscriptionCount: number;
  pendingSubscriptionCount: number;
  deliveriesByStatus: Record<DeliveryStatus, number>;
  totalDeliveries: number;
  recentDeliveries: Delivery[];
  upcomingWindows: UpcomingWindow[];
  today: string;
}

export async function getAdminStats(db: Db = getDb()): Promise<AdminStats> {
  const today = todayNicosia();

  const [
    noticeCountRow,
    publishedNoticeRow,
    windowCountRow,
    prefixCountRow,
    activeContactRow,
    pendingContactRow,
    activeSubRow,
    pendingSubRow,
  ] = await Promise.all([
    db.select({ value: count() }).from(notices),
    db
      .select({ value: count() })
      .from(notices)
      .where(eq(notices.status, "published")),
    db.select({ value: count() }).from(scheduleWindows),
    db.select({ value: count() }).from(schedulePrefixes),
    db
      .select({ value: count() })
      .from(contacts)
      .where(eq(contacts.status, "active")),
    db
      .select({ value: count() })
      .from(contacts)
      .where(eq(contacts.status, "pending")),
    db
      .select({ value: count() })
      .from(subscriptions)
      .where(eq(subscriptions.status, "active")),
    db
      .select({ value: count() })
      .from(subscriptions)
      .where(eq(subscriptions.status, "pending")),
  ]);

  const statusRows = await db
    .select({ status: deliveries.status, value: count() })
    .from(deliveries)
    .groupBy(deliveries.status);
  const deliveriesByStatus: Record<DeliveryStatus, number> = {
    queued: 0,
    sent: 0,
    failed: 0,
  };
  for (const row of statusRows) {
    deliveriesByStatus[row.status] = Number(row.value);
  }

  const recentDeliveries = await db
    .select()
    .from(deliveries)
    .orderBy(desc(deliveries.createdAt), desc(deliveries.id))
    .limit(8);

  const schedule = await getPublishedSchedule(db);
  const upcomingWindows: UpcomingWindow[] = schedule.windows
    .filter((window) => window.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 10)
    .map((window) => {
      const prefixes = schedule.prefixesByWindow.get(window.windowId) ?? [];
      return {
        windowId: window.windowId,
        periodKey: window.periodKey,
        startDate: window.startDate,
        endDate: window.endDate,
        prefixCount: prefixes.length,
        prefixPreview: [...prefixes].sort().slice(0, 10),
        phase: getWindowPhase(window.startDate, window.endDate, today) as
          | "upcoming"
          | "open",
      };
    });

  return {
    noticeCount: Number(noticeCountRow[0]?.value ?? 0),
    publishedNoticeCount: Number(publishedNoticeRow[0]?.value ?? 0),
    windowCount: Number(windowCountRow[0]?.value ?? 0),
    prefixCount: Number(prefixCountRow[0]?.value ?? 0),
    activeContactCount: Number(activeContactRow[0]?.value ?? 0),
    pendingContactCount: Number(pendingContactRow[0]?.value ?? 0),
    activeSubscriptionCount: Number(activeSubRow[0]?.value ?? 0),
    pendingSubscriptionCount: Number(pendingSubRow[0]?.value ?? 0),
    deliveriesByStatus,
    totalDeliveries: Object.values(deliveriesByStatus).reduce(
      (sum, value) => sum + value,
      0,
    ),
    recentDeliveries,
    upcomingWindows,
    today,
  };
}

export async function listDeliveries(
  options: { status?: DeliveryStatus | null; limit?: number } = {},
  db: Db = getDb(),
): Promise<Delivery[]> {
  const limit = options.limit ?? 100;
  const base = db.select().from(deliveries);
  if (options.status) {
    return base
      .where(eq(deliveries.status, options.status))
      .orderBy(desc(deliveries.createdAt), desc(deliveries.id))
      .limit(limit);
  }
  return base
    .orderBy(desc(deliveries.createdAt), desc(deliveries.id))
    .limit(limit);
}

export async function getDeliveryStatusCounts(
  db: Db = getDb(),
): Promise<Record<DeliveryStatus, number>> {
  const rows = await db
    .select({ status: deliveries.status, value: count() })
    .from(deliveries)
    .groupBy(deliveries.status);
  const result: Record<DeliveryStatus, number> = {
    queued: 0,
    sent: 0,
    failed: 0,
  };
  for (const row of rows) result[row.status] = Number(row.value);
  return result;
}

/** Son 24 saatte gönderilmiş hatırlatma sayısı (panel özeti için). */
export async function getRecentSentCount(db: Db = getDb()): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ value: count() })
    .from(deliveries)
    .where(and(eq(deliveries.status, "sent"), gte(deliveries.sentAt, since)));
  return Number(row?.value ?? 0);
}
