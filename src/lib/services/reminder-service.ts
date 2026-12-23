import { and, eq } from "drizzle-orm";
import { defaultOutbound } from "@/lib/channels/senders";
import {
  buildReminderEmail,
  buildTelegramReminderText,
  escapeHtml,
  formatPeriodLabel,
  type EmailLinks,
  type ReminderKind,
} from "@/lib/channels/templates";
import type { EmailMessage, Outbound } from "@/lib/channels/types";
import { getDb, type Db } from "@/lib/db/client";
import {
  contacts,
  deliveries,
  notices,
  schedulePrefixes,
  scheduleWindows,
  subscriptions,
  type Contact,
  type ContactChannel,
  type Notice,
  type ScheduleWindow,
  type Subscription,
} from "@/lib/db/schema";
import { addDays, toIsoDateInTimeZone } from "@/lib/domain/dates";
import {
  manageUrl,
  unsubscribeOneClickUrl,
  unsubscribePageUrl,
} from "@/lib/security/links";

export interface ReminderRunOptions {
  db?: Db;
  outbound?: Outbound;
  now?: Date;
  /** Testlerde belirli bir günü değerlendirmek için (YYYY-MM-DD). */
  today?: string;
}

export interface ReminderRunDetail {
  subscriptionId: number;
  prefix: string;
  channel: ContactChannel;
  kind: ReminderKind;
  campaignKey: string;
  result: "sent" | "failed" | "skipped";
  error?: string;
}

export interface ReminderRunSummary {
  today: string;
  subscriptionsChecked: number;
  candidates: number;
  sent: number;
  failed: number;
  skipped: number;
  details: ReminderRunDetail[];
}

interface Candidate {
  kind: ReminderKind;
  notice: Notice;
  window: ScheduleWindow;
  isRevisionUpdate: boolean;
  campaignKey: string;
}

interface ScheduleIndex {
  publishedNotices: Notice[];
  /** noticeId -> (prefix -> window) */
  prefixWindowByNotice: Map<number, Map<string, ScheduleWindow>>;
  /** noticeId -> önceki yayımlanmış sürümün (prefix -> window) haritası */
  previousPrefixWindowByNotice: Map<number, Map<string, ScheduleWindow>>;
}

async function buildScheduleIndex(db: Db): Promise<ScheduleIndex> {
  const noticeRows = await db.select().from(notices);
  const windowRows = await db.select().from(scheduleWindows);
  const prefixRows = await db.select().from(schedulePrefixes);

  const windowById = new Map(windowRows.map((window) => [window.id, window]));
  const prefixWindowByNotice = new Map<number, Map<string, ScheduleWindow>>();
  for (const row of prefixRows) {
    const window = windowById.get(row.windowId);
    if (!window) continue;
    let map = prefixWindowByNotice.get(row.noticeId);
    if (!map) {
      map = new Map();
      prefixWindowByNotice.set(row.noticeId, map);
    }
    map.set(row.prefix, window);
  }

  const publishedNotices = noticeRows.filter(
    (notice) => notice.status === "published",
  );

  const previousPrefixWindowByNotice = new Map<
    number,
    Map<string, ScheduleWindow>
  >();
  for (const notice of publishedNotices) {
    const previous = noticeRows
      .filter(
        (candidate) =>
          candidate.periodKey === notice.periodKey &&
          candidate.revision < notice.revision &&
          candidate.status !== "draft",
      )
      .sort((a, b) => b.revision - a.revision)[0];
    if (!previous) continue;
    const map = prefixWindowByNotice.get(previous.id);
    if (map) previousPrefixWindowByNotice.set(notice.id, map);
  }

  return {
    publishedNotices,
    prefixWindowByNotice,
    previousPrefixWindowByNotice,
  };
}

