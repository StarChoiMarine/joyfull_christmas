import { requireChatGPTUser } from "../chatgpt-auth";
import AdminGinitoApp from "../../components/admin-ginito-app";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireChatGPTUser("/admin");
  return <AdminGinitoApp />;
}
