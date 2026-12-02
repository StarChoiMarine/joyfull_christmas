"use client";

import { useEffect, useRef, useState } from "react";
import { youtubePlaylistUrl, youtubeVideoUrl } from "../lib/jukebox";

export type JukeboxSelection = { playlistId: string } | { videoIds: string[] };
type Playlist = { list: string | string[]; listType: "playlist" };
type Player = {
  loadPlaylist: (playlist: Playlist) => void;
  cuePlaylist: (playlist: Playlist) => void;
  pauseVideo: () => void;
  getPlaylistIndex: () => number;
  getIframe: () => HTMLIFrameElement;
  destroy: () => void;
};

type PlayerEvent = { target: Player };
type YouTubeApi = {
  Player: new (host: HTMLElement, options: {
    width: string;
    height: string;
    videoId?: string;
    playerVars: { playsinline: number; origin: string; list?: string; listType?: "playlist" };
    events: {
      onReady: (event: PlayerEvent) => void;
      onStateChange: (event: PlayerEvent & { data: number }) => void;
      onError: (event: PlayerEvent) => void;
      onAutoplayBlocked: () => void;
    };
  }) => Player;
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let playerApi: Promise<YouTubeApi> | undefined;

function loadPlayerApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  playerApi ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    const fail = () => {
      window.clearTimeout(timeout);
      delete window.onYouTubeIframeAPIReady;
      script.remove();
      playerApi = undefined;
      reject(new Error("YouTube player unavailable"));
    };
    const timeout = window.setTimeout(fail, 12000);
    window.onYouTubeIframeAPIReady = () => {
      if (!window.YT?.Player) return fail();
      window.clearTimeout(timeout);
      delete window.onYouTubeIframeAPIReady;
      resolve(window.YT);
    };
    script.addEventListener("error", fail, { once: true });
    document.head.appendChild(script);
  });
  return playerApi;
}

export function JukeboxPlayer({ selection }: { selection: JukeboxSelection }) {
  const host = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [message, setMessage] = useState("재생목록을 불러오고 있어요.");

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const playlist: Playlist = {
      list: "playlistId" in selection ? selection.playlistId : selection.videoIds,
      listType: "playlist",
    };
    let cancelled = false;
    let player: Player | undefined;
    let ready = false;
    let visibility: IntersectionObserver | undefined;

    function pauseWhenHidden() {
      if (document.hidden && ready) player?.pauseVideo();
    }
    document.addEventListener("visibilitychange", pauseWhenHidden);

    void loadPlayerApi().then((api) => {
      if (cancelled) return;
      const mount = document.createElement("div");
      container.appendChild(mount);
      player = new api.Player(mount, {
        width: "100%",
        height: "100%",
        ...("videoIds" in selection ? { videoId: selection.videoIds[0] } : {}),
        playerVars: {
          origin: window.location.origin,
          playsinline: 1,
          ...("playlistId" in selection ? { list: selection.playlistId, listType: "playlist" } : {}),
        },
        events: {
          onReady: ({ target }) => {
            if (cancelled) return;
            ready = true;
            const iframe = target.getIframe();
            iframe.title = "playlistId" in selection ? "이번 주 콘티 재생목록" : "찬양 추천 재생목록";
            visibility = new IntersectionObserver(([entry], observer) => {
              observer.disconnect();
              if (cancelled) return;
              if (!document.hidden && entry.intersectionRatio > 0.5) target.loadPlaylist(playlist);
              else target.cuePlaylist(playlist);
            }, { threshold: 0.51 });
            visibility.observe(iframe);
            setMessage("");
          },
          onStateChange: ({ target, data }) => {
            if (cancelled || data !== 1) return;
            if ("videoIds" in selection) setCurrentIndex(Math.max(0, target.getPlaylistIndex()));
            setMessage("");
          },
          onError: ({ target }) => {
            if (cancelled) return;
            if ("videoIds" in selection) setCurrentIndex(Math.max(0, target.getPlaylistIndex()));
            setMessage("이 곡은 여기서 재생할 수 없어요. 유튜브에서 열어 보세요.");
          },
          onAutoplayBlocked: () => {
            if (!cancelled) setMessage("플레이어의 재생 버튼을 눌러 주세요.");
          },
        },
      });
    }).catch(() => {
      if (!cancelled) setMessage("플레이어를 불러오지 못했어요. 유튜브에서 곡을 열 수 있어요.");
    });

    return () => {
      cancelled = true;
      visibility?.disconnect();
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      player?.destroy();
      container.replaceChildren();
    };
  }, [selection]);

  const fallbackUrl = "playlistId" in selection
    ? youtubePlaylistUrl(selection.playlistId)
    : youtubeVideoUrl(selection.videoIds[currentIndex] ?? selection.videoIds[0]);

  return (
    <div className="jukebox-playback">
      <div className="jukebox-player" ref={host} />
      {message && <p role="status">{message}</p>}
      <a href={fallbackUrl} target="_blank" rel="noopener noreferrer">유튜브에서 열기</a>
    </div>
  );
}
