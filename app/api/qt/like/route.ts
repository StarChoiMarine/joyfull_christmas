import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { communityQts, profiles, qtLikes } from "../../../../db/schema";
import {
  ensureProfile,
  getCommunityQts,
  publicError,
} from "../../../../lib/mvp";

const likeSchema = z.object({ qtId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const payload = likeSchema.parse(await request.json());
    const db = getDb();
    const profile = await ensureProfile(user);
    const [qt] = await db
      .select({ id: communityQts.id })
      .from(communityQts)
      .innerJoin(profiles, eq(communityQts.authorId, profiles.userId))
      .where(and(eq(communityQts.id, payload.qtId), isNull(profiles.archivedAt)))
      .limit(1);

    if (!qt) {
      return Response.json({ error: "큐티나눔을 찾지 못했어요." }, { status: 404 });
    }

    await db
      .insert(qtLikes)
      .values({
        id: crypto.randomUUID(),
        qtId: qt.id,
        userId: profile.userId,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();

    const [dailyQt] = await getCommunityQts(profile.userId, { id: qt.id });
    return Response.json({
      likedByMe: true,
      likeCount: dailyQt?.likeCount ?? 0,
      dailyQt,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "큐티나눔을 다시 선택해 주세요." }, { status: 400 });
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
