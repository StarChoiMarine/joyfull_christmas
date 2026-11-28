import LoginApp from "../../components/login-app";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const params = await searchParams;
  return <LoginApp returnTo={safeReturnTo(params.return_to)} />;
}

function safeReturnTo(value?: string) {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}
