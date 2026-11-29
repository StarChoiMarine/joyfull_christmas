import LoginApp from "../../components/login-app";
import { signInDestination } from "../chatgpt-auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ return_to?: string | string[] }> }) {
  const params = await searchParams;
  return <LoginApp returnTo={signInDestination(params.return_to)} />;
}
