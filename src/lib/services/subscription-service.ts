import { and, desc, eq, gte, like } from "drizzle-orm";
import { defaultOutbound } from "@/lib/channels/senders";
import {
  buildTelegramWelcomeText,
  buildVerifyEmail,
  buildWelcomeEmail,
  formatPeriodLabel,
  type EmailLinks,
  type WelcomeWindow,
} from "@/lib/channels/templates";
import type { Outbound } from "@/lib/channels/types";
import { getDb, type Db } from "@/lib/db/client";
import {
  consentEvents,
  contacts,
  deliveries,
  subscriptions,
  telegramConnectTokens,
  type Contact,
  type ContactChannel,
  type Subscription,
} from "@/lib/db/schema";
import { toIsoDateInTimeZone } from "@/lib/domain/dates";
import { normalizePrefixParam } from "@/lib/domain/plate";
import type { PrefixLookup } from "@/lib/domain/schedule";
import {
  createOpaqueToken,
  hashOpaqueToken,
  verifyToken,
  type ContactTokenPurpose,
} from "@/lib/security/tokens";
import {
  emailVerifyUrl,
  manageUrl,
  unsubscribeOneClickUrl,
  unsubscribePageUrl,
} from "@/lib/security/links";
import { lookupPrefix } from "./schedule-repository";

export type ServiceErrorCode =
  | "validation"
  | "rate_limit"
  | "provider"
  | "not_found"
  | "conflict";

export class ServiceError extends Error {
  code: ServiceErrorCode;

  constructor(code: ServiceErrorCode, message: string) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
  }
}

export interface ServiceOptions {
  db?: Db;
  outbound?: Outbound;
  now?: Date;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (value.length > 254 || !EMAIL_RE.test(value)) return null;
  return value;
}

function emailLinks(contactId: number): EmailLinks {
  return {
    manageUrl: manageUrl(contactId),
    unsubscribeUrl: unsubscribePageUrl(contactId),
    unsubscribeOneClickUrl: unsubscribeOneClickUrl(contactId),
  };
}

export function welcomeWindowFromLookup(
  lookup: PrefixLookup,
): WelcomeWindow | null {
  const primary = lookup.primary;
  if (!primary) return null;
  return {
    phase: primary.phase,
    startDate: primary.startDate,
    endDate: primary.endDate,
    periodLabel: formatPeriodLabel(primary.periodKey),
    sourcePdfUrl: primary.sourcePdfUrl,
  };
}

async function logConsent(
  db: Db,
  input: {
    contactId?: number | null;
    subscriptionId?: number | null;
    action: string;
    details?: Record<string, unknown>;
  },
): Promise<void> {
  await db.insert(consentEvents).values({
    contactId: input.contactId ?? null,
    subscriptionId: input.subscriptionId ?? null,
    action: input.action,
    details: input.details ?? null,
  });
}

interface DeliveryDraft {
  contactId: number;
  subscriptionId: number;
  channel: ContactChannel;
  campaignKey: string;
  recipient: string;
  subject: string | null;
  body: string;
  html?: string | null;
  noticeId?: number | null;
  windowId?: number | null;
}

async function createDelivery(db: Db, draft: DeliveryDraft): Promise<number> {
  const [row] = await db
    .insert(deliveries)
    .values({
      contactId: draft.contactId,
      subscriptionId: draft.subscriptionId,
      noticeId: draft.noticeId ?? null,
      windowId: draft.windowId ?? null,
      channel: draft.channel,
      campaignKey: draft.campaignKey,
      recipient: draft.recipient,
      subject: draft.subject,
      body: draft.body,
      html: draft.html ?? null,
      status: "queued",
    })
    .returning({ id: deliveries.id });
  if (!row) throw new Error("Mesaj kaydı oluşturulamadı.");
  return row.id;
}

