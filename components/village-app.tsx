"use client";

import { BookOpen, LoaderCircle, Mail, ShieldCheck, Sparkles, TreePine, X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import VillageView, { type VillageActivity } from "./village-view";
import AccountActions from "./account-actions";

type DailyQt = {
  id: string;
  dayKey: string;
  authorName: string;
  verseReference: string;
  summary: string;
  likeCount: number;
  likedByMe: boolean;
};

type VillageData = {
  viewer: { displayName: string; roomSlug: string; isAdmin: boolean };
  members: Array<{
    displayName: string;
    roomSlug: string;
    isMe: boolean;
    prayedToday: boolean;
    prayerCount: number;
  }>;
  dailyQt: DailyQt | null;
  activity: VillageActivity[];
};

export default function VillageApp({ isTeamAccount = false }: { isTeamAccount?: boolean }) {
  const [data, setData] = useState<VillageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"qtForm" | "qtDetail" | null>(null);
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
  }, [loadVillage]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3_200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openQt = () => setModal(data?.dailyQt ? "qtDetail" : "qtForm");

  const refreshActivity = async () => {
    try {
      const response = await fetch("/api/village", { cache: "no-store" });
      if (!response.ok) return;
      const { activity } = await response.json() as VillageData;
      setData((current) => current && { ...current, activity });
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
      if (!response.ok || !payload.dailyQt) {
        throw new Error(payload.error || "오늘의 QT를 나누지 못했어요.");
      }
      setData((current) => current ? { ...current, dailyQt: payload.dailyQt! } : current);
      setQtReference("");
      setQtSummary("");
      setModal("qtDetail");
      setToast("오늘의 묵상이 마을에 도착했어요.");
      void refreshActivity();
    } catch (qtError) {
      setToast(qtError instanceof Error ? qtError.message : "오늘의 QT를 나누지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const likeQt = async () => {
    if (!data?.dailyQt || data.dailyQt.likedByMe || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/qt/like", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qtId: data.dailyQt.id }),
      });
      const payload = (await response.json()) as { likeCount?: number; likedByMe?: boolean; error?: string };
      if (!response.ok || !payload.likedByMe) {
        throw new Error(payload.error || "아멘을 전하지 못했어요.");
      }
      setData((current) => current?.dailyQt ? {
        ...current,
        dailyQt: {
          ...current.dailyQt,
          likeCount: payload.likeCount ?? current.dailyQt.likeCount + 1,
          likedByMe: true,
        },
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
        <a href="/" className="brand" aria-label="기쁜나무 눈마을 홈">
          <span className="brand-mark"><TreePine size={20} /></span>
          <span><strong>기쁜나무</strong><small>기도로 밝히는 우리 마을</small></span>
        </a>
        <div className="room-heading"><Sparkles size={15} /><span>기쁜소리 눈마을</span></div>
        <div className="topbar-actions">
          {isTeamAccount && <AccountActions />}
          {data.viewer.isAdmin && <a className="secondary-button village-admin-link" href="/admin"><ShieldCheck size={17} /><span>관리자</span></a>}
          <a className="share-button village-my-room" href={`/?room=${encodeURIComponent(data.viewer.roomSlug)}`}>
            <TreePine size={17} /><span>내 트리</span>
          </a>
        </div>
      </header>

      <VillageView
        viewer={data.viewer}
        members={data.members}
        dailyQt={data.dailyQt}
        activity={data.activity}
        busy={busy}
        onEnterRoom={(roomSlug) => { window.location.href = `/?room=${encodeURIComponent(roomSlug)}`; }}
        onOpenQt={openQt}
        onLikeQt={() => void likeQt()}
      />

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setModal(null)}>
          <section className="modal-card village-modal" role="dialog" aria-modal="true" aria-labelledby="village-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setModal(null)} aria-label="닫기"><X size={19} /></button>
            {modal === "qtDetail" && data.dailyQt ? (
              <div className="verse-modal qt-detail-modal">
                <span className="modal-symbol"><BookOpen size={24} /></span>
                <p className="eyebrow">오늘의 공동 QT · {data.dailyQt.authorName}</p>
                <h2 id="village-modal-title">{data.dailyQt.verseReference}</h2>
                <div className="verse-paper"><p>{data.dailyQt.summary}</p></div>
                <button type="button" className={`primary-button full qt-amen-button ${data.dailyQt.likedByMe ? "is-liked" : ""}`} disabled={data.dailyQt.likedByMe || busy} onClick={() => void likeQt()}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />}
                  {data.dailyQt.likedByMe ? "아멘으로 함께했어요" : `아멘 · ${data.dailyQt.likeCount}`}
                </button>
              </div>
            ) : (
              <form className="form-modal" onSubmit={(event) => void submitQt(event)}>
                <span className="modal-symbol"><BookOpen size={24} /></span>
                <p className="eyebrow">오늘의 공동 QT</p>
                <h2 id="village-modal-title">오늘 받은 말씀을 마을에 나눠주세요</h2>
                <p className="form-help">오늘은 한 사람의 QT가 공동체 모두에게 도착해요.</p>
                <label><span>말씀 구절</span><input value={qtReference} onChange={(event) => setQtReference(event.target.value)} maxLength={80} placeholder="예: 요한복음 15:12" autoFocus required /></label>
                <label><span>QT 요약</span><textarea value={qtSummary} onChange={(event) => setQtSummary(event.target.value)} maxLength={800} rows={7} placeholder="오늘 말씀을 통해 받은 마음을 적어주세요." required /><small>{qtSummary.length}/800</small></label>
                <button type="submit" className="primary-button full" disabled={busy || qtReference.trim().length < 2 || qtSummary.trim().length < 4}>
                  {busy ? <LoaderCircle className="spin" size={18} /> : <BookOpen size={18} />} 마을에 QT 올리기
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      <nav className="village-mobile-nav" aria-label="마을 빠른 메뉴">
        <a href="/" className="active"><TreePine size={19} /><span>마을</span></a>
        <a href={`/?room=${encodeURIComponent(data.viewer.roomSlug)}`}><Mail size={19} /><span>내 우체통</span></a>
      </nav>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
