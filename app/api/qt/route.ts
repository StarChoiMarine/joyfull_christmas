import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { communityQts } from "../../../db/schema";
import {
  ensureProfile,
  getTodayCommunityQt,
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
    if (!user) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const profile = await ensureProfile(user);
    const dailyQt = await getTodayCommunityQt(profile.userId);
    return Response.json({ dailyQt });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

    const payload = qtSchema.parse(await request.json());
    const profile = await ensureProfile(user);
    const dayKey = seoulDayKey();
    const [created] = await getDb()
      .insert(communityQts)
      .values({
        id: crypto.randomUUID(),
        dayKey,
        authorId: profile.userId,
        verseReference: payload.verseReference,
        summary: payload.summary,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing()
      .returning({ id: communityQts.id });

    const dailyQt = await getTodayCommunityQt(profile.userId, dayKey);
    if (!created) {
      return Response.json(
        { error: "오늘의 공동 QT는 이미 나누어졌어요.", dailyQt },
        { status: 409 },
      );
    }

    return Response.json({ dailyQt }, { status: 201 });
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
