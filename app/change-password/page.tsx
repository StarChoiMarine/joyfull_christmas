import { redirect } from "next/navigation";
import { getChatGPTUser, signInDestination } from "../chatgpt-auth";
import ChangePasswordApp from "../../components/change-password-app";

export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ return_to?: string | string[] }> }) {
  const params = await searchParams;
  const returnTo = signInDestination(params.return_to);
  const user = await getChatGPTUser();
  if (!user) redirect(`/login?return_to=${encodeURIComponent(returnTo)}`);
  if (!user.mustChangePassword) redirect(returnTo);
  return <ChangePasswordApp displayName={user.displayName} returnTo={returnTo} />;
}
