import { eq } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { profiles } from "../../../../db/schema";
import { ensureProfile } from "../../../../lib/mvp";

const profileInput = z.object({ displayName: z.string().trim().min(1).max(30) });

export async function PATCH(request: Request) {
  const user = await getChatGPTUser();
  if (!user || user.mustChangePassword) {
    return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
  }
  const result = profileInput.safeParse(await request.json().catch(() => null));
  if (!result.success) {
    return Response.json({ error: "닉네임을 1~30자로 입력해 주세요." }, { status: 400 });
  }

  try {
    await ensureProfile(user);
    const [profile] = await getDb().update(profiles)
      .set({ displayName: result.data.displayName })
      .where(eq(profiles.userId, user.userId))
      .returning({ displayName: profiles.displayName });
    if (profile) return Response.json(profile);
  } catch (error) {
    console.error("Unable to update profile", error);
  }

  return Response.json({ error: "닉네임을 저장하지 못했어요." }, { status: 500 });
}
