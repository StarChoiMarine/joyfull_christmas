import { and, eq, isNull, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { ACCOUNT_SESSION_COOKIE } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { accountSessions, profiles } from "../../../../db/schema";
import { createSessionToken, hashSessionToken, verifyPassword } from "../../../../lib/password-auth";

const inputSchema = z.object({
  loginId: z.string().trim().min(1).max(40).transform((value) => value.normalize("NFC")),
  password: z.string().min(1).max(200),
});

const SESSION_SECONDS = 60 * 60 * 24 * 7;

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "아이디와 비밀번호를 확인해 주세요." }, { status: 400 });
  }

  const db = getDb();
  const [profile] = await db.select().from(profiles)
    .where(and(eq(profiles.loginId, parsed.data.loginId), isNull(profiles.archivedAt))).limit(1);
  const genericError = () => Response.json({ error: "아이디 또는 비밀번호가 올바르지 않아요." }, { status: 401 });
  if (!profile?.passwordHash || !profile.passwordSalt) return genericError();

  const now = Date.now();
  if (profile.lockedUntil && new Date(profile.lockedUntil).getTime() > now) {
    return Response.json({ error: "로그인이 잠시 잠겼어요. 15분 뒤 다시 시도해 주세요." }, { status: 429 });
  }

  const valid = await verifyPassword(parsed.data.password, profile.passwordHash, profile.passwordSalt);
  const unchanged = and(eq(profiles.userId, profile.userId), eq(profiles.passwordHash, profile.passwordHash), isNull(profiles.archivedAt));
  if (!valid) {
    const failures = profile.failedLoginCount + 1;
    await db.update(profiles).set({
      failedLoginCount: failures >= 5 ? 0 : failures,
      lockedUntil: failures >= 5 ? new Date(now + 15 * 60 * 1000).toISOString() : null,
    }).where(unchanged);
    return genericError();
  }

  const token = createSessionToken();
  const tokenHash = await hashSessionToken(token);
  const expiresAt = new Date(now + SESSION_SECONDS * 1000).toISOString();
  const session = await db.run(sql`
    insert into ${accountSessions} (token_hash, user_id, expires_at)
    select ${tokenHash}, ${profiles.userId}, ${expiresAt} from ${profiles} where ${unchanged}
  `);
  if (!session.meta.changes) return genericError();
  await db.update(profiles).set({ failedLoginCount: 0, lockedUntil: null }).where(unchanged);

  (await cookies()).set(ACCOUNT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return Response.json({ mustChangePassword: profile.mustChangePassword });
}
