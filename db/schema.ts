import { sql } from "drizzle-orm";
import type { RoomItem, RoomProp } from "../lib/room-items";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const profiles = sqliteTable(
  "profiles",
  {
    userId: text("user_id").primaryKey(),
    displayName: text("display_name").notNull(),
    roomSlug: text("room_slug").notNull(),
    loginId: text("login_id"),
    passwordHash: text("password_hash"),
    passwordSalt: text("password_salt"),
    mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(false),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: text("locked_until"),
    isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("profiles_room_slug_unique").on(table.roomSlug),
    uniqueIndex("profiles_login_id_unique").on(table.loginId),
  ],
);

export const accountSessions = sqliteTable(
  "account_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("account_sessions_user_expires_idx").on(table.userId, table.expiresAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    recipientId: text("recipient_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["mail", "prayer"] }).notNull(),
    createdAt: text("created_at").notNull(),
    readAt: text("read_at"),
  },
  (table) => [index("notifications_recipient_id_idx").on(table.recipientId, table.id)],
);

export const ginitoMatches = sqliteTable(
  "ginito_matches",
  {
    id: text("id").primaryKey(),
    giverId: text("giver_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("ginito_matches_giver_unique").on(table.giverId),
    uniqueIndex("ginito_matches_receiver_unique").on(table.receiverId),
  ],
);

export const weeklyRotations = sqliteTable("weekly_rotations", {
  week: text("week").primaryKey(),
  assignments: text("assignments", { mode: "json" }).$type<Record<string, string>>().notNull(),
});

export const weeklyContiPlaylists = sqliteTable("weekly_conti_playlists", {
  week: text("week").primaryKey(),
  playlistId: text("playlist_id").notNull(),
});

export const jukeboxRecommendations = sqliteTable("jukebox_recommendations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  videoId: text("video_id").notNull().unique(),
});

export const roomCustomizations = sqliteTable("room_customizations", {
  ownerId: text("owner_id").primaryKey().references(() => profiles.userId, { onDelete: "cascade" }),
  items: text("items", { mode: "json" }).$type<(RoomProp | RoomItem)[]>().notNull(),
});

export const communityQts = sqliteTable(
  "community_qts",
  {
    id: text("id").primaryKey(),
    dayKey: text("day_key").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    verseReference: text("verse_reference").notNull(),
    summary: text("summary").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("community_qts_day_created_idx").on(table.dayKey, table.createdAt),
    index("community_qts_author_created_idx").on(table.authorId, table.createdAt),
  ],
);

export const qtLikes = sqliteTable(
  "qt_likes",
  {
    id: text("id").primaryKey(),
    qtId: text("qt_id")
      .notNull()
      .references(() => communityQts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("qt_likes_qt_user_unique").on(table.qtId, table.userId),
    index("qt_likes_qt_created_idx").on(table.qtId, table.createdAt),
  ],
);

export const decorations = sqliteTable(
  "decorations",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => profiles.userId, {
      onDelete: "set null",
    }),
    kind: text("kind").notNull(),
    message: text("message").notNull().default(""),
    x: real("x").notNull(),
    y: real("y").notNull(),
    rotation: integer("rotation").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("decorations_owner_created_idx").on(table.ownerId, table.createdAt)],
);

export const prayerTopics = sqliteTable(
  "prayer_topics",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("prayer_topics_owner_status_idx").on(table.ownerId, table.status)],
);

export const prayerReactions = sqliteTable(
  "prayer_reactions",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => prayerTopics.id, { onDelete: "cascade" }),
    reactorId: text("reactor_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    dayKey: text("day_key").notNull(),
    reactedAt: text("reacted_at").notNull(),
  },
  (table) => [
    uniqueIndex("prayer_reactions_daily_unique").on(
      table.topicId,
      table.reactorId,
      table.dayKey,
    ),
    index("prayer_reactions_topic_time_idx").on(table.topicId, table.reactedAt),
  ],
);

export const roomPrayerReactions = sqliteTable(
  "room_prayer_reactions",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
    reactorId: text("reactor_id").notNull().references(() => profiles.userId, { onDelete: "cascade" }),
    dayKey: text("day_key").notNull(),
    reactedAt: text("reacted_at").notNull(),
  },
  (table) => [
    uniqueIndex("room_prayer_daily_unique").on(table.dayKey, table.ownerId, table.reactorId),
  ],
);

export const mailItems = sqliteTable(
  "mail_items",
  {
    id: text("id").primaryKey(),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    senderId: text("sender_id").references(() => profiles.userId, {
      onDelete: "set null",
    }),
    senderName: text("sender_name").notNull(),
    kind: text("kind").notNull(),
    stationery: text("stationery").notNull().default("cream"),
    ornamentKind: text("ornament_kind").notNull().default("gift"),
    x: real("x").notNull().default(0.5),
    y: real("y").notNull().default(0.5),
    rotation: integer("rotation").notNull().default(0),
    openAt: text("open_at"),
    body: text("body").notNull(),
    verseReference: text("verse_reference"),
    readAt: text("read_at"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("mail_items_recipient_created_idx").on(
      table.recipientId,
      table.createdAt,
    ),
  ],
);
