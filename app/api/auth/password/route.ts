import { eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { profiles } from "../../../../db/schema";
import { hashPassword, verifyPassword } from "../../../../lib/password-auth";

const inputSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, "새 비밀번호는 10자 이상이어야 해요.").max(200)
    .regex(/[A-Za-z]/, "영문을 한 글자 이상 넣어 주세요.")
    .regex(/[0-9]/, "숫자를 한 글자 이상 넣어 주세요."),
});

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user || user.authSource !== "account") {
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
  await db.update(profiles).set({
    passwordHash: next.hash,
    passwordSalt: next.salt,
    mustChangePassword: false,
    failedLoginCount: 0,
    lockedUntil: null,
  }).where(eq(profiles.userId, user.userId));
  return Response.json({ ok: true });
}
