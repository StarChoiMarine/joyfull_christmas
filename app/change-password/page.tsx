import { redirect } from "next/navigation";
import { requireChatGPTUser, safeRelativeReturnPath } from "../chatgpt-auth";
import ChangePasswordApp from "../../components/change-password-app";

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const user = await requireChatGPTUser("/change-password");
  if (!user.mustChangePassword) redirect("/settings");
  const params = await searchParams;
  return <ChangePasswordApp displayName={user.displayName} returnTo={safeRelativeReturnPath(params.return_to ?? "/")} />;
}