async function markDeliverySent(
  db: Db,
  deliveryId: number,
  providerMessageId: string | null,
  now: Date,
): Promise<void> {
  await db
    .update(deliveries)
    .set({
      status: "sent",
      providerMessageId,
      sentAt: now,
      updatedAt: now,
      attempts: 1,
      error: null,
    })
    .where(eq(deliveries.id, deliveryId));
}

async function markDeliveryFailed(
  db: Db,
  deliveryId: number,
  error: unknown,
  now: Date,
): Promise<void> {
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
    .where(eq(deliveries.id, deliveryId));
}

async function getOrCreateEmailContact(
  db: Db,
  email: string,
  now: Date,
): Promise<{ contact: Contact; created: boolean }> {
  const [existing] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.channel, "email"), eq(contacts.address, email)))
    .limit(1);

  if (existing) {
    if (existing.status === "blocked") {
      throw new ServiceError(
        "conflict",
        "Bu e-posta adresi için yeni abonelik oluşturulamıyor.",
      );
    }
    if (existing.status === "unsubscribed") {
      const [updated] = await db
        .update(contacts)
        .set({
          status: "pending",
          verifiedAt: null,
          unsubscribedAt: null,
          updatedAt: now,
        })
        .where(eq(contacts.id, existing.id))
        .returning();
      return { contact: updated ?? existing, created: false };
    }
    return { contact: existing, created: false };
  }

  const [created] = await db
    .insert(contacts)
    .values({ channel: "email", address: email, status: "pending" })
    .returning();
  if (!created) throw new Error("İletişim kaydı oluşturulamadı.");
  return { contact: created, created: true };
}

/**
 * E-posta aboneliği başlatır.
 * - Yeni/pending kişi: doğrulama e-postası gönderilir.
 * - Adresi zaten doğrulanmış kişi yeni araç ekliyorsa: abonelik hemen aktifleşir.
 */
