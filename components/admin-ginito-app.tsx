"use client";

import { Check, Clipboard, KeyRound, LoaderCircle, RefreshCw, ShieldCheck, Sparkles, TreePine, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from "react";
import { WeeklyRotationEditor } from "./weekly-rotation";
import PasswordField from "./password-field";

type Member = { userId: string; displayName: string; roomSlug: string };
type Match = {
  id: string;
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
  createdAt: string;
};
type AdminData = { members: Member[]; matches: Match[] };
type Account = { userId: string; displayName: string; loginId: string; mustChangePassword: boolean; createdAt: string };
type Credential = { displayName: string; loginId: string; temporaryPassword: string };

export default function AdminGinitoApp({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [data, setData] = useState<AdminData | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [rosterInput, setRosterInput] = useState("");
  const [initialPassword, setInitialPassword] = useState("");
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    const [matchResponse, accountResponse] = await Promise.all([
      fetch("/api/admin/matches", { cache: "no-store" }),
      fetch("/api/admin/accounts", { cache: "no-store" }),
    ]);
    const payload = (await matchResponse.json()) as AdminData & { error?: string };
    const accountPayload = (await accountResponse.json()) as { accounts?: Account[]; error?: string };
    if (!matchResponse.ok || !accountResponse.ok) {
      setError(payload.error || accountPayload.error || "관리자 정보를 불러오지 못했어요.");
      return;
    }
    setData(payload);
    setAccounts(accountPayload.accounts ?? []);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const createMatches = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/matches", { method: "POST" });
      const payload = (await response.json()) as AdminData & { error?: string };
      if (!response.ok) throw new Error(payload.error || "매칭을 만들지 못했어요.");
      setData(payload);
      setConfirming(false);
    } catch (matchError) {
      setError(matchError instanceof Error ? matchError.message : "매칭을 만들지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const issueAccounts = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const names = rosterInput.split(/[\n,]+/u).map((name) => name.trim()).filter(Boolean);
    if (!names.length || accountBusy) return;
    setAccountBusy(true);
    setError(null);
    setAccountMessage(null);
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names, initialPassword: initialPassword || undefined }),
      });
      const payload = await response.json() as { accounts?: Account[]; credentials?: Credential[]; message?: string; error?: string };
      if (!response.ok) throw new Error(payload.error || "계정을 발급하지 못했어요.");
      setAccounts(payload.accounts ?? []);
      setCredentials(payload.credentials ?? []);
      setRosterInput("");
      setInitialPassword("");
      setAccountMessage(payload.message ?? null);
      router.refresh();
      const matchResponse = await fetch("/api/admin/matches", { cache: "no-store" });
      if (matchResponse.ok) setData(await matchResponse.json() as AdminData);
    } catch (accountError) {
      setError(accountError instanceof Error ? accountError.message : "계정을 발급하지 못했어요.");
    } finally {
      setAccountBusy(false);
    }
  };

  const copyCredentials = async () => {
    const text = credentials.map((item) => `${item.displayName}\t${item.loginId}\t${item.temporaryPassword}`).join("\n");
    await navigator.clipboard.writeText(`이름\t아이디\t임시 비밀번호\n${text}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (!data && !error) {
    return <main className="loading-page"><LoaderCircle className="spin" size={42} /><p>기니또 명단을 준비하고 있어요</p></main>;
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar">
        <Link href="/" className="brand"><span className="brand-mark"><TreePine size={20} /></span><span><strong>기쁜트리</strong><small>관리자 공간</small></span></Link>
        <Link href="/" className="secondary-button">눈마을로 돌아가기</Link>
      </header>
      <div className="admin-content">
        <section className="admin-hero">
          <div><span className="eyebrow"><ShieldCheck size={16} /> 관리자 전용</span><h1>기니또 매칭</h1><p>모두가 자기 자신이 아닌 한 사람을 맡도록 공정하게 연결해요.</p></div>
          <div className="admin-count"><Users size={22} /><strong>{data?.members.length ?? 0}</strong><span>명 참여</span></div>
        </section>

        {error && <div className="admin-error" role="alert">{error}</div>}
        {children}
        <WeeklyRotationEditor />

        <section className="admin-panel account-panel">
          <div className="admin-panel-heading">
            <div><h2>팀원 로그인 계정</h2><p>이름이 로그인 아이디가 돼요. 첫 로그인에서 비밀번호를 변경해야 합니다.</p></div>
            <div className="account-actions"><span><strong>{accounts.length}</strong>명 발급</span><Link className="secondary-button" href="/login">로그인 화면</Link></div>
          </div>

          {data && (
            <form className="auth-form account-issue-form" onSubmit={issueAccounts}>
              <label>팀원 이름
                <textarea rows={3} placeholder="쉼표 또는 줄바꿈으로 구분" value={rosterInput} onChange={(event) => setRosterInput(event.target.value)} maxLength={1600} required />
              </label>
              <PasswordField label="공통 초기 비밀번호" autoComplete="new-password" placeholder="비워두면 각 계정에 자동 생성" value={initialPassword} onChange={(event) => setInitialPassword(event.target.value)} maxLength={200} />
              <button type="submit" className="primary-button" disabled={accountBusy || !rosterInput.trim()}>
                {accountBusy ? <LoaderCircle className="spin" size={17} /> : <KeyRound size={17} />}계정 발급
              </button>
              {accountMessage && <p className="settings-success" role="status">{accountMessage}</p>}
            </form>
          )}

          {credentials.length > 0 && (
            <div className="credential-sheet">
              <div className="credential-notice"><div><strong>지금 이 명단을 안전하게 보관해 주세요</strong><span>임시 비밀번호는 이 화면을 닫으면 다시 표시되지 않아요.</span></div><button type="button" onClick={() => void copyCredentials()}>{copied ? <Check size={17} /> : <Clipboard size={17} />}{copied ? "복사 완료" : "전체 복사"}</button></div>
              <div className="credential-table" role="table">
                <div className="credential-row credential-head" role="row"><span>이름</span><span>아이디</span><span>임시 비밀번호</span></div>
                {credentials.map((item) => <div className="credential-row" role="row" key={item.loginId}><strong>{item.displayName}</strong><code>{item.loginId}</code><code>{item.temporaryPassword}</code></div>)}
              </div>
            </div>
          )}

          {credentials.length === 0 && accounts.length > 0 && <div className="account-list">{accounts.map((account) => <span key={account.userId}><strong>{account.displayName}</strong><code>{account.loginId}</code><small>{account.mustChangePassword ? "첫 로그인 대기" : "비밀번호 변경 완료"}</small></span>)}</div>}
        </section>

        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><span className="eyebrow">CURRENT MATCH</span><h2>{data?.matches.length ? "현재 배정표" : "아직 매칭 전이에요"}</h2></div>
            {!confirming ? (
              <button type="button" className="primary-button" onClick={() => setConfirming(true)}><Sparkles size={18} />{data?.matches.length ? "다시 매칭" : "자동 매칭"}</button>
            ) : (
              <div className="admin-confirm">
                <span>{data?.matches.length ? "기존 배정이 새로 바뀌어요." : "지금 명단으로 배정할까요?"}</span>
                <button type="button" onClick={() => setConfirming(false)}>취소</button>
                <button type="button" className="primary-button" disabled={busy} onClick={() => void createMatches()}>{busy ? <LoaderCircle className="spin" size={17} /> : <RefreshCw size={17} />}확정</button>
              </div>
            )}
          </div>

          {data?.matches.length ? (
            <div className="match-grid">
              {data.matches.map((match) => (
                <article className="match-card" key={match.id}>
                  <span className="match-giver">{match.giverName}</span>
                  <span className="match-arrow" aria-hidden="true">↓</span>
                  <strong>{match.receiverName}</strong>
                  <small>의 기니또</small>
                </article>
              ))}
            </div>
          ) : (
            <div className="admin-empty"><span aria-hidden="true">🎄</span><strong>참여자 명단이 준비됐어요</strong><p>자동 매칭을 누르면 중복 없이 한 명씩 연결됩니다.</p></div>
          )}
        </section>

        <section className="admin-members">
          <div><span className="eyebrow">MEMBERS</span><h2>참여자 명단</h2></div>
          <div className="member-chips">{data?.members.map((member) => <span key={member.userId}>{member.displayName}</span>)}</div>
        </section>
      </div>
    </main>
  );
}
