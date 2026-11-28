import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { ACCOUNT_SESSION_COOKIE } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { accountSessions } from "../../../../db/schema";
import { hashSessionToken } from "../../../../lib/password-auth";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_SESSION_COOKIE)?.value;
  if (token) {
    await getDb().delete(accountSessions).where(eq(accountSessions.tokenHash, await hashSessionToken(token)));
  }
  cookieStore.set(ACCOUNT_SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return Response.json({ ok: true });
}