export async function subscribeEmail(
  input: { prefix: string; email: string },
  options: ServiceOptions = {},
): Promise<{ status: "verification_sent" | "active" | "already_active"; message: string }> {
  const db = options.db ?? getDb();
  const outbound = options.outbound ?? defaultOutbound;
  const now = options.now ?? new Date();
  const today = toIsoDateInTimeZone(now);

  const prefix = normalizePrefixParam(input.prefix);
  if (!prefix) {
    throw new ServiceError("validation", "Geçersiz plaka öneki.");
  }
  const email = normalizeEmail(input.email);
  if (!email) {
    throw new ServiceError(
      "validation",
      "Geçerli bir e-posta adresi girin (ör. ad@ornek.com).",
    );
  }

  const { contact } = await getOrCreateEmailContact(db, email, now);

  const [existingSub] = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.contactId, contact.id),
        eq(subscriptions.prefix, prefix),
        eq(subscriptions.vehicleClass, "private"),
      ),
    )
    .limit(1);

  if (contact.status === "active" && existingSub?.status === "active") {
    await sendEmailWelcome(db, outbound, contact, existingSub, now, today, true);
    return {
      status: "already_active",
      message:
        "Bu e-posta adresiyle bu araç için aboneliğiniz zaten aktif. Yönetim bağlantısını tekrar gönderdik.",
    };
  }

  if (contact.status === "active") {
    let sub = existingSub;
    if (sub) {
      const [updated] = await db
        .update(subscriptions)
        .set({
          status: "active",
          activatedAt: now,
          unsubscribedAt: null,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id))
        .returning();
      sub = updated ?? sub;
    } else {
      const [created] = await db
        .insert(subscriptions)
        .values({
          contactId: contact.id,
          prefix,
          vehicleClass: "private",
          status: "active",
          activatedAt: now,
        })
        .returning();
      sub = created;
    }
    if (!sub) throw new Error("Abonelik oluşturulamadı.");

    await logConsent(db, {
      contactId: contact.id,
      subscriptionId: sub.id,
      action: "subscription_activated",
      details: { prefix, channel: "email" },
    });

    const welcome = await sendEmailWelcome(db, outbound, contact, sub, now, today, false);
    return {
      status: "active",
      message: welcome.sent
        ? "Aboneliğiniz aktif. Ayrıntılar e-posta adresinize gönderildi."
        : "Aboneliğiniz aktif. Karşılama e-postası şu an gönderilemedi; hatırlatmalarınız planlanmaya devam edecek.",
    };
  }

  // Kişi henüz doğrulanmamış: abonelik pending, doğrulama e-postası gönder.
  let sub = existingSub;
  if (sub) {
    const [updated] = await db
      .update(subscriptions)
      .set({
        status: "pending",
        activatedAt: null,
        unsubscribedAt: null,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, sub.id))
      .returning();
    sub = updated ?? sub;
  } else {
    const [created] = await db
      .insert(subscriptions)
      .values({
        contactId: contact.id,
        prefix,
        vehicleClass: "private",
        status: "pending",
      })
      .returning();
    sub = created;
  }
  if (!sub) throw new Error("Abonelik oluşturulamadı.");

  const since = new Date(now.getTime() - 60 * 60 * 1000);
  const recentVerifications = await db
    .select({ id: deliveries.id })
    .from(deliveries)
    .where(
      and(
        eq(deliveries.contactId, contact.id),
        like(deliveries.campaignKey, "verify:%"),
        gte(deliveries.createdAt, since),
      ),
    );
  if (recentVerifications.length >= 5) {
    throw new ServiceError(
      "rate_limit",
      "Çok fazla doğrulama e-postası istendi. Lütfen bir süre sonra tekrar deneyin.",
    );
  }

  await logConsent(db, {
    contactId: contact.id,
    subscriptionId: sub.id,
    action: "email_subscribe_requested",
    details: { prefix, channel: "email" },
  });

  const verifyEmail = buildVerifyEmail({
    prefix,
    verifyUrl: emailVerifyUrl(contact.id),
  });
  verifyEmail.to = email;
  const deliveryId = await createDelivery(db, {
    contactId: contact.id,
    subscriptionId: sub.id,
    channel: "email",
    campaignKey: `verify:${sub.id}:${createOpaqueToken(8)}`,
    recipient: email,
    subject: verifyEmail.subject,
    body: verifyEmail.text,
    html: verifyEmail.html,
  });

  try {
    const result = await outbound.sendEmail(verifyEmail);
    await markDeliverySent(db, deliveryId, result.providerMessageId, now);
  } catch (error) {
    await markDeliveryFailed(db, deliveryId, error, now);
    throw new ServiceError(
      "provider",
      "Doğrulama e-postası şu an gönderilemedi. Lütfen biraz sonra tekrar deneyin.",
    );
  }

  return {
    status: "verification_sent",
    message:
      "Doğrulama bağlantısı e-posta adresinize gönderildi. Gelen kutunuzu (ve spam klasörünüzü) kontrol edin.",
  };
}

async function sendEmailWelcome(
  db: Db,
  outbound: Outbound,
  contact: Contact,
  subscription: Subscription,
  now: Date,
  today: string,
  isResend: boolean,
): Promise<{ sent: boolean }> {
  const lookup = await lookupPrefix(subscription.prefix, today, db);
  const window = welcomeWindowFromLookup(lookup);
  const links = emailLinks(contact.id);
  const email = buildWelcomeEmail({
    prefix: subscription.prefix,
    window,
    links,
  });
  email.to = contact.address;

  const primary = lookup.primary;
  const deliveryId = await createDelivery(db, {
    contactId: contact.id,
    subscriptionId: subscription.id,
    noticeId: primary?.noticeId ?? null,
    windowId: primary?.windowId ?? null,
    channel: "email",
    campaignKey: `${isResend ? "manage-reminder" : "welcome"}:${subscription.id}:${createOpaqueToken(8)}`,
    recipient: contact.address,
    subject: email.subject,
    body: email.text,
    html: email.html,
  });

  try {
    const result = await outbound.sendEmail(email);
    await markDeliverySent(db, deliveryId, result.providerMessageId, now);
    return { sent: true };
  } catch (error) {
    await markDeliveryFailed(db, deliveryId, error, now);
    return { sent: false };
  }
}

