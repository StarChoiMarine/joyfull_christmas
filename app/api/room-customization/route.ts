import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { roomCustomizations } from "../../../db/schema";
import { ensureProfile } from "../../../lib/mvp";
import { roomItemKinds, roomItemLimit, roomPropBounds } from "../../../lib/room-items";

const schema = z.object({
  items: z.array(z.object({
    kind: z.enum(roomItemKinds),
    x: z.number().min(roomPropBounds.xMin).max(roomPropBounds.xMax),
    y: z.number().min(roomPropBounds.yMin).max(roomPropBounds.yMax),
    scale: z.number().min(roomPropBounds.scaleMin).max(roomPropBounds.scaleMax),
  })).max(roomItemLimit).refine((items) => new Set(items.map(({ kind }) => kind)).size === items.length),
});

export async function PUT(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const input = schema.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "방에 놓을 소품을 다시 골라주세요." }, { status: 400 });
    const owner = await ensureProfile(user);
    const { items } = input.data;
    await getDb().insert(roomCustomizations).values({ ownerId: owner.userId, items })
      .onConflictDoUpdate({ target: roomCustomizations.ownerId, set: { items } });
    return Response.json({ items });
  } catch {
    return Response.json({ error: "방꾸미기를 저장하지 못했어요." }, { status: 500 });
  }
}
