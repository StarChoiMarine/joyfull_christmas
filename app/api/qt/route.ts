import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { communityQts } from "../../../db/schema";
import {
  ensureProfile,
  getCommunityQts,
  publicError,
  seoulDayKey,
} from "../../../lib/mvp";

const qtSchema = z.object({
  verseReference: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(2).max(1200),
});

export async function GET() {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const profile = await ensureProfile(user);
    return Response.json({ dailyQts: await getCommunityQts(profile.userId, { dayKey: seoulDayKey() }) });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const payload = qtSchema.parse(await request.json());
    const profile = await ensureProfile(user);
    const dayKey = seoulDayKey();
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    await getDb().insert(communityQts).values({ id, dayKey, authorId: profile.userId, ...payload, createdAt });

    return Response.json({
      dailyQt: { id, dayKey, authorName: profile.displayName, ...payload, createdAt, likeCount: 0, likedByMe: false },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "말씀 구절과 나눔을 다시 확인해 주세요." },
        { status: 400 },
      );
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
