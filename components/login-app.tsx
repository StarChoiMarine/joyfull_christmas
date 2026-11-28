"use client";

import { LoaderCircle, LockKeyhole, TreePine } from "lucide-react";
import { FormEvent, useState } from "react";

export default function LoginApp({ returnTo }: { returnTo: string }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const payload = await response.json() as { error?: string; mustChangePassword?: boolean };
      if (!response.ok) throw new Error(payload.error || "로그인하지 못했어요.");
      window.location.href = payload.mustChangePassword
        ? `/change-password?return_to=${encodeURIComponent(returnTo)}`
        : returnTo;
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "로그인하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-emblem"><TreePine size={34} /></div>
        <span className="eyebrow">JOYFUL SOUND</span>
        <h1>기쁜나무에 들어가기</h1>
        <p>관리자에게 받은 아이디와 임시 비밀번호를 입력해 주세요.</p>
        <form onSubmit={submit} className="auth-form">
          <label>아이디<input autoComplete="username" value={loginId} onChange={(event) => setLoginId(event.target.value)} placeholder="member01" required /></label>
          <label>비밀번호<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="임시 비밀번호" required /></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <LockKeyhole size={18} />}로그인</button>
        </form>
        <a className="auth-admin-link" href={`/signin-with-chatgpt?return_to=${encodeURIComponent(returnTo)}`}>관리자 로그인</a>
      </section>
    </main>
  );
}
