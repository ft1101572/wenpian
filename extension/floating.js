(() => {
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;bottom:20px;right:20px;z-index:2147483646";
  const shadow = host.attachShadow({ mode: "closed" });
  const button = document.createElement("button");
  const label = chrome.i18n.getMessage("sendPage");
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.textContent = "↗";
  button.style.cssText = "box-sizing:border-box;width:44px;height:44px;border:1px solid #5266af;border-radius:14px;background:#283c91;color:#fff;font:24px/1 system-ui;cursor:pointer;box-shadow:0 3px 12px #18224c38";
  button.addEventListener("click", async (event) => {
    if (!event.isTrusted || button.disabled) return;
    event.stopPropagation();
    button.disabled = true;
    try {
      await chrome.runtime.sendMessage({ type: "sendFloatingPage" });
    } catch {
      showStatus({ text: chrome.i18n.getMessage("statusFailed"), done: true });
    } finally {
      button.disabled = false;
    }
  });
  shadow.append(button);

  const statusHost = document.createElement("div");
  statusHost.style.cssText = "all:initial;position:fixed;bottom:76px;right:20px;z-index:2147483647";
  const statusShadow = statusHost.attachShadow({ mode: "closed" });
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.style.cssText = "max-width:min(340px,calc(100vw - 40px));padding:9px 13px;border:1px solid #5266af;border-radius:9px;background:#263568;color:white;font:14px/1.4 system-ui;box-shadow:0 3px 12px #18224c38";
  statusShadow.append(status);
  let hideTimer;
  let currentRequest;

  function showStatus(update) {
    if (update.status === "opening" || update.status === "noTime") currentRequest = update.requestId;
    if (currentRequest && update.requestId && currentRequest !== update.requestId) return;

    clearTimeout(hideTimer);
    if (!statusHost.isConnected) document.body.append(statusHost);
    status.textContent = update.text;
    if (update.done) {
      hideTimer = setTimeout(() => statusHost.remove(), 6000);
    } else {
      hideTimer = setTimeout(() => showStatus({
        text: chrome.i18n.getMessage("statusCheckPopup"), done: true,
      }), 45_000);
    }
  }

  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.type === "sourceStatus") showStatus(request);
    if (request?.type === "readPlayback") respond(readPlayback());
  });

  function readPlayback() {
    const activeShort = document.querySelector("ytd-reel-video-renderer[is-active], ytd-reel-video-renderer[active]");
    const player = location.pathname.startsWith("/shorts/")
      ? activeShort?.querySelector(".html5-video-player") ?? document.querySelector("#shorts-player")
      : document.querySelector("#movie_player");
    const video = player?.querySelector("video.html5-main-video");
    if (!video || !video.readyState || player.classList.contains("ad-showing")) return null;
    return { url: location.href, seconds: video.currentTime };
  }

  function setVisible(visible) {
    if (visible && !host.isConnected) document.body.append(host);
    if (!visible) host.remove();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.floatingEnabled) {
      setVisible(changes.floatingEnabled.newValue !== false);
    }
  });
  chrome.storage.local.get({ floatingEnabled: true })
    .then(({ floatingEnabled }) => setVisible(floatingEnabled))
    .catch((error) => console.error("VideoAsk:", error));
})();
