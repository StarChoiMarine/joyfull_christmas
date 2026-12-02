import { and, asc, count, eq, gte, isNull, lte, ne, or, sql } from "drizzle-orm";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { communityQts, mailItems, prayerReactions, prayerTopics, profiles, qtLikes, roomPrayerReactions } from "../../../db/schema";
import { mondayOf } from "../../../lib/weekly-rotation";
import { weeklyMissionProgress, weeklyMissionQueries } from "../../../lib/weekly-mission-data";
import {
  ensureProfile,
  getCommunityQts,
  publicError,
  seoulDayEndIso,
  seoulDayKey,
} from "../../../lib/mvp";

export async function GET() {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const db = getDb();
    const viewer = await ensureProfile(user);
    const dayKey = seoulDayKey();
    const week = mondayOf(dayKey)!;
    const weekStart = Date.parse(`${week}T00:00:00+09:00`) / 1000;
    const missionQueries = weeklyMissionQueries(db, week, viewer.userId);
    const [memberProfiles, activeTopics, todayReactions, roomReactions, dailyQts, letters, qts, amens, topicPrayers, roomPrayers, missionLetters, topicOwners] = await Promise.all([
      db
        .select({
          userId: profiles.userId,
          displayName: profiles.displayName,
          roomSlug: profiles.roomSlug,
        })
        .from(profiles)
        .where(isNull(profiles.archivedAt))
        .orderBy(asc(profiles.displayName))
        .limit(250),
      db
        .select({ id: prayerTopics.id, ownerId: prayerTopics.ownerId })
        .from(prayerTopics)
        .where(eq(prayerTopics.status, "active")),
      db
        .select({ ownerId: prayerTopics.ownerId })
        .from(prayerReactions)
        .innerJoin(prayerTopics, eq(prayerReactions.topicId, prayerTopics.id))
        .where(and(eq(prayerReactions.dayKey, dayKey), ne(prayerReactions.reactorId, prayerTopics.ownerId))),
      db.selectDistinct({ ownerId: roomPrayerReactions.ownerId }).from(roomPrayerReactions).where(eq(roomPrayerReactions.dayKey, dayKey)),
      getCommunityQts(viewer.userId, { dayKey }),
      db.select({ userId: mailItems.senderId, actions: count() }).from(mailItems)
        .where(and(
          gte(sql<number>`unixepoch(${mailItems.createdAt})`, weekStart),
          ne(mailItems.senderName, "익명의 친구"),
          ne(mailItems.senderId, mailItems.recipientId),
          or(isNull(mailItems.openAt), lte(mailItems.openAt, new Date().toISOString())),
        ))
        .groupBy(mailItems.senderId),
      db.select({ userId: communityQts.authorId, actions: count() }).from(communityQts)
        .where(gte(communityQts.dayKey, week)).groupBy(communityQts.authorId),
      db.select({ userId: qtLikes.userId, actions: count() }).from(qtLikes)
        .where(gte(sql<number>`unixepoch(${qtLikes.createdAt})`, weekStart)).groupBy(qtLikes.userId),
      missionQueries.topicPrayers,
      missionQueries.roomPrayers,
      missionQueries.letters,
      missionQueries.topicOwners,
    ]);

    const totals = new Map<string, number>();
    for (const entry of [...letters, ...qts, ...amens, ...topicPrayers, ...roomPrayers]) {
      if (entry.userId) totals.set(entry.userId, (totals.get(entry.userId) ?? 0) + entry.actions);
    }
    const activity = memberProfiles
      .map(({ userId, displayName, roomSlug }) => ({ displayName, roomSlug, actions: totals.get(userId) ?? 0 }))
      .filter((member) => member.actions > 0)
      .sort((first, second) => second.actions - first.actions || first.displayName.localeCompare(second.displayName, "ko"))
      .slice(0, 3);

    const prayerCounts = new Map<string, number>();
    for (const topic of activeTopics) {
      prayerCounts.set(topic.ownerId, (prayerCounts.get(topic.ownerId) ?? 0) + 1);
    }
    const prayedRooms = new Set([...todayReactions, ...roomReactions].map((reaction) => reaction.ownerId));
    const dayEnd = seoulDayEndIso(dayKey);

    return Response.json({
      viewer: {
        displayName: viewer.displayName,
        roomSlug: viewer.roomSlug,
        isAdmin: viewer.isAdmin,
      },
      members: memberProfiles.map((member) => {
        const prayedToday = prayedRooms.has(member.userId);
        return {
          displayName: member.displayName,
          roomSlug: member.roomSlug,
          isMe: member.userId === viewer.userId,
          prayerCount: prayerCounts.get(member.userId) ?? 0,
          prayedToday,
          glowUntil: prayedToday ? dayEnd : null,
        };
      }),
      dailyQts,
      activity,
      missions: weeklyMissionProgress(viewer.userId, { letters: missionLetters, topicPrayers, roomPrayers, topicOwners }),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
