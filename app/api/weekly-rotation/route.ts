import { asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { profiles, weeklyRotations } from "../../../db/schema";
import { ensureProfile, seoulDayKey } from "../../../lib/mvp";
import { mondayOf, rotationRoles } from "../../../lib/weekly-rotation";

const roleIds = new Set<string>(rotationRoles.map((role) => role.id));
const currentWeek = () => mondayOf(seoulDayKey())!;
const inputSchema = z.object({ week: z.string(), assignments: z.record(z.string()) });

function withBassAssignment(assignments: Record<string, string>) {
  const { electric, ...current } = assignments;
  if (electric && !current.bass) current.bass = electric;
  return current;
}

export async function GET(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    const editing = new URL(request.url).searchParams.get("edit") === "1";
    const week = currentWeek();
    const db = getDb();
    if (editing && !(await ensureProfile(user)).isAdmin) return Response.json({ error: "관리자만 등록할 수 있어요." }, { status: 403 });
    const [rotation] = await db.select().from(weeklyRotations).where(eq(weeklyRotations.week, week)).limit(1);
    const members = await db.select({ id: profiles.userId, name: profiles.displayName })
      .from(profiles).where(isNull(profiles.archivedAt)).orderBy(asc(profiles.displayName));
    const names = new Map(members.map((member) => [member.id, member.name]));
    const enabledAssignments = Object.fromEntries(Object.entries(rotation?.assignments ?? {})
      .filter(([, id]) => names.has(id)));
    const assignments = Object.fromEntries(Object.entries(withBassAssignment(enabledAssignments))
      .filter(([role]) => roleIds.has(role)));
    if (editing) return Response.json({ week, assignments, members });
    const roster = Object.fromEntries(Object.entries(assignments).flatMap(([role, id]) => {
      const name = names.get(id);
      return name && roleIds.has(role) ? [[role, name]] : [];
    }));
    return Response.json({ week, roster });
  } catch {
    return Response.json({ error: "이번 주 로테를 불러오지 못했어요." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getChatGPTUser();
    if (!user || user.mustChangePassword) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });
    if (!(await ensureProfile(user)).isAdmin) return Response.json({ error: "관리자만 등록할 수 있어요." }, { status: 403 });
    const input = inputSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return Response.json({ error: "역할 배정을 확인해 주세요." }, { status: 400 });
    const week = currentWeek();
    if (input.data.week !== week) return Response.json({ error: "주차가 바뀌었어요. 화면을 새로고침해 주세요." }, { status: 409 });
    const assignments = withBassAssignment(input.data.assignments);
    const db = getDb();
    const members = await db.select({ id: profiles.userId }).from(profiles).where(isNull(profiles.archivedAt));
    const memberIds = new Set(members.map(({ id }) => id));
    if (!Object.entries(assignments).every(([role, id]) => roleIds.has(role) && memberIds.has(id))) {
      return Response.json({ error: "역할과 팀원을 확인해 주세요." }, { status: 400 });
    }
    await db.insert(weeklyRotations).values({ week, assignments }).onConflictDoUpdate({
      target: weeklyRotations.week,
      set: { assignments },
    });
    return Response.json({ week, assignments });
  } catch {
    return Response.json({ error: "이번 주 로테를 저장하지 못했어요." }, { status: 500 });
  }
}
