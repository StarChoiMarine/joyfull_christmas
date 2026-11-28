import { requireChatGPTUser } from "../chatgpt-auth";
import ChangePasswordApp from "../../components/change-password-app";

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const user = await requireChatGPTUser("/change-password");
  const params = await searchParams;
  return <ChangePasswordApp displayName={user.displayName} returnTo={safeReturnTo(params.return_to)} />;
}

function safeReturnTo(value?: string) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}
