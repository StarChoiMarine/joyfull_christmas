import { cookies, headers } from "next/headers";
import { env } from "cloudflare:workers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../db";
import { accountSessions, profiles } from "../db/schema";
import { hashSessionToken } from "../lib/password-auth";

export type ChatGPTUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
  loginId: string | null;
  mustChangePassword: boolean;
  authSource: "account" | "chatgpt";
};

const USER_ID_HEADER = "oai-authenticated-user-id";
const USER_EMAIL_HEADER = "oai-authenticated-user-email";
const USER_FULL_NAME_HEADER = "oai-authenticated-user-full-name";
const USER_FULL_NAME_ENCODING_HEADER =
  "oai-authenticated-user-full-name-encoding";
const PERCENT_ENCODED_UTF8 = "percent-encoded-utf-8";
const SIGN_IN_PATH = "/signin-with-chatgpt";
const SIGN_OUT_PATH = "/signout-with-chatgpt";
const CALLBACK_PATH = "/callback";
export const ACCOUNT_SESSION_COOKIE = "gippeun_session";

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  const sessionUser = await getAccountSessionUser();
  if (sessionUser) return sessionUser;
  if (env.JOYFUL_TREE_ACCOUNT_ONLY === "true") return null;

  const requestHeaders = await headers();
  const userId = requestHeaders.get(USER_ID_HEADER);
  const email = requestHeaders.get(USER_EMAIL_HEADER);
  if (!userId || !email) return null;
  const [profile] = await getDb().select({ archivedAt: profiles.archivedAt })
    .from(profiles).where(eq(profiles.userId, userId)).limit(1);
  if (profile?.archivedAt) return null;

  const encodedFullName = requestHeaders.get(USER_FULL_NAME_HEADER);
  const fullName =
    encodedFullName &&
    requestHeaders.get(USER_FULL_NAME_ENCODING_HEADER) === PERCENT_ENCODED_UTF8
      ? safeDecodeURIComponent(encodedFullName)
      : null;

  return {
    userId,
    displayName: fullName ?? email,
    email,
    fullName,
    loginId: null,
    mustChangePassword: false,
    authSource: "chatgpt",
  };
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) {
    if (user.mustChangePassword && returnTo !== "/change-password") {
      redirect(`/change-password?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`);
    }
    return user;
  }

  redirect(`/login?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`);
}

export function chatGPTSignInPath(returnTo: string): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function chatGPTSignOutPath(returnTo = "/"): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local" || url.pathname.startsWith("//")) return "/";
  if (isReservedAuthPath(url.pathname)) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

export function signInDestination(value?: string | string[]): string {
  const path = safeRelativeReturnPath(typeof value === "string" ? value : "/");
  const pathname = path.split(/[?#]/, 1)[0].replace(/\/+$/, "");
  return ["/login", "/change-password", "/settings"].includes(pathname) ? "/" : path;
}

function isReservedAuthPath(pathname: string): boolean {
  return (
    pathname === SIGN_IN_PATH ||
    pathname === SIGN_OUT_PATH ||
    pathname === CALLBACK_PATH
  );
}

async function getAccountSessionUser(): Promise<ChatGPTUser | null> {
  const token = (await cookies()).get(ACCOUNT_SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = await hashSessionToken(token);
  const db = getDb();
  const [session] = await db
    .select({
      userId: profiles.userId,
      displayName: profiles.displayName,
      loginId: profiles.loginId,
      mustChangePassword: profiles.mustChangePassword,
    })
    .from(accountSessions)
    .innerJoin(profiles, eq(accountSessions.userId, profiles.userId))
    .where(and(eq(accountSessions.tokenHash, tokenHash), gt(accountSessions.expiresAt, new Date().toISOString()), isNull(profiles.archivedAt)))
    .limit(1);
  if (!session || !session.loginId) return null;
  return {
    userId: session.userId,
    displayName: session.displayName,
    email: `${session.loginId}@gippeunnamu.local`,
    fullName: session.displayName,
    loginId: session.loginId,
    mustChangePassword: session.mustChangePassword,
    authSource: "account",
  };
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
