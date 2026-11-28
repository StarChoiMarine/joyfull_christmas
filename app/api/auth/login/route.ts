import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { ACCOUNT_SESSION_COOKIE } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { accountSessions, profiles } from "../../../../db/schema";
import { createSessionToken, hashSessionToken, verifyPassword } from "../../../../lib/password-auth";

const inputSchema = z.object({
  loginId: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(200),
});

const SESSION_SECONDS = 60 * 60 * 24 * 7;

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "아이디와 비밀번호를 확인해 주세요." }, { status: 400 });
  }

  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.loginId, parsed.data.loginId)).limit(1);
  const genericError = () => Response.json({ error: "아이디 또는 비밀번호가 올바르지 않아요." }, { status: 401 });
  if (!profile?.passwordHash || !profile.passwordSalt) return genericError();

  const now = Date.now();
  if (profile.lockedUntil && new Date(profile.lockedUntil).getTime() > now) {
    return Response.json({ error: "로그인이 잠시 잠겼어요. 15분 뒤 다시 시도해 주세요." }, { status: 429 });
  }

  const valid = await verifyPassword(parsed.data.password, profile.passwordHash, profile.passwordSalt);
  if (!valid) {
    const failures = profile.failedLoginCount + 1;
    await db.update(profiles).set({
      failedLoginCount: failures >= 5 ? 0 : failures,
      lockedUntil: failures >= 5 ? new Date(now + 15 * 60 * 1000).toISOString() : null,
    }).where(eq(profiles.userId, profile.userId));
    return genericError();
  }

  const token = createSessionToken();
  const expiresAt = new Date(now + SESSION_SECONDS * 1000).toISOString();
  await Promise.all([
    db.update(profiles).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(profiles.userId, profile.userId)),
    db.insert(accountSessions).values({ tokenHash: await hashSessionToken(token), userId: profile.userId, expiresAt }),
  ]);

  (await cookies()).set(ACCOUNT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return Response.json({ mustChangePassword: profile.mustChangePassword });
}
