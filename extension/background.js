import { buildFollowup, isYouTubeUrl, message, timedVideoUrl, webUrl, GEMINI_URL, YOUTUBE_LINK_PATTERNS, YOUTUBE_VIDEO_PATTERNS } from "./settings.js";
import { openGemini } from "./popup.js";
import { claimPrompt, discardPrompt, readSource } from "./jobs.js";

const LINK_MENU = "send-link";
const PAGE_MENU = "send-page";
const SEND_WITH_TIME = "send-with-time";
const OPTIONS_MENU = "video-ask-settings";
const statusKeys = {
  opening: "statusOpening", waiting: "statusWaiting", submitted: "statusSubmitted",
  draft: "statusDraft", reviewDraft: "statusReviewDraft", manual: "statusManual", failed: "statusFailed",
  closed: "statusClosed", noTime: "statusNoTime", uncertain: "statusUncertain",
};
const activeRequests = new Map();

chrome.runtime.onInstalled.addListener(() => {
  void updateMenus().catch(logError);
});
chrome.runtime.onStartup.addListener(() => {
  void updateMenus().catch(logError);
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === LINK_MENU) void launch(info.linkUrl, tab).catch(logError);
  if (info.menuItemId === PAGE_MENU) void launch(tab?.url ?? info.pageUrl, tab).catch(logError);
  if (info.menuItemId === SEND_WITH_TIME) void launchTimed(info.pageUrl, tab).catch(logError);
  if (info.menuItemId === OPTIONS_MENU) void chrome.runtime.openOptionsPage().catch(logError);
});
chrome.action.onClicked.addListener((tab) => {
  void launch(tab.url, tab).catch(logError);
});
chrome.commands.onCommand.addListener((command, tab) => {
  if (!tab) return;
  if (command === "send-page") void launch(tab.url, tab).catch(logError);
  if (command === SEND_WITH_TIME) void launchTimed(tab.url, tab).catch(logError);
});
chrome.tabs.onRemoved.addListener((tabId) => {
  activeRequests.delete(tabId);
  void closeJob(tabId).catch(logError);
});

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.frameId !== 0 || sender.tab?.id == null) return;

  const url = webUrl(sender.url);
  if (!url) return;
  const isGemini = url.origin === new URL(GEMINI_URL).origin &&
    (url.pathname === "/app" || url.pathname.startsWith("/app/"));
  let result;
  if (request?.type === "claimPrompt" && isGemini) {
    result = claimPrompt(sender.tab.id);
  } else if (request?.type === "jobStatus" && isGemini && Object.hasOwn(statusKeys, request.status)) {
    result = reportJobStatus(sender.tab.id, request.status, request.done === true);
  } else if (request?.type === "sendFloatingPage") {
    result = sendFloatingPage(url, sender.tab);
  } else {
    return;
  }

  result.then(respond, (error) => {
    logError(error);
    respond(false);
  });
  return true;
});

function createMenu(item) {
  return new Promise((resolve, reject) => {
    chrome.contextMenus.create(item, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

async function updateMenus() {
  await chrome.contextMenus.removeAll();
  await createMenu({
    id: LINK_MENU, title: message("sendLink"), contexts: ["link"], targetUrlPatterns: YOUTUBE_LINK_PATTERNS,
  });
  await createMenu({
    id: PAGE_MENU, title: message("sendPage"), contexts: ["page", "video"], documentUrlPatterns: YOUTUBE_VIDEO_PATTERNS,
  });
  await createMenu({
    id: SEND_WITH_TIME, title: message("sendWithTime"), contexts: ["page", "video"], documentUrlPatterns: YOUTUBE_VIDEO_PATTERNS,
  });
  await createMenu({ id: OPTIONS_MENU, title: message("settingsTitle"), contexts: ["action"] });
}

async function launchTimed(pageUrl, tab) {
  const page = webUrl(pageUrl);
  if (tab?.id == null || !isYouTubeUrl(page)) return;

  const playback = await chrome.tabs.sendMessage(tab.id, { type: "readPlayback" }, { frameId: 0 })
    .catch(() => null);
  const timedUrl = timedVideoUrl(page, playback);
  if (!timedUrl) {
    const source = makeSource(tab.id);
    await notify(source, "noTime", true);
    return;
  }
  await launch(timedUrl, tab);
}

async function sendFloatingPage(url, tab) {
  if (!isYouTubeUrl(url)) return false;
  const { floatingEnabled } = await chrome.storage.local.get({ floatingEnabled: true });
  return floatingEnabled && launch(url.href, tab);
}

async function launch(value, tab) {
  const url = webUrl(value);
  if (!isYouTubeUrl(url) || tab?.id == null) return false;

  const { sharingAccepted } = await chrome.storage.local.get("sharingAccepted");
  if (!sharingAccepted) {
    await chrome.runtime.openOptionsPage();
    return true;
  }

  const source = makeSource(tab.id);
  await notify(source, "opening");
  try {
    const { promptTemplate, sendMode, followupEnabled } = await chrome.storage.sync.get([
      "promptTemplate", "sendMode", "followupEnabled",
    ]);
    const autoSend = sendMode !== "manual";
    const followup = autoSend && followupEnabled === true ? buildFollowup(promptTemplate, url.href) : "";
    await openGemini({ text: url.href, autoSend, followup }, tab, source);
    return true;
  } catch (error) {
    await notify(source, "failed", true);
    logError(error);
    return false;
  }
}

function makeSource(tabId) {
  const source = { tabId, requestId: crypto.randomUUID() };
  activeRequests.set(tabId, source.requestId);
  return source;
}

async function notify(source, status, done = false) {
  const active = activeRequests.get(source.tabId);
  if (active && active !== source.requestId) return;

  const { tabId, requestId } = source;
  const text = message(statusKeys[status]);
  const badge = status === "failed" || status === "noTime" || status === "uncertain" ? "!" : done ? "" : "…";
  await Promise.allSettled([
    chrome.tabs.sendMessage(tabId, { type: "sourceStatus", text, requestId, status, done }, { frameId: 0 }),
    chrome.action.setBadgeText({ tabId, text: badge }),
    chrome.action.setTitle({ tabId, title: text }),
  ]);
}

async function reportJobStatus(tabId, status, done) {
  const source = await readSource(tabId);
  if (!source) return false;
  if (done) await discardPrompt(tabId);
  await notify(source, status, done);
  return true;
}

async function closeJob(tabId) {
  const source = await readSource(tabId);
  await discardPrompt(tabId);
  if (source) await notify(source, "closed", true);
}

function logError(error) {
  console.error("VideoAsk:", error);
}