/**
 * E-posta doğrulama bağlantısındaki token'ı işler.
 * Başarılıysa iletişim kişisini ve bekleyen aboneliklerini aktifleştirir.
 */
export async function verifyEmailAndActivate(
  token: string,
  options: Omit<ServiceOptions, "now"> & { now?: Date } = {},
): Promise<{ ok: true; contactId: number } | { ok: false }> {
  const db = options.db ?? getDb();
  const outbound = options.outbound ?? defaultOutbound;
  const now = options.now ?? new Date();
  const today = toIsoDateInTimeZone(now);

  const payload = verifyToken(token, "verify");
  if (!payload || typeof payload.cid !== "number") return { ok: false };

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, payload.cid))
    .limit(1);
  if (!contact || contact.channel !== "email") return { ok: false };
  if (contact.status !== "pending" && contact.status !== "active") {
    return { ok: false };
  }
  if (contact.status === "active") {
    return { ok: true, contactId: contact.id };
  }

  const pendingBefore = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.contactId, contact.id),
        eq(subscriptions.status, "pending"),
      ),
    );

  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    await t
      .update(contacts)
      .set({
        status: "active",
        verifiedAt: now,
        unsubscribedAt: null,
        updatedAt: now,
      })
      .where(eq(contacts.id, contact.id));
    await t
      .update(subscriptions)
      .set({
        status: "active",
        activatedAt: now,
        unsubscribedAt: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(subscriptions.contactId, contact.id),
          eq(subscriptions.status, "pending"),
        ),
      );
    await t.insert(consentEvents).values({
      contactId: contact.id,
      action: "email_verified",
      details: { subscriptionIds: pendingBefore.map((sub) => sub.id) },
    });
  });

  const activeContact: Contact = {
    ...contact,
    status: "active",
    verifiedAt: now,
    unsubscribedAt: null,
  };

  for (const sub of pendingBefore) {
    const activeSub: Subscription = {
      ...sub,
      status: "active",
      activatedAt: now,
      unsubscribedAt: null,
    };
    await sendEmailWelcome(db, outbound, activeContact, activeSub, now, today, false);
  }

  return { ok: true, contactId: contact.id };
}

export interface ManagedSubscription {
  id: number;
  prefix: string;
  status: Subscription["status"];
  createdAt: Date;
  lookup: PrefixLookup;
}

export interface ManageData {
  contact: Contact;
  subscriptions: ManagedSubscription[];
}

async function buildContactOverview(
  contact: Contact,
  today: string,
  db: Db,
): Promise<ManageData> {
  const rows = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.contactId, contact.id))
    .orderBy(desc(subscriptions.createdAt), desc(subscriptions.id));

  const managed: ManagedSubscription[] = [];
  for (const row of rows) {
    managed.push({
      id: row.id,
      prefix: row.prefix,
      status: row.status,
      createdAt: row.createdAt,
      lookup: await lookupPrefix(row.prefix, today, db),
    });
  }
  return { contact, subscriptions: managed };
}

export async function getManageData(
  token: string,
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<ManageData | null> {
  const db = options.db ?? getDb();
  const today = toIsoDateInTimeZone(options.now ?? new Date());
  const payload = verifyToken(token, "manage");
  if (!payload || typeof payload.cid !== "number") return null;

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, payload.cid))
    .limit(1);
  if (!contact) return null;
  return buildContactOverview(contact, today, db);
}

/** Telegram botundaki /aboneliklerim komutu için. */
export async function getTelegramOverview(
  chatId: string,
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<ManageData | null> {
  const db = options.db ?? getDb();
  const today = toIsoDateInTimeZone(options.now ?? new Date());
  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.channel, "telegram"), eq(contacts.address, chatId)))
    .limit(1);
  if (!contact) return null;
  return buildContactOverview(contact, today, db);
}

