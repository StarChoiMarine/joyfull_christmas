import { and, asc, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { profiles } from "../../../../db/schema";
import { ensureProfile, publicError } from "../../../../lib/mvp";
import { createTemporaryPassword, hashPassword } from "../../../../lib/password-auth";

const accountInput = z.object({
  names: z.array(z.string().trim().min(1).max(30).transform((name) => name.normalize("NFC"))).min(1).max(50),
  initialPassword: z.string().min(1).max(200).optional(),
});
const privateAccounts = { "Cache-Control": "private, no-store" };

async function requireAdmin() {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) return { error: Response.json({ error: "로그인이 필요해요." }, { status: 401 }) };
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
  }).from(profiles).where(and(isNotNull(profiles.loginId), isNull(profiles.archivedAt))).orderBy(asc(profiles.loginId));
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return Response.json({ accounts: await accountList() }, { headers: privateAccounts });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const input = accountInput.safeParse(await request.json().catch(() => null));
    if (!input.success) {
      return Response.json({ error: "1~30자 이름을 한 번에 최대 50명까지 입력해 주세요." }, { status: 400 });
    }

    const db = getDb();
    const existing = await accountList();
    const existingIds = new Set(existing.map((account) => account.loginId));
    const names = [...new Set(input.data.names)];
    const missing = names.filter((name) => !existingIds.has(name));

    if (missing.length === 0) {
      return Response.json({ accounts: existing, credentials: [], message: "입력한 이름의 계정이 이미 있어요." }, { headers: privateAccounts });
    }

    const credentials = [];
    const inserts = [];
    const createdAt = new Date().toISOString();
    for (let index = 0; index < missing.length; index += 8) {
      const group = await Promise.all(missing.slice(index, index + 8).map(async (name) => {
        const temporaryPassword = input.data.initialPassword ?? createTemporaryPassword();
        const password = await hashPassword(temporaryPassword);
        return {
          credential: { loginId: name, displayName: name, temporaryPassword },
          row: {
            userId: `member_${crypto.randomUUID()}`,
            displayName: name,
            roomSlug: `tree-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
            loginId: name,
            passwordHash: password.hash,
            passwordSalt: password.salt,
            mustChangePassword: true,
            createdAt,
          },
        };
      }));
      credentials.push(...group.map(({ credential }) => credential));
      inserts.push(db.insert(profiles).values(group.map(({ row }) => row))
        .onConflictDoNothing({ target: profiles.loginId })
        .returning({ loginId: profiles.loginId }));
    }

    const [first, ...rest] = inserts;
    const created = new Set((await db.batch([first, ...rest])).flat().map((account) => account.loginId));
    const issued = credentials.filter((account) => created.has(account.loginId));
    return Response.json({
      accounts: await accountList(),
      credentials: issued,
      message: issued.length ? `${issued.length}명에게 계정을 발급했어요.` : "입력한 이름의 계정이 이미 있어요.",
    }, { status: issued.length ? 201 : 200, headers: privateAccounts });
  } catch (error) {
    return Response.json({ error: publicError(error) }, { status: 500 });
  }
}