function collectCandidates(
  index: ScheduleIndex,
  subscription: Subscription,
  today: string,
  deliveredKeys: Set<string>,
): Candidate[] {
  const candidates: Candidate[] = [];
  const activatedAt = subscription.activatedAt ?? subscription.createdAt;
  const activatedDate = toIsoDateInTimeZone(activatedAt);
  // Aynı gün etkinleştirilen abonelikler karşılama mesajını alır; o günün
  // zamanlanmış hatırlatması tekrar gönderilmez.
  const scheduledAllowed = activatedDate < today;
  const alreadyDelivered = (campaignKey: string) =>
    deliveredKeys.has(`${subscription.id}:${campaignKey}`);

  for (const notice of index.publishedNotices) {
    const currentMap = index.prefixWindowByNotice.get(notice.id);
    if (!currentMap) continue;
    const previousMap = index.previousPrefixWindowByNotice.get(notice.id);
    const window = currentMap.get(subscription.prefix);
    const previousWindow = previousMap?.get(subscription.prefix);

    const joinedAfterPublish = Boolean(
      notice.publishedAt &&
        subscription.activatedAt &&
        subscription.activatedAt.getTime() >= notice.publishedAt.getTime(),
    );

    if (window) {
      // 1) Yeni duyuru veya düzeltme bildirimi (daha önce gönderilmediyse)
      if (!joinedAfterPublish && window.endDate >= today) {
        const announceKey = `announce:${notice.id}:${window.id}`;
        if (alreadyDelivered(announceKey)) {
          // Bu pencere için duyuru/düzeltme bildirimi zaten işlenmiş; tekrar aday üretme.
        } else if (!previousMap) {
          candidates.push({
            kind: "announce",
            notice,
            window,
            isRevisionUpdate: false,
            campaignKey: announceKey,
          });
        } else if (
          !previousWindow ||
          previousWindow.startDate !== window.startDate ||
          previousWindow.endDate !== window.endDate
        ) {
          candidates.push({
            kind: "announce",
            notice,
            window,
            isRevisionUpdate: true,
            campaignKey: announceKey,
          });
        }
      }

      // 2) Zamanlanmış hatırlatmalar: T-14, pencere başlangıcı, bitişten 3 gün önce
      if (scheduledAllowed) {
        const kinds: ReminderKind[] = [];
        if (today === addDays(window.startDate, -14)) kinds.push("start-14");
        if (today === window.startDate) kinds.push("open");
        if (
          today === addDays(window.endDate, -3) &&
          !kinds.includes("open")
        ) {
          kinds.push("last-days");
        }
        for (const kind of kinds) {
          const campaignKey = `${kind}:${notice.id}:${window.id}`;
          if (alreadyDelivered(campaignKey)) continue;
          candidates.push({
            kind,
            notice,
            window,
            isRevisionUpdate: false,
            campaignKey,
          });
        }
      }
    } else if (previousMap && previousWindow) {
      // 3) Düzeltilmiş duyuruda önek artık listede değil
      const removedKey = `removed:${notice.id}`;
      if (
        !joinedAfterPublish &&
        previousWindow.endDate >= today &&
        !alreadyDelivered(removedKey)
      ) {
        candidates.push({
          kind: "removed",
          notice,
          window: previousWindow,
          isRevisionUpdate: true,
          campaignKey: removedKey,
        });
      }
    }
  }

  // Aynı pencerenin duyurusu bugün gönderiliyorsa zamanlanmış hatırlatmayı atla.
  const announcedKeys = new Set(
    candidates
      .filter((candidate) => candidate.kind === "announce")
      .map((candidate) => `${candidate.notice.id}:${candidate.window.id}`),
  );
  return candidates.filter(
    (candidate) =>
      candidate.kind === "announce" ||
      candidate.kind === "removed" ||
      !announcedKeys.has(`${candidate.notice.id}:${candidate.window.id}`),
  );
}

function emailLinksFor(contactId: number): EmailLinks {
  return {
    manageUrl: manageUrl(contactId),
    unsubscribeUrl: unsubscribePageUrl(contactId),
    unsubscribeOneClickUrl: unsubscribeOneClickUrl(contactId),
  };
}

