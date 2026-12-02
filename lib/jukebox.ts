export type JukeboxView = {
  week: string;
  isAdmin: boolean;
  playlistId: string | null;
  recommendations: string[];
};

// Enable when team recommendations are ready to launch.
export const jukeboxRecommendationsEnabled: boolean = false;

const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);

function parseYoutubeUrl(input: string) {
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return youtubeHosts.has(url.hostname) || url.hostname === "youtu.be" ? url : null;
  } catch {
    return null;
  }
}

export function youtubePlaylistId(input: string) {
  const id = parseYoutubeUrl(input)?.searchParams.get("list");
  return id && /^[A-Za-z0-9_-]{10,100}$/.test(id) ? id : null;
}

export function youtubeVideoId(input: string) {
  const url = parseYoutubeUrl(input);
  if (!url) return null;
  const id = url.hostname === "youtu.be"
    ? url.pathname.slice(1)
    : url.pathname === "/watch"
      ? url.searchParams.get("v")
      : url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1];
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export function youtubePlaylistUrl(playlistId: string) {
  return `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
}

export function youtubeVideoUrl(videoId: string) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}
