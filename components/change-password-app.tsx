"use client";

import { Check, LoaderCircle, TreePine } from "lucide-react";
import { FormEvent, useState } from "react";
import { MIN_PASSWORD_LENGTH } from "../lib/password-auth";
import PasswordField from "./password-field";

export function PasswordForm({ onSuccess, firstLogin = false }: { onSuccess?: () => void; firstLogin?: boolean }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [action, setAction] = useState<"save" | "continue" | "switch" | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (action) return;
    setSaved(false);
    if (newPassword !== confirmPassword) {
      setError("새 비밀번호가 서로 같지 않아요.");
      return;
    }
    setAction("save");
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
      setAction(null);
    }
  };

  const finishFirstLogin = async (next: "continue" | "switch") => {
    if (action) return;
    setAction(next);
    setError(null);
    const keepingPassword = next === "continue";
    const errorMessage = keepingPassword ? "계속할 수 없어요. 다시 시도해 주세요." : "로그아웃하지 못했어요. 다시 시도해 주세요.";
    try {
      const response = await fetch(keepingPassword ? "/api/auth/password" : "/api/auth/logout", {
        method: keepingPassword ? "PATCH" : "POST",
      });
      if (!response.ok) throw new Error(errorMessage);
      if (keepingPassword) onSuccess?.();
      else window.location.replace("/login");
    } catch {
      setError(errorMessage);
    } finally {
      setAction(null);
    }
  };

  return (
    <form onSubmit={submit} className="auth-form">
      <PasswordField label="현재 비밀번호" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} maxLength={200} required />
      <PasswordField label="새 비밀번호" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={200} required />
      <PasswordField label="새 비밀번호 확인" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={MIN_PASSWORD_LENGTH} maxLength={200} required />
      {error && <div className="auth-error" role="alert">{error}</div>}
      {saved && <div className="settings-success" role="status">비밀번호를 변경했어요.</div>}
      <button className="primary-button auth-submit" type="submit" disabled={action !== null}>{action === "save" ? <LoaderCircle className="spin" size={18} /> : <Check size={18} />}비밀번호 저장</button>
      {firstLogin && (
        <>
          <button className="secondary-button auth-submit" type="button" disabled={action !== null} onClick={() => void finishFirstLogin("continue")}>
            {action === "continue" && <LoaderCircle className="spin" size={18} />}
            이 비밀번호로 계속하기
          </button>
          <button type="button" className="auth-admin-link auth-switch-account" disabled={action !== null} onClick={() => void finishFirstLogin("switch")}>다른 계정으로 로그인</button>
        </>
      )}
    </form>
  );
}

export default function ChangePasswordApp({ displayName, returnTo }: { displayName: string; returnTo: string }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-emblem"><TreePine size={34} /></div>
        <span className="eyebrow">WELCOME, {displayName}</span>
        <h1>나만의 비밀번호 만들기</h1>
        <p>지금 비밀번호로 계속하거나 {MIN_PASSWORD_LENGTH}자 이상의 새 비밀번호를 설정할 수 있어요.</p>
        <PasswordForm firstLogin onSuccess={() => { window.location.replace(returnTo); }} />
      </section>
    </main>
  );
}
