import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { decorations, profiles } from "../../../db/schema";
import { ensureProfile, publicError } from "../../../lib/mvp";

const ornamentSchema = z.object({
  roomSlug: z.string().min(4).max(80),
  kind: z.enum(["star", "heart", "dove", "bell", "berry", "gift", "note"]),
  message: z.string().trim().max(18).default(""),
  x: z.number().min(0.12).max(0.88),
  y: z.number().min(0.08).max(0.86),
  rotation: z.number().finite().min(-720).max(720),
});

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const payload = ornamentSchema.parse(await request.json());
    const db = getDb();
    const creator = await ensureProfile(user);
    const [roomOwner] = await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.roomSlug, payload.roomSlug), isNull(profiles.archivedAt)))
      .limit(1);
    if (!roomOwner) return Response.json({ error: "방을 찾지 못했어요." }, { status: 404 });

    const existing = await db
      .select({ id: decorations.id })
      .from(decorations)
      .where(eq(decorations.ownerId, roomOwner.userId))
      .limit(60);
    if (existing.length >= 60) {
      return Response.json({ error: "나무가 마음으로 가득 찼어요." }, { status: 409 });
    }

    const [decoration] = await db
      .insert(decorations)
      .values({
        id: crypto.randomUUID(),
        ownerId: roomOwner.userId,
        createdBy: creator.userId,
        kind: payload.kind,
        message: payload.kind === "note" ? payload.message : "",
        x: payload.x,
        y: payload.y,
        rotation: Math.round(((payload.rotation % 360) + 360) % 360),
        createdAt: new Date().toISOString(),
      })
      .returning();
    return Response.json({ decoration }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "장식 위치를 다시 골라주세요." }, { status: 400 });
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
