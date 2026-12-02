import { and, count, eq, gte, ne, sql } from "drizzle-orm";
import type { getDb } from "../db";
import { mailItems, prayerReactions, prayerTopics, roomPrayerReactions } from "../db/schema";
import type { WeeklyMissionProgress } from "./weekly-missions";

export function weeklyMissionQueries(db: ReturnType<typeof getDb>, week: string, memberId?: string) {
  const weekStart = Date.parse(`${week}T00:00:00+09:00`) / 1000;
  return {
    letters: db.select({ userId: mailItems.senderId, actions: count() }).from(mailItems)
      .where(and(
        eq(mailItems.kind, "letter"),
        ne(mailItems.senderId, mailItems.recipientId),
        gte(sql<number>`unixepoch(${mailItems.createdAt})`, weekStart),
        memberId ? eq(mailItems.senderId, memberId) : undefined,
      )).groupBy(mailItems.senderId),
    topicPrayers: db.select({ userId: prayerReactions.reactorId, actions: count() }).from(prayerReactions)
      .innerJoin(prayerTopics, eq(prayerReactions.topicId, prayerTopics.id))
      .where(and(gte(prayerReactions.dayKey, week), ne(prayerReactions.reactorId, prayerTopics.ownerId)))
      .groupBy(prayerReactions.reactorId),
    roomPrayers: db.select({ userId: roomPrayerReactions.reactorId, actions: count() }).from(roomPrayerReactions)
      .where(and(gte(roomPrayerReactions.dayKey, week), ne(roomPrayerReactions.reactorId, roomPrayerReactions.ownerId)))
      .groupBy(roomPrayerReactions.reactorId),
    topicOwners: db.selectDistinct({ userId: prayerTopics.ownerId }).from(prayerTopics)
      .where(and(
        gte(sql<number>`unixepoch(${prayerTopics.createdAt})`, weekStart),
        memberId ? eq(prayerTopics.ownerId, memberId) : undefined,
      )),
  };
}

type WeeklyMissionRows = {
  [Key in keyof ReturnType<typeof weeklyMissionQueries>]: Awaited<ReturnType<typeof weeklyMissionQueries>[Key]>;
};

export function weeklyMissionProgress(userId: string, rows: WeeklyMissionRows): WeeklyMissionProgress {
  return {
    letters: rows.letters.find((entry) => entry.userId === userId)?.actions ?? 0,
    prayers: (rows.topicPrayers.find((entry) => entry.userId === userId)?.actions ?? 0)
      + (rows.roomPrayers.find((entry) => entry.userId === userId)?.actions ?? 0),
    addedPrayerTopic: rows.topicOwners.some((entry) => entry.userId === userId),
  };
}
