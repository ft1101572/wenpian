export const GEMINI_URL = "https://gemini.google.com/app";
export const YOUTUBE_LINK_PATTERNS = ["https://*.youtube.com/*", "https://youtu.be/*"];
export const YOUTUBE_VIDEO_PATTERNS = ["https://*.youtube.com/watch*", "https://*.youtube.com/shorts/*"];
export const message = (key) => chrome.i18n.getMessage(key);
export const defaultFollowup = () => message("defaultFollowup");

export function webUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url
      : null;
  } catch {
    return null;
  }
}

export function isYouTubeUrl(url) {
  return url?.protocol === "https:" &&
    (url.hostname === "youtu.be" || url.hostname === "youtube.com" || url.hostname.endsWith(".youtube.com"));
}

export function buildFollowup(template, url) {
  return (template?.trim() || defaultFollowup()).replaceAll("{url}", () => url);
}

export function videoId(url) {
  if (!isYouTubeUrl(url)) return null;
  if (url.hostname === "youtu.be") return url.pathname.split("/")[1] || null;
  if (url.pathname === "/watch") return url.searchParams.get("v");
  return url.pathname.match(/^\/shorts\/([\w-]+)\/?$/)?.[1] ?? null;
}

export function timedVideoUrl(page, playback) {
  const id = videoId(page);
  if (!id || id !== videoId(webUrl(playback?.url)) ||
      !Number.isFinite(playback?.seconds) || playback.seconds < 0) return null;

  const url = new URL("https://www.youtube.com/watch");
  url.searchParams.set("v", id);
  url.searchParams.set("t", Math.floor(playback.seconds) + "s");
  return url.href;
}
