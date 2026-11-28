import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { prayerReactions, prayerTopics, profiles, roomPrayerReactions } from "../../../../db/schema";
import {
  ensureProfile,
  findActiveRoomOwner,
  publicError,
  seoulDayEndIso,
  seoulDayKey,
} from "../../../../lib/mvp";

const reactionSchema = z.union([
  z.object({ prayerId: z.string().uuid() }),
  z.object({ roomSlug: z.string().min(4).max(80) }),
]);

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const payload = reactionSchema.parse(await request.json());
    const db = getDb();
    const profile = await ensureProfile(user);
    const owner = "prayerId" in payload
      ? (await db.select({ userId: prayerTopics.ownerId }).from(prayerTopics)
          .innerJoin(profiles, eq(prayerTopics.ownerId, profiles.userId))
          .where(and(eq(prayerTopics.id, payload.prayerId), eq(prayerTopics.status, "active"), isNull(profiles.archivedAt)))
          .limit(1))[0]
      : await findActiveRoomOwner(payload.roomSlug);
    if (!owner) return Response.json({ error: "지금은 이곳에 기도를 남길 수 없어요." }, { status: 404 });
    if (owner.userId === profile.userId) {
      return Response.json({ error: "다른 팀원의 방에서 기도를 남길 수 있어요." }, { status: 403 });
    }
    const dayKey = seoulDayKey();
    const reaction = { id: crypto.randomUUID(), reactorId: profile.userId, dayKey, reactedAt: new Date().toISOString() };
    if ("prayerId" in payload) {
      await db.insert(prayerReactions).values({ ...reaction, topicId: payload.prayerId }).onConflictDoNothing();
    } else {
      await db.insert(roomPrayerReactions).values({ ...reaction, ownerId: owner.userId }).onConflictDoNothing();
    }

    return Response.json({
      reactedToday: true,
      prayedToday: true,
      dayKey,
      glowUntil: seoulDayEndIso(dayKey),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "기도제목을 다시 선택해 주세요." }, { status: 400 });
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
