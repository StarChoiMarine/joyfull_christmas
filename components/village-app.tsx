"use client";

import { BookOpen, Home, LoaderCircle, ShieldCheck, Sparkles, TreePine, X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import type { DailyQt } from "../lib/mvp";
import VillageView, { type VillageViewProps } from "./village-view";
import AccountActions from "./account-actions";

type VillageData = {
  viewer: { displayName: string; roomSlug: string; isAdmin: boolean };
  members: Array<{
    displayName: string;
    roomSlug: string;
    isMe: boolean;
    prayedToday: boolean;
    prayerCount: number;
  }>;
  dailyQts: DailyQt[];
  activity: VillageViewProps["activity"];
  missions: VillageViewProps["missions"];
};

export default function VillageApp({ isTeamAccount = false }: { isTeamAccount?: boolean }) {
  const [data, setData] = useState<VillageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<{ kind: "write" } | { kind: "read"; id: string } | null>(null);
  const selectedQt = modal?.kind === "read" ? data?.dailyQts.find((qt) => qt.id === modal.id) : undefined;
  const [qtReference, setQtReference] = useState("");
  const [qtSummary, setQtSummary] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const loadVillage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/village", { cache: "no-store" });
      const payload = (await response.json()) as VillageData & { error?: string };
      if (!response.ok) throw new Error(payload.error || "마을을 불러오지 못했어요.");
      setData(payload);
    } catch (villageError) {
      setError(villageError instanceof Error ? villageError.message : "마을을 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVillage();
    const refreshRestoredPage = (event: PageTransitionEvent) => {
      if (event.persisted) void loadVillage();
    };
    window.addEventListener("pageshow", refreshRestoredPage);
    return () => window.removeEventListener("pageshow", refreshRestoredPage);
  }, [loadVillage]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3_200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshActivity = async () => {
    try {
      const response = await fetch("/api/village", { cache: "no-store" });
      if (!response.ok) return;
      const { activity, missions } = await response.json() as VillageData;
      setData((current) => current && { ...current, activity, missions });
    } catch { /* The next village visit refreshes the score. */ }
  };

  const submitQt = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!qtReference.trim() || !qtSummary.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/qt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ verseReference: qtReference, summary: qtSummary }),
      });
      const payload = (await response.json()) as { dailyQt?: DailyQt; error?: string };
      const qt = payload.dailyQt;
      if (!response.ok || !qt) throw new Error(payload.error || "큐티를 올리지 못했어요.");
      setData((current) => current ? { ...current, dailyQts: [qt, ...current.dailyQts] } : current);
      setQtReference("");
      setQtSummary("");
      setModal({ kind: "read", id: qt.id });
      setToast("오늘의 묵상이 마을에 도착했어요.");
      void refreshActivity();
    } catch (qtError) {
      setToast(qtError instanceof Error ? qtError.message : "큐티를 올리지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const likeQt = async (qt: DailyQt) => {
    if (qt.likedByMe || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/qt/like", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qtId: qt.id }),
      });
      const payload = (await response.json()) as { likeCount?: number; likedByMe?: boolean; error?: string };
      if (!response.ok || !payload.likedByMe) {
        throw new Error(payload.error || "아멘을 전하지 못했어요.");
      }
      setData((current) => current ? {
        ...current,
        dailyQts: current.dailyQts.map((item) => item.id === qt.id
          ? { ...item, likeCount: payload.likeCount ?? item.likeCount + 1, likedByMe: true }
          : item),
      } : current);
      setToast("오늘의 묵상에 아멘으로 마음을 보탰어요.");
      void refreshActivity();
    } catch (likeError) {
      setToast(likeError instanceof Error ? likeError.message : "아멘을 전하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="loading-page" aria-live="polite">
        <div className="loading-tree"><TreePine size={54} /></div>
        <p>눈 덮인 마을의 불을 켜고 있어요</p>
        <span />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="status-page">
        <TreePine size={42} aria-hidden="true" />
        <h1>마을로 가는 길을 잠시 잃었어요</h1>
        <p>{error || "마을을 불러오지 못했어요."}</p>
        <button type="button" className="primary-button" onClick={() => void loadVillage()}>다시 시도</button>
      </main>
    );
  }

  return (
    <div className="village-shell">
      <header className="topbar village-topbar">
        <a href="/" className="brand" aria-label="기쁜트리 마을 홈">
          <span className="brand-mark"><TreePine size={20} /></span>
          <span><strong>기쁜트리</strong></span>
        </a>
        <div className="room-heading"><Sparkles size={15} /><span>기쁜소리 마을</span></div>
        <div className="topbar-actions">
          <AccountActions isTeamAccount={isTeamAccount} />
          {data.viewer.isAdmin && <a className="secondary-button village-admin-link" href="/admin"><ShieldCheck size={17} /><span>관리자</span></a>}
          <a className="share-button village-my-room" href={`/?room=${encodeURIComponent(data.viewer.roomSlug)}`}>
            <TreePine size={17} /><span>내 트리</span>
          </a>
        </div>
      </header>

      <VillageView
        viewer={data.viewer}
        members={data.members}
        dailyQts={data.dailyQts}
        activity={data.activity}
        missions={data.missions}
        busy={busy}
        onEnterRoom={(roomSlug) => { window.location.href = `/?room=${encodeURIComponent(roomSlug)}`; }}
        onWriteQt={() => setModal({ kind: "write" })}
        onOpenQt={(id) => setModal({ kind: "read", id })}
        onLikeQt={(qt) => void likeQt(qt)}
      />

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <section className="modal-card village-modal" role="dialog" aria-modal="true" aria-labelledby="village-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setModal(null)} aria-label="닫기"><X size={19} /></button>
            {selectedQt ? (
              <div className="verse-modal qt-detail-modal">
                <span className="modal-symbol"><BookOpen size={24} /></span>
                <p className="eyebrow">{selectedQt.authorName}님의 큐티나눔</p>
                <h2 id="village-modal-title">{selectedQt.verseReference}</h2>
                <div className="verse-paper"><p>{selectedQt.summary}</p></div>
                <button type="button" className={`primary-button full qt-amen-button ${selectedQt.likedByMe ? "is-liked" : ""}`} disabled={selectedQt.likedByMe || busy} onClick={() => void likeQt(selectedQt)}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />}
                  {selectedQt.likedByMe ? `아멘으로 함께했어요 · ${selectedQt.likeCount}` : `아멘 · ${selectedQt.likeCount}`}
                </button>
              </div>
            ) : (
              <form className="form-modal" onSubmit={(event) => void submitQt(event)}>
                <span className="modal-symbol"><BookOpen size={24} /></span>
                <h2 id="village-modal-title">큐티나눔 올리기</h2>
                <label><span>말씀 구절</span><input value={qtReference} onChange={(event) => setQtReference(event.target.value)} maxLength={80} placeholder="예: 요한복음 15:12" autoFocus required /></label>
                <label><span>묵상 나눔</span><textarea value={qtSummary} onChange={(event) => setQtSummary(event.target.value)} maxLength={800} rows={7} required /><small>{qtSummary.length}/800</small></label>
                <button type="submit" className="primary-button full" disabled={busy || qtReference.trim().length < 2 || qtSummary.trim().length < 4}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <BookOpen size={18} />} 큐티 올리기
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      <nav className="village-mobile-nav" aria-label="마을 빠른 메뉴">
        <a href="/" className="active"><TreePine size={19} /><span>마을</span></a>
        <a href={`/?room=${encodeURIComponent(data.viewer.roomSlug)}`}><Home size={19} aria-hidden="true" /><span>내 방</span></a>
      </nav>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
