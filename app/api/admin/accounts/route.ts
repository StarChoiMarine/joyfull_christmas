import { asc, isNotNull } from "drizzle-orm";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { profiles } from "../../../../db/schema";
import { ensureProfile, publicError } from "../../../../lib/mvp";
import { createTemporaryPassword, hashPassword } from "../../../../lib/password-auth";

const ACCOUNT_COUNT = 20;

async function requireAdmin() {
  const user = await getChatGPTUser();
  if (!user) return { error: Response.json({ error: "로그인이 필요해요." }, { status: 401 }) };
  const profile = await ensureProfile(user);
  if (!profile.isAdmin) {
    return { error: Response.json({ error: "관리자만 계정을 발급할 수 있어요." }, { status: 403 }) };
  }
  return { profile };
}

async function accountList() {
  return getDb().select({
    userId: profiles.userId,
    displayName: profiles.displayName,
    loginId: profiles.loginId,
    mustChangePassword: profiles.mustChangePassword,
    createdAt: profiles.createdAt,
  }).from(profiles).where(isNotNull(profiles.loginId)).orderBy(asc(profiles.loginId));
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return Response.json({ accounts: await accountList() });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function POST() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const db = getDb();
    const existing = await accountList();
    const existingIds = new Set(existing.map((account) => account.loginId));
    const missing = Array.from({ length: ACCOUNT_COUNT }, (_, index) => {
      const number = String(index + 1).padStart(2, "0");
      return { loginId: `member${number}`, displayName: `팀원 ${number}` };
    }).filter((account) => !existingIds.has(account.loginId));

    if (missing.length === 0) {
      return Response.json({ accounts: existing, credentials: [], message: "20개 계정이 이미 모두 발급되어 있어요." });
    }

    const credentials = await Promise.all(missing.map(async (account) => {
      const temporaryPassword = createTemporaryPassword();
      const password = await hashPassword(temporaryPassword);
      return { ...account, temporaryPassword, ...password };
    }));

    const rows = credentials.map((account) => ({
      userId: `member_${crypto.randomUUID()}`,
      displayName: account.displayName,
      roomSlug: `tree-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      loginId: account.loginId,
      passwordHash: account.hash,
      passwordSalt: account.salt,
      mustChangePassword: true,
      isAdmin: false,
      createdAt: new Date().toISOString(),
    }));
    for (let index = 0; index < rows.length; index += 8) {
      await db.insert(profiles).values(rows.slice(index, index + 8));
    }

    return Response.json({
      accounts: await accountList(),
      credentials: credentials.map(({ loginId, displayName, temporaryPassword }) => ({ loginId, displayName, temporaryPassword })),
    }, { status: 201 });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