async function deactivateContactRecord(
  db: Db,
  contactId: number,
  now: Date,
  action: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    await t
      .update(contacts)
      .set({ status: "unsubscribed", unsubscribedAt: now, updatedAt: now })
      .where(eq(contacts.id, contactId));
    await t
      .update(subscriptions)
      .set({ status: "unsubscribed", unsubscribedAt: now, updatedAt: now })
      .where(
        and(
          eq(subscriptions.contactId, contactId),
          eq(subscriptions.status, "pending"),
        ),
      );
    await t
      .update(subscriptions)
      .set({ status: "unsubscribed", unsubscribedAt: now, updatedAt: now })
      .where(
        and(
          eq(subscriptions.contactId, contactId),
          eq(subscriptions.status, "active"),
        ),
      );
    await t.insert(consentEvents).values({
      contactId,
      action,
      details: {},
    });
  });
}

export async function unsubscribeAllByToken(
  token: string,
  purpose: Extract<ContactTokenPurpose, "manage" | "unsubscribe">,
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<{ ok: true; contactId: number } | { ok: false }> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const payload = verifyToken(token, purpose);
  if (!payload || typeof payload.cid !== "number") return { ok: false };

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, payload.cid))
    .limit(1);
  if (!contact) return { ok: false };

  await deactivateContactRecord(
    db,
    contact.id,
    now,
    purpose === "manage" ? "unsubscribed_from_manage" : "unsubscribed",
  );
  return { ok: true, contactId: contact.id };
}

export async function unsubscribeTelegramChat(
  chatId: string,
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<{ ok: boolean }> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.channel, "telegram"), eq(contacts.address, chatId)))
    .limit(1);
  if (!contact) return { ok: false };
  await deactivateContactRecord(db, contact.id, now, "telegram_stopped");
  return { ok: true };
}

export async function removeSubscriptionByPrefix(
  token: string,
  prefixInput: string,
  options: Pick<ServiceOptions, "db" | "now"> = {},
): Promise<{ ok: boolean }> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();
  const payload = verifyToken(token, "manage");
  const prefix = normalizePrefixParam(prefixInput);
  if (!payload || typeof payload.cid !== "number" || !prefix) {
    return { ok: false };
  }

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, payload.cid))
    .limit(1);
  if (!contact) return { ok: false };

  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.contactId, contact.id),
        eq(subscriptions.prefix, prefix),
        eq(subscriptions.vehicleClass, "private"),
      ),
    )
    .limit(1);
  if (!sub || sub.status === "unsubscribed") return { ok: false };

  await db
    .update(subscriptions)
    .set({ status: "unsubscribed", unsubscribedAt: now, updatedAt: now })
    .where(eq(subscriptions.id, sub.id));
  await logConsent(db, {
    contactId: contact.id,
    subscriptionId: sub.id,
    action: "subscription_removed",
    details: { prefix },
  });

  const remaining = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.contactId, contact.id),
        eq(subscriptions.status, "active"),
      ),
    );
  const remainingPending = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.contactId, contact.id),
        eq(subscriptions.status, "pending"),
      ),
    );
  if (remaining.length === 0 && remainingPending.length === 0) {
    await db
      .update(contacts)
      .set({ status: "unsubscribed", unsubscribedAt: now, updatedAt: now })
      .where(eq(contacts.id, contact.id));
  }
  return { ok: true };
}

/**
 * Telegram botundan gelen /start <token> isteğini işler.
 * Token tek kullanımlıktır, 30 dakika geçerlidir ve yalnızca özel araç öneki taşır.
 */
