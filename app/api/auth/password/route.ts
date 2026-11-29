import { and, eq, exists, isNull, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { ACCOUNT_SESSION_COOKIE, getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { accountSessions, profiles } from "../../../../db/schema";
import { hashPassword, hashSessionToken, MIN_PASSWORD_LENGTH, verifyPassword } from "../../../../lib/password-auth";

const inputSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH, `새 비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 해요.`).max(200),
});

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  const token = (await cookies()).get(ACCOUNT_SESSION_COOKIE)?.value;
  if (!user || user.authSource !== "account" || !token) {
    return Response.json({ error: "팀원 계정으로 로그인해 주세요." }, { status: 401 });
  }
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "입력 내용을 확인해 주세요." }, { status: 400 });
  }
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.userId)).limit(1);
  if (!profile?.passwordHash || !profile.passwordSalt) {
    return Response.json({ error: "계정 정보를 찾지 못했어요." }, { status: 404 });
  }
  if (!(await verifyPassword(parsed.data.currentPassword, profile.passwordHash, profile.passwordSalt))) {
    return Response.json({ error: "현재 비밀번호가 올바르지 않아요." }, { status: 400 });
  }
  const next = await hashPassword(parsed.data.newPassword);
  const tokenHash = await hashSessionToken(token);
  const savedCredential = db.select({ id: profiles.userId }).from(profiles)
    .where(and(eq(profiles.userId, user.userId), eq(profiles.passwordHash, next.hash)));
  const [changed] = await db.batch([db.update(profiles).set({
    passwordHash: next.hash,
    passwordSalt: next.salt,
    mustChangePassword: false,
    failedLoginCount: 0,
    lockedUntil: null,
  }).where(and(eq(profiles.userId, user.userId), eq(profiles.passwordHash, profile.passwordHash), isNull(profiles.archivedAt)))
    .returning({ id: profiles.userId }),
  db.delete(accountSessions).where(and(
    eq(accountSessions.userId, user.userId),
    ne(accountSessions.tokenHash, tokenHash),
    exists(savedCredential),
  ))]);
  if (!changed.length) return Response.json({ error: "계정 정보가 바뀌었어요. 다시 로그인해 주세요." }, { status: 409 });
  return Response.json({ ok: true });
}

export async function PATCH() {
  const user = await getChatGPTUser();
  if (!user || user.authSource !== "account") {
    return Response.json({ error: "팀원 계정으로 로그인해 주세요." }, { status: 401 });
  }

  await getDb().update(profiles).set({ mustChangePassword: false }).where(and(
    eq(profiles.userId, user.userId),
    eq(profiles.mustChangePassword, true),
    isNull(profiles.archivedAt),
  ));
  return Response.json({ ok: true });
}
