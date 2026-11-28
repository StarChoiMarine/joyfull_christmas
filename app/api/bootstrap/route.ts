import { and, count, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import {
  ginitoMatches,
  mailItems,
  prayerReactions,
  prayerTopics,
  profiles,
  roomCustomizations,
  roomPrayerReactions,
} from "../../../db/schema";
import {
  ensureProfile,
  findActiveRoomOwner,
  getCommunityQts,
  publicError,
  seoulDayEndIso,
  seoulDayKey,
} from "../../../lib/mvp";
import { readRoomProps } from "../../../lib/room-items";

export async function GET(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const db = getDb();
    const currentProfile = await ensureProfile(user);
    const requestedRoom = new URL(request.url).searchParams.get("room")?.trim();
    const roomOwner = requestedRoom ? await findActiveRoomOwner(requestedRoom) : currentProfile;

    if (!roomOwner) {
      return Response.json({ error: "아직 열리지 않은 방이에요." }, { status: 404 });
    }

    const isOwner = roomOwner.userId === currentProfile.userId;
    const dayKey = seoulDayKey();
    const [[customization], topics, todayRoomReaction, [generalPrayer], ownerMail, treeMailRows, roomQts, completedTopics, [myGinito]] = await Promise.all([
      db
        .select({ items: roomCustomizations.items })
        .from(roomCustomizations)
        .where(eq(roomCustomizations.ownerId, roomOwner.userId))
        .limit(1),
      db
        .select()
        .from(prayerTopics)
        .where(
          and(eq(prayerTopics.ownerId, roomOwner.userId), eq(prayerTopics.status, "active")),
        )
        .orderBy(desc(prayerTopics.createdAt)),
      db
        .select({ id: prayerReactions.id })
        .from(prayerReactions)
        .innerJoin(prayerTopics, eq(prayerReactions.topicId, prayerTopics.id))
        .where(
          and(
            eq(prayerTopics.ownerId, roomOwner.userId),
            eq(prayerReactions.dayKey, dayKey),
            ne(prayerReactions.reactorId, prayerTopics.ownerId),
          ),
        )
        .limit(1),
      db.select({
        total: count(),
        byViewer: sql<number>`coalesce(max(case when ${roomPrayerReactions.reactorId} = ${currentProfile.userId} then 1 else 0 end), 0)`.mapWith(Boolean),
      }).from(roomPrayerReactions).where(and(eq(roomPrayerReactions.ownerId, roomOwner.userId), eq(roomPrayerReactions.dayKey, dayKey))),
      isOwner
        ? db
            .select({
              id: mailItems.id,
              senderName: mailItems.senderName,
              kind: mailItems.kind,
              createdAt: mailItems.createdAt,
              openAt: mailItems.openAt,
            })
            .from(mailItems)
            .where(eq(mailItems.recipientId, currentProfile.userId))
            .orderBy(desc(mailItems.createdAt))
            .limit(30)
        : Promise.resolve([]),
      db
        .select({
          id: mailItems.id,
          ornamentKind: mailItems.ornamentKind,
          x: mailItems.x,
          y: mailItems.y,
          rotation: mailItems.rotation,
          openAt: mailItems.openAt,
          readAt: mailItems.readAt,
        })
        .from(mailItems)
        .where(eq(mailItems.recipientId, roomOwner.userId))
        .orderBy(desc(mailItems.createdAt))
        .limit(40),
      isOwner ? getCommunityQts(currentProfile.userId, { authorId: currentProfile.userId }) : Promise.resolve([]),
      isOwner
        ? db.select().from(prayerTopics)
          .where(and(eq(prayerTopics.ownerId, roomOwner.userId), eq(prayerTopics.status, "completed")))
          .orderBy(desc(prayerTopics.createdAt))
          .limit(30)
        : Promise.resolve([]),
      isOwner ? db.select({ displayName: profiles.displayName, roomSlug: profiles.roomSlug })
        .from(ginitoMatches)
        .innerJoin(profiles, eq(ginitoMatches.receiverId, profiles.userId))
        .where(and(eq(ginitoMatches.giverId, currentProfile.userId), isNull(profiles.archivedAt)))
        .limit(1) : Promise.resolve([]),
    ]);

    const todayReactions = topics.length
      ? await db
          .select({ topicId: prayerReactions.topicId })
          .from(prayerReactions)
          .innerJoin(prayerTopics, eq(prayerReactions.topicId, prayerTopics.id))
          .where(
            and(
              eq(prayerTopics.ownerId, roomOwner.userId),
              eq(prayerTopics.status, "active"),
              eq(prayerReactions.reactorId, currentProfile.userId),
              eq(prayerReactions.dayKey, dayKey),
            ),
          )
      : [];
    const reacted = new Set(todayReactions.map((item) => item.topicId));
    const prayedToday = todayRoomReaction.length > 0 || (generalPrayer?.total ?? 0) > 0;
    const glowUntil = prayedToday ? seoulDayEndIso(dayKey) : null;

    return Response.json({
      viewer: {
        displayName: currentProfile.displayName,
        roomSlug: currentProfile.roomSlug,
      },
      myGinito: myGinito ?? null,
      room: {
        displayName: roomOwner.displayName,
        roomSlug: roomOwner.roomSlug,
        isOwner,
      },
      roomItems: readRoomProps(customization?.items ?? []),
      prayers: topics.map((topic) => ({
        id: topic.id,
        body: topic.body,
        createdAt: topic.createdAt,
        reactedToday: reacted.has(topic.id),
      })),
      completedPrayers: completedTopics.map((topic) => ({ id: topic.id, body: topic.body, createdAt: topic.createdAt, reactedToday: false })),
      mail: isOwner
        ? ownerMail.map((item) => {
            const locked = Boolean(item.openAt && new Date(item.openAt).getTime() > Date.now());
            return { id: item.id, senderName: locked ? "크리스마스의 친구" : item.senderName,
              kind: locked ? null : item.kind, createdAt: item.createdAt, isLocked: locked };
          })
        : [],
      treeMail: treeMailRows.map((item) => {
        const locked = Boolean(item.openAt && new Date(item.openAt).getTime() > Date.now());
        return {
          id: item.id,
          ornamentKind: item.ornamentKind,
          x: item.x,
          y: item.y,
          rotation: item.rotation,
          openAt: item.openAt,
          isLocked: locked,
          isUnread: isOwner && item.readAt === null,
        };
      }),
      prayedToday,
      roomPrayedByMe: generalPrayer?.byViewer ?? false,
      glowUntil,
      roomQts,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
