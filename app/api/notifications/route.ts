import { and, count, desc, eq, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { notifications } from "../../../db/schema";
import { ensureProfile } from "../../../lib/mvp";

const privateResponse = { "Cache-Control": "private, no-store" };
const notificationId = z.number().int().positive().safe();
const readInput = z.union([z.object({ id: notificationId }), z.object({ through: notificationId })]);

export async function GET() {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) {
    return Response.json({ error: "로그인이 필요해요." }, { status: 401, headers: privateResponse });
  }

  const profile = await ensureProfile(user);
  const db = getDb();
  const unreadForRecipient = and(eq(notifications.recipientId, user.userId), isNull(notifications.readAt));
  const [items, [unread]] = await db.batch([
    db.select({
      id: notifications.id,
      kind: notifications.kind,
      createdAt: notifications.createdAt,
    }).from(notifications).where(unreadForRecipient).orderBy(desc(notifications.id)).limit(30),
    db.select({ total: count() }).from(notifications).where(unreadForRecipient),
  ]);

  return Response.json({
    items,
    unreadCount: unread?.total ?? 0,
    roomSlug: profile.roomSlug,
  }, { headers: privateResponse });
}

export async function PATCH(request: Request) {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) {
    return Response.json({ error: "로그인이 필요해요." }, { status: 401, headers: privateResponse });
  }

  const input = readInput.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return Response.json({ error: "알림을 다시 열어 주세요." }, { status: 400, headers: privateResponse });
  }

  await getDb().update(notifications).set({ readAt: new Date().toISOString() }).where(and(
    eq(notifications.recipientId, user.userId),
    "id" in input.data ? eq(notifications.id, input.data.id) : lte(notifications.id, input.data.through),
    isNull(notifications.readAt),
  ));
  return new Response(null, { status: 204, headers: privateResponse });
}
