"use client";

import { Disc3, ListMusic, Maximize2, Minus, Plus, Play, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { jukeboxRecommendationsEnabled, youtubePlaylistUrl, type JukeboxView } from "../lib/jukebox";
import { weekLabel } from "../lib/weekly-rotation";
import { JukeboxPlayer, type JukeboxSelection } from "./jukebox-player";

type Section = "conti" | "recommendations";

async function jukeboxRequest<T>(options: RequestInit) {
  const response = await fetch("/api/jukebox", { cache: "no-store", ...options });
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "주크박스에 연결하지 못했어요.");
  return payload;
}

export function JukeboxDialog({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<Section>("conti");
  const [view, setView] = useState<JukeboxView | null>(null);
  const [contiUrl, setContiUrl] = useState("");
  const [recommendationUrl, setRecommendationUrl] = useState("");
  const [playing, setPlaying] = useState<JukeboxSelection | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);

  const docked = !open && Boolean(playing);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (element.open) element.close();
    if (open) element.showModal();
    else if (docked) element.show();
  }, [open, docked]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void jukeboxRequest<JukeboxView>({ signal: controller.signal }).then((next) => {
      if (controller.signal.aborted) return;
      setView(next);
      setContiUrl(next.playlistId ? youtubePlaylistUrl(next.playlistId) : "");
    }).catch(() => {
      if (!controller.signal.aborted) setFeedback("주크박스를 불러오지 못했어요.");
    });
    return () => controller.abort();
  }, [open, retry]);

  function selectSection(next: Section) {
    if (section === next) return;
    setSection(next);
    setPlaying(null);
    if (view) setFeedback("");
  }

  async function saveLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!view || saving) return;
    setSaving(true);
    setFeedback("");
    try {
      const headers = { "Content-Type": "application/json" };
      if (section === "conti") {
        const { playlistId } = await jukeboxRequest<{ playlistId: string | null }>({
          method: "PUT",
          headers,
          body: JSON.stringify({ week: view.week, url: contiUrl }),
        });
        setView({ ...view, playlistId });
        setContiUrl(playlistId ? youtubePlaylistUrl(playlistId) : "");
        setPlaying(null);
        setFeedback(playlistId ? "이번 주 콘티를 저장했어요." : "이번 주 콘티 링크를 지웠어요.");
      } else {
        const { added, recommendations } = await jukeboxRequest<{ added: boolean; recommendations: string[] }>({
          method: "POST",
          headers,
          body: JSON.stringify({ url: recommendationUrl }),
        });
        setView({ ...view, recommendations });
        setRecommendationUrl("");
        setFeedback(added ? "공용 재생목록에 추가했어요." : "이미 재생목록에 있는 곡이에요.");
      }
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "링크를 저장하지 못했어요.");
    } finally {
      setSaving(false);
    }
  }

  const playlistId = view?.playlistId;
  const recommendations = view?.recommendations ?? [];
  const recommendationsPending = section === "recommendations" && !jukeboxRecommendationsEnabled;

  return (
    <dialog className={`modal-card rotation-dialog jukebox-dialog${docked ? " is-docked" : ""}`} ref={dialog}
      aria-label={docked ? "주크박스 미니 플레이어" : "주크박스"} onCancel={(event) => {
        event.preventDefault();
        if (open) onClose();
        else setPlaying(null);
      }}>
      {docked && (
        <div className="jukebox-dock-header">
          <span>{playing && "playlistId" in playing ? "이번 주 콘티" : "찬양 추천"}</span>
          <button type="button" aria-label="주크박스 펼치기" onClick={onOpen}><Maximize2 size={17} aria-hidden="true" /></button>
          <button type="button" aria-label="재생 중지 및 닫기" onClick={() => setPlaying(null)}><X size={20} aria-hidden="true" /></button>
        </div>
      )}
      {open && <button className="modal-close" type="button" aria-label={playing ? "미니 플레이어로 접기" : "닫기"} onClick={onClose}>
        {playing ? <Minus size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}
      </button>}
      {open && <div className="jukebox-heading">
        <span className="jukebox-icon"><Disc3 size={25} aria-hidden="true" /></span>
        <h2>주크박스</h2>
      </div>}
      {open && <div className="jukebox-sections" role="group" aria-label="재생목록 선택">
        <button type="button" aria-pressed={section === "conti"} disabled={saving} onClick={() => selectSection("conti")}>
          <ListMusic size={17} aria-hidden="true" /> 이번 주 콘티
        </button>
        <button type="button" aria-pressed={section === "recommendations"} disabled={saving} onClick={() => selectSection("recommendations")}>
          <Disc3 size={17} aria-hidden="true" /> 찬양 추천
        </button>
      </div>}

      {open && recommendationsPending && <p className="jukebox-message">찬양 추천은 준비 중이에요.</p>}
      {open && !recommendationsPending && !view && !feedback && <p className="jukebox-message" role="status">재생목록을 불러오고 있어요.</p>}
      {open && view && section === "conti" && (
        <>
          <p className="rotation-week">{weekLabel(view.week)}</p>
          {playlistId ? (
            <div className="jukebox-controls">
              <button className="primary-button" type="button" aria-expanded={Boolean(playing)} onClick={() => setPlaying(playing ? null : { playlistId })}>
                {playing ? "재생 중지" : <><Play size={17} aria-hidden="true" /> 콘티 재생</>}
              </button>
              {!playing && <a href={youtubePlaylistUrl(playlistId)} target="_blank" rel="noopener noreferrer">유튜브에서 열기</a>}
            </div>
          ) : <p className="jukebox-message">이번 주 콘티가 아직 올라오지 않았어요.</p>}
        </>
      )}
      {open && view && section === "recommendations" && jukeboxRecommendationsEnabled && (recommendations.length ? (
        <div className="jukebox-controls">
          <button className="primary-button" type="button" aria-expanded={Boolean(playing)} onClick={() => setPlaying(playing ? null : { videoIds: recommendations })}>
            {playing ? "재생 중지" : <><Play size={17} aria-hidden="true" /> 추천곡 재생</>}
          </button>
          <span>{recommendations.length}곡</span>
        </div>
      ) : <p className="jukebox-message">아직 추천곡이 없어요.</p>)}

      {playing && <JukeboxPlayer selection={playing} />}

      {open && section === "conti" && view?.isAdmin && (
        <form className="jukebox-form" onSubmit={(event) => void saveLink(event)}>
          <label htmlFor="jukebox-conti-link">콘티 유튜브 재생목록 링크</label>
          <input id="jukebox-conti-link" type="url" maxLength={2048} placeholder="https://www.youtube.com/playlist?list=…" value={contiUrl}
            disabled={saving} onChange={(event) => setContiUrl(event.target.value)} />
          <button type="submit" className="secondary-button" disabled={saving || (!playlistId && !contiUrl.trim())}>
            {saving ? "저장 중" : playlistId && !contiUrl.trim() ? "링크 지우기" : "콘티 저장"}
          </button>
        </form>
      )}
      {open && view && section === "recommendations" && jukeboxRecommendationsEnabled && (
        <form className="jukebox-form" onSubmit={(event) => void saveLink(event)}>
          <label htmlFor="jukebox-recommendation-link">추천할 찬양의 유튜브 영상 링크</label>
          <input id="jukebox-recommendation-link" type="url" maxLength={2048} placeholder="https://youtu.be/…" value={recommendationUrl}
            disabled={saving} onChange={(event) => setRecommendationUrl(event.target.value)} required />
          <button type="submit" className="secondary-button" disabled={saving || !recommendationUrl.trim()}>
            <Plus size={17} aria-hidden="true" /> {saving ? "추가 중" : "추천곡 추가"}
          </button>
        </form>
      )}
      {open && !recommendationsPending && feedback && <p className="jukebox-message" role="status">{feedback}</p>}
      {open && !recommendationsPending && !view && feedback && (
        <button className="secondary-button" type="button" onClick={() => { setFeedback(""); setRetry((value) => value + 1); }}>다시 시도</button>
      )}
    </dialog>
  );
}