async function sendCandidate(
  db: Db,
  outbound: Outbound,
  subscription: Subscription,
  contact: Contact,
  candidate: Candidate,
  today: string,
  now: Date,
): Promise<{ result: "sent" | "failed" | "skipped"; error?: string }> {
  const channel = contact.channel;
  const periodLabel = formatPeriodLabel(candidate.notice.periodKey);
  const links = emailLinksFor(contact.id);

  let subject: string | null = null;
  let body: string;
  let html: string | null = null;
  let emailMessage: EmailMessage | null = null;

  if (channel === "email") {
    const message = buildReminderEmail({
      kind: candidate.kind,
      prefix: subscription.prefix,
      periodLabel,
      windowStart: candidate.window.startDate,
      windowEnd: candidate.window.endDate,
      isRevisionUpdate: candidate.isRevisionUpdate,
      today,
      sourceName: candidate.notice.sourceName,
      sourcePdfUrl: candidate.notice.sourcePdfUrl,
      links,
    });
    message.to = contact.address;
    subject = message.subject;
    body = message.text;
    html = message.html;
    emailMessage = message;
  } else {
    body = buildTelegramReminderText({
      kind: candidate.kind,
      prefix: subscription.prefix,
      periodLabel,
      windowStart: candidate.window.startDate,
      windowEnd: candidate.window.endDate,
      today,
      isRevisionUpdate: candidate.isRevisionUpdate,
      sourcePdfUrl: candidate.notice.sourcePdfUrl,
      manageUrl: links.manageUrl,
    });
  }

  // Tekillik: aynı abonelik + kanal + kampanya anahtarı ikinci kez kaydedilmez.
  const [inserted] = await db
    .insert(deliveries)
    .values({
      contactId: contact.id,
      subscriptionId: subscription.id,
      noticeId: candidate.notice.id,
      windowId: candidate.window.id,
      channel,
      campaignKey: candidate.campaignKey,
      recipient: contact.address,
      subject,
      body,
      html,
      status: "queued",
    })
    .onConflictDoNothing({
      target: [
        deliveries.subscriptionId,
        deliveries.channel,
        deliveries.campaignKey,
      ],
    })
    .returning({ id: deliveries.id });

  if (!inserted) return { result: "skipped" };

  try {
    const result =
      channel === "email"
        ? await outbound.sendEmail(emailMessage as EmailMessage)
        : await outbound.sendTelegram(contact.address, body);
    await db
      .update(deliveries)
      .set({
        status: "sent",
        providerMessageId: result.providerMessageId,
        sentAt: now,
        updatedAt: now,
        attempts: 1,
        error: null,
      })
      .where(eq(deliveries.id, inserted.id));
    return { result: "sent" };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Bilinmeyen gönderim hatası";
    await db
      .update(deliveries)
      .set({
        status: "failed",
        error: message.slice(0, 500),
        attempts: 1,
        updatedAt: now,
      })
      .where(eq(deliveries.id, inserted.id));
    return { result: "failed", error: message };
  }
}

/**
 * Günlük hatırlatma işi. Bugünün (Europe/Nicosia) tarihine göre:
 * - yeni duyuru / düzeltme bildirimleri,
 * - T-14, pencere başlangıcı ve bitişten 3 gün önce hatırlatmaları
 * üretir ve gönderir. Aynı mesaj ikinci kez gönderilmez.
 */
