import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { prayerTopics } from "../../../db/schema";
import { ensureProfile, publicError } from "../../../lib/mvp";

const prayerSchema = z.object({ body: z.string().trim().min(4).max(500) });
const actionSchema = z.object({ id: z.string().uuid(), action: z.enum(["complete", "delete"]) });

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const payload = prayerSchema.parse(await request.json());
    const profile = await ensureProfile(user);
    const [prayer] = await getDb()
      .insert(prayerTopics)
      .values({
        id: crypto.randomUUID(),
        ownerId: profile.userId,
        body: payload.body,
        status: "active",
        createdAt: new Date().toISOString(),
      })
      .returning();
    return Response.json(
      {
        prayer: {
          id: prayer.id,
          body: prayer.body,
          createdAt: prayer.createdAt,
          reactedToday: false,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "기도제목은 4자 이상 500자 이하로 적어주세요." }, { status: 400 });
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const input = actionSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "기도제목을 다시 선택해 주세요." }, { status: 400 });
    const { id, action } = input.data;
    const [updated] = await getDb().update(prayerTopics)
      .set(action === "complete" ? { status: "completed" } : { status: "deleted", body: "" })
      .where(and(
        eq(prayerTopics.id, id),
        eq(prayerTopics.ownerId, user.userId),
        inArray(prayerTopics.status, action === "complete" ? ["active"] : ["active", "completed"]),
      ))
      .returning({ id: prayerTopics.id });
    if (!updated) return Response.json({ error: "관리할 수 있는 기도제목을 찾지 못했어요." }, { status: 404 });
    return Response.json({ id: updated.id });
  } catch {
    return Response.json({ error: "기도제목을 변경하지 못했어요." }, { status: 500 });
  }
}
