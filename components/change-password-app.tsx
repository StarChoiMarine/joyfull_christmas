"use client";

import { Check, LoaderCircle, TreePine } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { MIN_PASSWORD_LENGTH } from "../lib/password-auth";
import PasswordField from "./password-field";

export function PasswordForm({ onSuccess }: { onSuccess?: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    if (newPassword !== confirmPassword) {
      setError("새 비밀번호가 서로 같지 않아요.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "비밀번호를 바꾸지 못했어요.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaved(true);
      onSuccess?.();
    } catch (passwordError) {
      setError(passwordError instanceof Error ? passwordError.message : "비밀번호를 바꾸지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="auth-form">
      <PasswordField label="현재 비밀번호" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} maxLength={200} required />
      <PasswordField label="새 비밀번호" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={200} required />
      <PasswordField label="새 비밀번호 확인" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={200} required />
      {error && <div className="auth-error" role="alert">{error}</div>}
      {saved && <div className="settings-success" role="status">비밀번호를 변경했어요.</div>}
      <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <Check size={18} />}비밀번호 저장</button>
    </form>
  );
}

export default function ChangePasswordApp({ displayName, returnTo }: { displayName: string; returnTo: string }) {
  const router = useRouter();
  const switchAccount = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-emblem"><TreePine size={34} /></div>
        <span className="eyebrow">WELCOME, {displayName}</span>
        <h1>나만의 비밀번호 만들기</h1>
        <p>첫 로그인에는 임시 비밀번호를 바꿔야 해요. 새 비밀번호는 {MIN_PASSWORD_LENGTH}자 이상으로 만들어 주세요.</p>
        <PasswordForm onSuccess={() => { window.location.href = returnTo; }} />
        <button type="button" className="auth-admin-link" onClick={() => void switchAccount()}>다른 계정으로 로그인</button>
      </section>
    </main>
  );
}
