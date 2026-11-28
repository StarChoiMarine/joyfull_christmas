import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { mailItems, profiles } from "../../../db/schema";
import { ensureProfile, publicError } from "../../../lib/mvp";
import { defaultLetterOrnament, letterOrnamentKinds } from "../../../lib/room-items";

const privateMail = { "Cache-Control": "private, no-store" };

const mailSchema = z.object({
  roomSlug: z.string().min(4).max(80),
  kind: z.enum(["letter", "verse"]),
  stationery: z.enum(["cream", "snow", "forest", "rose"]).default("cream"),
  ornamentKind: z.enum(letterOrnamentKinds).default(defaultLetterOrnament),
  x: z.number().min(0.12).max(0.88),
  y: z.number().min(0.08).max(0.86),
  rotation: z.number().finite().min(-720).max(720),
  openOnChristmas: z.boolean().default(false),
  body: z.string().trim().min(2).max(1200),
  verseReference: z.string().trim().max(80).optional(),
  anonymous: z.boolean().default(false),
});

export async function GET(request: Request) {
  return getLetter(request, false);
}

export async function PATCH(request: Request) {
  return getLetter(request, true);
}

async function getLetter(request: Request, markRead: boolean) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401, headers: privateMail });
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "편지를 다시 골라주세요." }, { status: 400, headers: privateMail });
    const db = getDb();
    const addressedMail = and(eq(mailItems.id, id), eq(mailItems.recipientId, user.userId));
    const [mail] = await db.select().from(mailItems).where(addressedMail).limit(1);
    if (!mail) return Response.json({ error: "편지를 찾을 수 없어요." }, { status: 404, headers: privateMail });
    if (mail.openAt && Date.parse(mail.openAt) > Date.now()) {
      return Response.json({ letter: { isLocked: true, openAt: mail.openAt } }, { headers: privateMail });
    }
    if (markRead && mail.readAt === null) {
      await db.update(mailItems).set({ readAt: new Date().toISOString() })
        .where(and(addressedMail, isNull(mailItems.readAt)));
    }
    return Response.json({ letter: {
      isLocked: false,
      senderName: mail.senderName,
      body: mail.body,
      verseReference: mail.verseReference,
      createdAt: mail.createdAt,
    } }, { headers: privateMail });
  } catch {
    return Response.json({ error: "편지를 열지 못했어요." }, { status: 500, headers: privateMail });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const payload = mailSchema.parse(await request.json());
    if (payload.kind === "verse" && !payload.verseReference) {
      return Response.json({ error: "말씀의 장과 절을 적어주세요." }, { status: 400 });
    }

    const db = getDb();
    const sender = await ensureProfile(user);
    const [recipient] = await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.roomSlug, payload.roomSlug), isNull(profiles.archivedAt)))
      .limit(1);
    if (!recipient) return Response.json({ error: "방을 찾지 못했어요." }, { status: 404 });

    const [mail] = await db
      .insert(mailItems)
      .values({
        id: crypto.randomUUID(),
        recipientId: recipient.userId,
        senderId: sender.userId,
        senderName: payload.anonymous ? "익명의 친구" : sender.displayName,
        kind: payload.kind,
        stationery: payload.stationery,
        ornamentKind: payload.ornamentKind,
        x: payload.x,
        y: payload.y,
        rotation: Math.round(((payload.rotation % 360) + 360) % 360),
        openAt: payload.openOnChristmas ? nextChristmasOpenAt() : null,
        body: payload.body,
        verseReference: payload.kind === "verse" ? payload.verseReference : null,
        createdAt: new Date().toISOString(),
      })
      .returning();
    const { id, ornamentKind, x, y, rotation, openAt } = mail;
    return Response.json({ mail: { id, ornamentKind, x, y, rotation, openAt, isLocked: Boolean(openAt && Date.parse(openAt) > Date.now()), isUnread: recipient.userId === user.userId } },
      { status: 201, headers: privateMail });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "편지 내용을 다시 확인해 주세요." }, { status: 400 });
    }
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

function nextChristmasOpenAt() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const today = `${value.year}-${value.month}-${value.day}`;
  const year = Number(value.year) + (today > `${value.year}-12-25` ? 1 : 0);
  return new Date(`${year}-12-24T15:00:00.000Z`).toISOString();
}
