import { and, count, desc, eq } from "drizzle-orm";
import { getDb } from "../db";
import {
  communityQts,
  profiles,
  qtLikes,
} from "../db/schema";
import type { ChatGPTUser } from "../app/chatgpt-auth";

const SEOUL_TIME_ZONE = "Asia/Seoul";

export function seoulDayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SEOUL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function seoulDayEndIso(dayKey = seoulDayKey()) {
  return new Date(`${dayKey}T23:59:59.999+09:00`).toISOString();
}

export async function getTodayCommunityQt(
  viewerId: string,
  dayKey = seoulDayKey(),
) {
  const db = getDb();
  const [qt] = await db
    .select({
      id: communityQts.id,
      dayKey: communityQts.dayKey,
      verseReference: communityQts.verseReference,
      summary: communityQts.summary,
      authorName: profiles.displayName,
      createdAt: communityQts.createdAt,
    })
    .from(communityQts)
    .innerJoin(profiles, eq(communityQts.authorId, profiles.userId))
    .where(eq(communityQts.dayKey, dayKey))
    .limit(1);

  if (!qt) return null;

  const [likeTotals, viewerLikes] = await Promise.all([
    db
      .select({ value: count(qtLikes.id) })
      .from(qtLikes)
      .where(eq(qtLikes.qtId, qt.id)),
    db
      .select({ id: qtLikes.id })
      .from(qtLikes)
      .where(and(eq(qtLikes.qtId, qt.id), eq(qtLikes.userId, viewerId)))
      .limit(1),
  ]);

  return {
    ...qt,
    likeCount: Number(likeTotals[0]?.value ?? 0),
    likedByMe: viewerLikes.length > 0,
  };
}

export async function ensureProfile(user: ChatGPTUser) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.userId))
    .limit(1);
  if (existing) return existing;

  const displayName = cleanDisplayName(user.displayName);
  const now = new Date().toISOString();
  const roomSlug = `tree-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const [profileCount] = await db.select({ value: count(profiles.userId) }).from(profiles);
  const [created] = await db
    .insert(profiles)
    .values({
      userId: user.userId,
      displayName,
      roomSlug,
      isAdmin: user.authSource === "chatgpt" && Number(profileCount?.value ?? 0) === 0,
      createdAt: now,
    })
    .onConflictDoNothing()
    .returning();

  if (created) {
    return created;
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.userId))
    .orderBy(desc(profiles.createdAt))
    .limit(1);
  if (!profile) throw new Error("프로필을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.");
  return profile;
}

export function cleanDisplayName(value: string) {
  const candidate = value.includes("@") ? value.split("@")[0] : value;
  const trimmed = candidate.trim().replace(/\s+/g, " ");
  return (trimmed || "기쁜 이웃").slice(0, 30);
}

export function publicError(error: unknown) {
  const message = error instanceof Error ? error.message : "알 수 없는 오류가 발생했어요.";
  if (message.includes("no such table")) {
    return "아직 데이터 공간을 준비하는 중이에요. 잠시 후 다시 시도해 주세요.";
  }
  if (message.startsWith("Failed query:")) {
    return "요청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
  return message;
}
