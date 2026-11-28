import LoginApp from "../../components/login-app";
import { safeRelativeReturnPath } from "../chatgpt-auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const params = await searchParams;
  return <LoginApp returnTo={safeRelativeReturnPath(params.return_to ?? "/")} />;
}
