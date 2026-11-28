"use client";

import { ArrowLeft, Check, Settings, TreePine } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PasswordForm } from "./change-password-app";
import { MIN_PASSWORD_LENGTH } from "../lib/password-auth";

export default function SettingsApp({
  initialDisplayName,
  canChangePassword,
  roomSlug,
}: {
  initialDisplayName: string;
  canChangePassword: boolean;
  roomSlug: string;
}) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savedName, setSavedName] = useState(initialDisplayName);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = displayName.trim();

  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !name || name === savedName) return;
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: name }),
      });
      const payload = await response.json() as { displayName?: string; error?: string };
      if (!response.ok || !payload.displayName) {
        throw new Error(payload.error || "닉네임을 저장하지 못했어요.");
      }
      setDisplayName(payload.displayName);
      setSavedName(payload.displayName);
      setSaved(true);
    } catch (profileError) {
      setError(profileError instanceof Error ? profileError.message : "닉네임을 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page settings-page">
      <div className="auth-card settings-card">
        <nav className="settings-nav" aria-label="이동">
          <a className="text-link" href="/"><ArrowLeft size={16} aria-hidden="true" /> 마을</a>
          <a className="text-link" href={`/?room=${encodeURIComponent(roomSlug)}`}><TreePine size={16} aria-hidden="true" /> 내 방</a>
        </nav>
        <h1><Settings size={26} aria-hidden="true" /> 환경설정</h1>
        <section className="settings-section" aria-labelledby="profile-heading">
          <h2 id="profile-heading">프로필</h2>
          <form className="auth-form" onSubmit={saveName}>
            <label>닉네임
              <input type="text" autoComplete="nickname" value={displayName} maxLength={30} required disabled={busy} onChange={(event) => {
                setDisplayName(event.target.value);
                setSaved(false);
                setError(null);
              }} />
            </label>
            {error && <div className="auth-error" role="alert">{error}</div>}
            {saved && <div className="settings-success" role="status">닉네임을 저장했어요.</div>}
            <button type="submit" className="primary-button auth-submit" disabled={busy || !name || name === savedName}>
              <Check size={18} aria-hidden="true" /> {busy ? "저장 중…" : "닉네임 저장"}
            </button>
          </form>
        </section>
        <section className="settings-section" aria-labelledby="password-heading">
          <h2 id="password-heading">비밀번호 변경</h2>
          {canChangePassword ? (
            <>
              <p>새 비밀번호는 {MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.</p>
              <PasswordForm />
            </>
          ) : (
            <p>비밀번호를 바꾸려면 <a className="settings-login-link" href="/login?return_to=%2Fsettings">발급받은 팀원 계정으로 로그인</a>해 주세요.</p>
          )}
        </section>
      </div>
    </main>
  );
}