export async function runReminders(
  options: ReminderRunOptions = {},
): Promise<ReminderRunSummary> {
  const db = options.db ?? getDb();
  const outbound = options.outbound ?? defaultOutbound;
  const now = options.now ?? new Date();
  const today = options.today ?? toIsoDateInTimeZone(now);

  const index = await buildScheduleIndex(db);
  const rows = await db
    .select({ subscription: subscriptions, contact: contacts })
    .from(subscriptions)
    .innerJoin(contacts, eq(subscriptions.contactId, contacts.id))
    .where(
      and(
        eq(subscriptions.status, "active"),
        eq(contacts.status, "active"),
      ),
    );

  const summary: ReminderRunSummary = {
    today,
    subscriptionsChecked: rows.length,
    candidates: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    details: [],
  };

  // Daha önce oluşturulmuş (gönderilmiş, başarısız ya da kuyrukta) mesajlar
  // aday üretiminde hesaba katılır; başarısızlar yalnızca yönetici tarafından
  // yeniden denenir. Veritabanındaki tekil indeks eşzamanlı çalışmalara karşı
  // ikinci bir güvencedir.
  const existingDeliveries = await db
    .select({
      subscriptionId: deliveries.subscriptionId,
      campaignKey: deliveries.campaignKey,
    })
    .from(deliveries);
  const deliveredKeys = new Set<string>();
  for (const row of existingDeliveries) {
    if (row.subscriptionId === null) continue;
    deliveredKeys.add(`${row.subscriptionId}:${row.campaignKey}`);
  }

  for (const row of rows) {
    const candidates = collectCandidates(
      index,
      row.subscription,
      today,
      deliveredKeys,
    );
    for (const candidate of candidates) {
      summary.candidates += 1;
      const outcome = await sendCandidate(
        db,
        outbound,
        row.subscription,
        row.contact,
        candidate,
        today,
        now,
      );
      summary[outcome.result] += 1;
      if (summary.details.length < 500) {
        summary.details.push({
          subscriptionId: row.subscription.id,
          prefix: row.subscription.prefix,
          channel: row.contact.channel,
          kind: candidate.kind,
          campaignKey: candidate.campaignKey,
          result: outcome.result,
          error: outcome.error,
        });
      }
    }
  }

  return summary;
}

/** Başarısız bir mesajı kayıtlı içeriğiyle yeniden gönderir. */
export async function retryDelivery(
  deliveryId: number,
  options: Pick<ReminderRunOptions, "db" | "outbound" | "now"> = {},
): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = options.db ?? getDb();
  const outbound = options.outbound ?? defaultOutbound;
  const now = options.now ?? new Date();

  const [delivery] = await db
    .select()
    .from(deliveries)
    .where(eq(deliveries.id, deliveryId))
    .limit(1);
  if (!delivery) return { ok: false, error: "Mesaj kaydı bulunamadı." };
  if (delivery.status !== "failed") {
    return { ok: false, error: "Yalnızca başarısız mesajlar yeniden gönderilebilir." };
  }

  try {
    let providerMessageId: string | null = null;
    if (delivery.channel === "email") {
      const links =
        delivery.contactId !== null ? emailLinksFor(delivery.contactId) : null;
      const result = await outbound.sendEmail({
        to: delivery.recipient,
        subject: delivery.subject ?? "Muayene Hatırlatıcı",
        html:
          delivery.html ??
          `<p>${escapeHtml(delivery.body ?? "").replaceAll("\n", "<br />")}</p>`,
        text: delivery.body ?? "",
        unsubscribeUrl: links?.unsubscribeUrl,
        unsubscribeOneClickUrl: links?.unsubscribeOneClickUrl,
      });
      providerMessageId = result.providerMessageId;
    } else {
      const result = await outbound.sendTelegram(
        delivery.recipient,
        delivery.body ?? "",
      );
      providerMessageId = result.providerMessageId;
    }

    await db
      .update(deliveries)
      .set({
        status: "sent",
        providerMessageId,
        sentAt: now,
        updatedAt: now,
        attempts: delivery.attempts + 1,
        error: null,
      })
      .where(eq(deliveries.id, deliveryId));
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Bilinmeyen gönderim hatası";
    await db
      .update(deliveries)
      .set({
        status: "failed",
        error: message.slice(0, 500),
        attempts: delivery.attempts + 1,
        updatedAt: now,
      })
      .where(eq(deliveries.id, deliveryId));
    return { ok: false, error: message };
  }
}
