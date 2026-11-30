import { GEMINI_URL } from "./settings.js";
import { discardPrompt, savePrompt } from "./jobs.js";

const WIDTH = 520;
const HEIGHT = 640;
const MARGIN = 16;

export async function openGemini(prompt, sourceTab, source) {
  const bounds = await getBounds(sourceTab.windowId);
  const popup = await chrome.windows.create({
    url: "about:blank", type: "popup", focused: false, incognito: sourceTab.incognito, ...bounds,
  });
  if (!popup) throw new Error("Could not create the Gemini window.");

  const tabId = popup.tabs?.[0]?.id;
  try {
    if (tabId == null) throw new Error("Could not identify the Gemini tab.");
    await savePrompt(tabId, prompt, source);
    await chrome.tabs.update(tabId, { url: GEMINI_URL });
  } catch (error) {
    await Promise.allSettled([
      tabId == null ? undefined : discardPrompt(tabId),
      chrome.windows.remove(popup.id),
    ]);
    throw error;
  }
}

async function getBounds(sourceWindowId) {
  const [source, displays] = await Promise.all([
    chrome.windows.get(sourceWindowId).catch(() => null),
    chrome.system.display.getInfo().catch(() => []),
  ]);
  return chooseBounds(source, displays);
}

export function chooseBounds(source, displays) {
  const active = displays.filter((display) => display.activeState !== "inactive");
  const ranked = active.map((display) => ({
    display, overlap: overlapArea(source, display.bounds),
  })).sort((first, second) => second.overlap - first.overlap);
  const primary = active.find((display) => display.isPrimary);
  const current = ranked[0]?.overlap > 0 ? ranked[0].display : primary ?? active[0];
  const spare = ranked.find(({ display, overlap }) => display !== current && overlap === 0);
  const area = (spare?.display ?? current)?.workArea;
  if (!area) return { width: WIDTH, height: HEIGHT };

  const width = Math.min(WIDTH, area.width);
  const height = Math.min(HEIGHT, area.height);
  return {
    width, height,
    left: area.left + Math.max(0, area.width - width - MARGIN),
    top: area.top + Math.max(0, area.height - height - MARGIN),
  };
}

function overlapArea(window, bounds) {
  if (!window || ![window.left, window.top, window.width, window.height].every(Number.isFinite)) {
    return 0;
  }
  const width = Math.min(window.left + window.width, bounds.left + bounds.width)
    - Math.max(window.left, bounds.left);
  const height = Math.min(window.top + window.height, bounds.top + bounds.height)
    - Math.max(window.top, bounds.top);
  return Math.max(0, width) * Math.max(0, height);
}
