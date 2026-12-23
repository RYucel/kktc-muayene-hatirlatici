import {
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const noticeStatusEnum = pgEnum("notice_status", [
  "draft",
  "published",
  "archived",
]);

export const contactChannelEnum = pgEnum("contact_channel", [
  "email",
  "telegram",
]);

export const contactStatusEnum = pgEnum("contact_status", [
  "pending",
  "active",
  "unsubscribed",
  "blocked",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "pending",
  "active",
  "unsubscribed",
]);

export const deliveryStatusEnum = pgEnum("delivery_status", [
  "queued",
  "sent",
  "failed",
]);

const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow();

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow();

/**
 * Resmî muayene duyurusunun bir sürümü.
 * Aynı dönem için düzeltme yayımlanırsa revision artar, eski sürüm arşivlenir.
 */
export const notices = pgTable(
  "notices",
  {
    id: serial("id").primaryKey(),
    periodKey: text("period_key").notNull(),
    revision: integer("revision").notNull().default(1),
    title: text("title").notNull(),
    vehicleClass: text("vehicle_class").notNull().default("private"),
    publishedOn: date("published_on", { mode: "string" }),
    sourceName: text("source_name").notNull(),
    sourceUrl: text("source_url").notNull(),
    sourcePdfUrl: text("source_pdf_url").notNull(),
    notes: text("notes"),
    checksum: text("checksum"),
    status: noticeStatusEnum("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("notices_period_revision_uq").on(
      table.periodKey,
      table.revision,
    ),
    index("notices_status_idx").on(table.status),
  ],
);

export const scheduleWindows = pgTable(
  "schedule_windows",
  {
    id: serial("id").primaryKey(),
    noticeId: integer("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [
    index("schedule_windows_notice_idx").on(table.noticeId),
    index("schedule_windows_dates_idx").on(table.startDate, table.endDate),
  ],
);

export const schedulePrefixes = pgTable(
  "schedule_prefixes",
  {
    id: serial("id").primaryKey(),
    noticeId: integer("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    windowId: integer("window_id")
      .notNull()
      .references(() => scheduleWindows.id, { onDelete: "cascade" }),
    prefix: text("prefix").notNull(),
  },
  (table) => [
    uniqueIndex("schedule_prefixes_notice_prefix_uq").on(
      table.noticeId,
      table.prefix,
    ),
    index("schedule_prefixes_prefix_idx").on(table.prefix),
    index("schedule_prefixes_window_idx").on(table.windowId),
  ],
);

/** E-posta adresi veya Telegram sohbeti. */
export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    channel: contactChannelEnum("channel").notNull(),
    address: text("address").notNull(),
    status: contactStatusEnum("status").notNull().default("pending"),
    verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "date" }),
    unsubscribedAt: timestamp("unsubscribed_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("contacts_channel_address_uq").on(
      table.channel,
      table.address,
    ),
    index("contacts_status_idx").on(table.status),
  ],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    contactId: integer("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    prefix: text("prefix").notNull(),
    vehicleClass: text("vehicle_class").notNull().default("private"),
    status: subscriptionStatusEnum("status").notNull().default("pending"),
    createdAt: createdAt(),
    activatedAt: timestamp("activated_at", {
      withTimezone: true,
      mode: "date",
    }),
    unsubscribedAt: timestamp("unsubscribed_at", {
      withTimezone: true,
      mode: "date",
    }),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("subscriptions_contact_prefix_class_uq").on(
      table.contactId,
      table.prefix,
      table.vehicleClass,
    ),
    index("subscriptions_prefix_idx").on(table.prefix),
    index("subscriptions_status_idx").on(table.status),
  ],
);

export const consentEvents = pgTable(
  "consent_events",
  {
    id: serial("id").primaryKey(),
    contactId: integer("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    subscriptionId: integer("subscription_id").references(
      () => subscriptions.id,
      { onDelete: "set null" },
    ),
    action: text("action").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (table) => [index("consent_events_contact_idx").on(table.contactId)],
);

/** Telegram "Başlat" bağlantısındaki tek kullanımlık kodun SHA-256 özeti. */
export const telegramConnectTokens = pgTable(
  "telegram_connect_tokens",
  {
    id: serial("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    vehicleClass: text("vehicle_class").notNull().default("private"),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAt(),
  },
);

/**
 * Giden her mesajın kaydı. (subscription_id, channel, campaign_key) tekildir;
 * hatırlatma işi tekrar çalışsa bile aynı mesaj iki kez gönderilmez.
 */
export const deliveries = pgTable(
  "deliveries",
  {
    id: serial("id").primaryKey(),
    contactId: integer("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    subscriptionId: integer("subscription_id").references(
      () => subscriptions.id,
      { onDelete: "set null" },
    ),
    noticeId: integer("notice_id").references(() => notices.id, {
      onDelete: "set null",
    }),
    windowId: integer("window_id").references(() => scheduleWindows.id, {
      onDelete: "set null",
    }),
    channel: contactChannelEnum("channel").notNull(),
    campaignKey: text("campaign_key").notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject"),
    body: text("body"),
    html: text("html"),
    status: deliveryStatusEnum("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    providerMessageId: text("provider_message_id"),
    error: text("error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
  },
  (table) => [
    uniqueIndex("deliveries_campaign_uq").on(
      table.subscriptionId,
      table.channel,
      table.campaignKey,
    ),
    index("deliveries_status_idx").on(table.status),
    index("deliveries_created_idx").on(table.createdAt),
  ],
);

export type Notice = typeof notices.$inferSelect;
export type NewNotice = typeof notices.$inferInsert;
export type ScheduleWindow = typeof scheduleWindows.$inferSelect;
export type SchedulePrefix = typeof schedulePrefixes.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type Delivery = typeof deliveries.$inferSelect;
export type NoticeStatus = (typeof noticeStatusEnum.enumValues)[number];
export type ContactChannel = (typeof contactChannelEnum.enumValues)[number];
export type ContactStatus = (typeof contactStatusEnum.enumValues)[number];
export type SubscriptionStatus = (typeof subscriptionStatusEnum.enumValues)[number];
export type DeliveryStatus = (typeof deliveryStatusEnum.enumValues)[number];
