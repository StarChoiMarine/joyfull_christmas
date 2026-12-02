import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import AdminGinitoApp from "../../components/admin-ginito-app";
import AdminMissionPanel from "../../components/admin-mission-panel";
import { ensureProfile } from "../../lib/mvp";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireChatGPTUser("/admin");
  if (!(await ensureProfile(user)).isAdmin) redirect("/");
  return <AdminGinitoApp><AdminMissionPanel /></AdminGinitoApp>;
}
