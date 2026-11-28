import { eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { prayerReactions, prayerTopics } from "../../../../db/schema";
import {
  ensureProfile,
  publicError,
  seoulDayEndIso,
  seoulDayKey,
} from "../../../../lib/mvp";

const reactionSchema = z.object({ prayerId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const payload = reactionSchema.parse(await request.json());
    const db = getDb();
    const profile = await ensureProfile(user);
    const [topic] = await db
      .select()
      .from(prayerTopics)
      .where(eq(prayerTopics.id, payload.prayerId))
      .limit(1);
    if (!topic || topic.status !== "active") {
      return Response.json({ error: "지금은 기도할 수 없는 제목이에요." }, { status: 404 });
    }

    const dayKey = seoulDayKey();
    const reactedAt = new Date().toISOString();
    await db
      .insert(prayerReactions)
      .values({
        id: crypto.randomUUID(),
        topicId: topic.id,
        reactorId: profile.userId,
        dayKey,
        reactedAt,
      })
      .onConflictDoNothing();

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