export async function connectTelegram(params: {
  token: string;
  chatId: string;
  db?: Db;
  outbound?: Outbound;
  now?: Date;
}): Promise<{ prefix: string }> {
  const db = params.db ?? getDb();
  const outbound = params.outbound ?? defaultOutbound;
  const now = params.now ?? new Date();
  const today = toIsoDateInTimeZone(now);
  const { token, chatId } = params;

  const connected = await db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    // Token'ı tüketmeyi deneyerek yarış durumunu engelle.
    const tokenHash = hashOpaqueToken(token);
    const [connectToken] = await t
      .select()
      .from(telegramConnectTokens)
      .where(eq(telegramConnectTokens.tokenHash, tokenHash))
      .limit(1);

    if (
      !connectToken ||
      connectToken.usedAt !== null ||
      connectToken.expiresAt.getTime() < now.getTime()
    ) {
      throw new ServiceError(
        "not_found",
        "Bağlantı geçersiz veya süresi dolmuş. Lütfen siteden yeni bir Telegram bağlantısı alın.",
      );
    }

    await t
      .update(telegramConnectTokens)
      .set({ usedAt: now })
      .where(eq(telegramConnectTokens.id, connectToken.id));

    let [contact] = await t
      .select()
      .from(contacts)
      .where(and(eq(contacts.channel, "telegram"), eq(contacts.address, chatId)))
      .limit(1);
    if (!contact) {
      const [created] = await t
        .insert(contacts)
        .values({
          channel: "telegram",
          address: chatId,
          status: "active",
          verifiedAt: now,
        })
        .returning();
      contact = created;
    } else {
      const [updated] = await t
        .update(contacts)
        .set({
          status: "active",
          verifiedAt: contact.verifiedAt ?? now,
          unsubscribedAt: null,
          updatedAt: now,
        })
        .where(eq(contacts.id, contact.id))
        .returning();
      contact = updated ?? contact;
    }
    if (!contact) throw new Error("Telegram iletişim kaydı oluşturulamadı.");

    let [subscription] = await t
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.contactId, contact.id),
          eq(subscriptions.prefix, connectToken.prefix),
          eq(subscriptions.vehicleClass, "private"),
        ),
      )
      .limit(1);

    if (!subscription) {
      const [created] = await t
        .insert(subscriptions)
        .values({
          contactId: contact.id,
          prefix: connectToken.prefix,
          vehicleClass: "private",
          status: "active",
          activatedAt: now,
        })
        .returning();
      subscription = created;
    } else {
      const [updated] = await t
        .update(subscriptions)
        .set({
          status: "active",
          activatedAt: now,
          unsubscribedAt: null,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, subscription.id))
        .returning();
      subscription = updated ?? subscription;
    }
    if (!subscription) throw new Error("Abonelik oluşturulamadı.");

    await t.insert(consentEvents).values({
      contactId: contact.id,
      subscriptionId: subscription.id,
      action: "telegram_connected",
      details: { prefix: connectToken.prefix, channel: "telegram" },
    });

    // Karşılama mesajı transaction dışında gönderilir.
    return {
      prefix: connectToken.prefix,
      contactId: contact.id,
      subscriptionId: subscription.id,
      chatId,
      manageUrl: manageUrl(contact.id),
    };
  });

  // Karşılama mesajını transaction dışında gönder ve kaydet.
  const lookup = await lookupPrefix(connected.prefix, today, db);
  const primary = lookup.primary;
  const text = buildTelegramWelcomeText({
    prefix: connected.prefix,
    windowStart: primary?.startDate,
    windowEnd: primary?.endDate,
    phase: primary?.phase,
    periodLabel: primary ? formatPeriodLabel(primary.periodKey) : undefined,
    manageUrl: connected.manageUrl,
  });

  const deliveryId = await createDelivery(db, {
    contactId: connected.contactId,
    subscriptionId: connected.subscriptionId,
    noticeId: primary?.noticeId ?? null,
    windowId: primary?.windowId ?? null,
    channel: "telegram",
    campaignKey: `welcome:${connected.subscriptionId}:${createOpaqueToken(8)}`,
    recipient: connected.chatId,
    subject: null,
    body: text,
  });

  try {
    const sendResult = await outbound.sendTelegram(connected.chatId, text);
    await markDeliverySent(db, deliveryId, sendResult.providerMessageId, now);
  } catch (error) {
    await markDeliveryFailed(db, deliveryId, error, now);
  }

  return { prefix: connected.prefix };
}
