import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { jukeboxRecommendations, weeklyContiPlaylists } from "../../../db/schema";
import { jukeboxRecommendationsEnabled, youtubePlaylistId, youtubeVideoId } from "../../../lib/jukebox";
import { ensureProfile, seoulDayKey } from "../../../lib/mvp";
import { mondayOf } from "../../../lib/weekly-rotation";

const linkInput = z.object({ url: z.string().trim().max(2048) });
const contiInput = linkInput.extend({ week: z.string() });
const noStore = { "Cache-Control": "private, no-store" };

function errorResponse(error: string, status: number) {
  return Response.json({ error }, { status, headers: noStore });
}

async function getMember() {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) return null;
  const profile = await ensureProfile(user);
  return profile.archivedAt ? null : profile;
}

function currentWeek() {
  return mondayOf(seoulDayKey())!;
}

function recommendationRows(db: ReturnType<typeof getDb>) {
  return db.select({ videoId: jukeboxRecommendations.videoId })
    .from(jukeboxRecommendations).orderBy(asc(jukeboxRecommendations.id));
}

export async function GET() {
  try {
    const member = await getMember();
    if (!member) return errorResponse("로그인이 필요해요.", 401);
    const db = getDb();
    const week = currentWeek();
    const [[conti], rows] = await Promise.all([
      db.select({ playlistId: weeklyContiPlaylists.playlistId })
        .from(weeklyContiPlaylists).where(eq(weeklyContiPlaylists.week, week)).limit(1),
      jukeboxRecommendationsEnabled ? recommendationRows(db) : [],
    ]);
    return Response.json({
      week,
      isAdmin: member.isAdmin,
      playlistId: conti?.playlistId ?? null,
      recommendations: rows.map(({ videoId }) => videoId),
    }, { headers: noStore });
  } catch {
    return errorResponse("주크박스를 불러오지 못했어요.", 500);
  }
}

export async function PUT(request: Request) {
  try {
    const member = await getMember();
    if (!member) return errorResponse("로그인이 필요해요.", 401);
    if (!member.isAdmin) return errorResponse("이번 주 콘티는 관리자만 올릴 수 있어요.", 403);

    const input = contiInput.safeParse(await request.json().catch(() => null));
    if (!input.success) return errorResponse("유튜브 재생목록 링크를 확인해 주세요.", 400);
    const { url } = input.data;
    const week = currentWeek();
    if (input.data.week !== week) return errorResponse("주차가 바뀌었어요. 주크박스를 다시 열어 주세요.", 409);

    const db = getDb();
    const playlistId = youtubePlaylistId(url);
    if (url && !playlistId) return errorResponse("유튜브 재생목록 링크를 넣어 주세요.", 400);
    if (playlistId) {
      await db.insert(weeklyContiPlaylists).values({ week, playlistId })
        .onConflictDoUpdate({ target: weeklyContiPlaylists.week, set: { playlistId } });
    } else {
      await db.delete(weeklyContiPlaylists).where(eq(weeklyContiPlaylists.week, week));
    }
    return Response.json({ playlistId }, { headers: noStore });
  } catch {
    return errorResponse("이번 주 콘티를 저장하지 못했어요.", 500);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await getMember())) return errorResponse("로그인이 필요해요.", 401);
    if (!jukeboxRecommendationsEnabled) return errorResponse("찬양 추천은 준비 중이에요.", 503);
    const input = linkInput.safeParse(await request.json().catch(() => null));
    const videoId = input.success ? youtubeVideoId(input.data.url) : null;
    if (!videoId) return errorResponse("추천할 곡의 유튜브 영상 링크를 넣어 주세요.", 400);

    const db = getDb();
    const [added, rows] = await db.batch([
      db.insert(jukeboxRecommendations).values({ videoId }).onConflictDoNothing().returning({ videoId: jukeboxRecommendations.videoId }),
      recommendationRows(db),
    ]);
    return Response.json({ added: added.length > 0, recommendations: rows.map((row) => row.videoId) }, { headers: noStore });
  } catch {
    return errorResponse("추천곡을 추가하지 못했어요.", 500);
  }
}
