import { asc, inArray, isNull, or } from "drizzle-orm";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { ginitoMatches, profiles } from "../../../../db/schema";
import { ensureProfile, publicError } from "../../../../lib/mvp";

async function requireAdmin() {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) return { error: Response.json({ error: "로그인이 필요해요." }, { status: 401 }) };
  const profile = await ensureProfile(user);
  if (!profile.isAdmin) {
    return { error: Response.json({ error: "관리자만 기니또 매칭을 관리할 수 있어요." }, { status: 403 }) };
  }
  return { profile };
}

function matchingMembers() {
  return getDb().select({
    userId: profiles.userId,
    displayName: profiles.displayName,
    roomSlug: profiles.roomSlug,
  }).from(profiles).where(isNull(profiles.archivedAt)).orderBy(asc(profiles.displayName), asc(profiles.userId)).limit(250);
}

async function adminPayload() {
  const db = getDb();
  const [members, matches] = await Promise.all([
    matchingMembers(),
    db.select().from(ginitoMatches).orderBy(asc(ginitoMatches.createdAt)),
  ]);
  const names = new Map(members.map((member) => [member.userId, member.displayName]));
  return {
    members,
    matches: matches.filter((match) => names.has(match.giverId) && names.has(match.receiverId)).map((match) => ({
      id: match.id,
      giverId: match.giverId,
      giverName: names.get(match.giverId) ?? "알 수 없음",
      receiverId: match.receiverId,
      receiverName: names.get(match.receiverId) ?? "알 수 없음",
      createdAt: match.createdAt,
    })),
  };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return Response.json(await adminPayload(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function POST() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const db = getDb();
    const members = await matchingMembers();
    if (members.length < 2) {
      return Response.json({ error: "기니또 매칭에는 두 명 이상이 필요해요." }, { status: 400 });
    }

    const shuffled = shuffle([...members]);
    const createdAt = new Date().toISOString();
    const assignments = shuffled.map((giver, index) => ({
      id: crypto.randomUUID(),
      giverId: giver.userId,
      receiverId: shuffled[(index + 1) % shuffled.length].userId,
      createdAt,
    }));
    // Keep each insert below D1's parameter limit and replace the list atomically.
    const inserts = [];
    for (let start = 0; start < assignments.length; start += 20) {
      inserts.push(db.insert(ginitoMatches).values(assignments.slice(start, start + 20)));
    }
    const activeMemberIds = db.select({ id: profiles.userId }).from(profiles).where(isNull(profiles.archivedAt));
    await db.batch([db.delete(ginitoMatches).where(or(
      inArray(ginitoMatches.giverId, activeMemberIds),
      inArray(ginitoMatches.receiverId, activeMemberIds),
    )), ...inserts]);
    return Response.json(await adminPayload(), { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

function shuffle<T>(items: T[]) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    const target = values[0] % (index + 1);
    [items[index], items[target]] = [items[target], items[index]];
  }
  return items;
}
