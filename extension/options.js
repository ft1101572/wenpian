import { defaultFollowup, message } from "./settings.js";

const get = (id) => document.getElementById(id);
const settings = get("settings");
const prompt = get("promptTemplate");
const mode = get("sendMode");
const consent = get("consent");
const floating = get("floatingEnabled");
const followup = get("followupEnabled");
const savedStatus = get("savedStatus");
const shortcutKeys = document.querySelectorAll("[data-command]");

document.documentElement.lang = chrome.i18n.getUILanguage();
for (const node of document.querySelectorAll("[data-message]")) {
  node.textContent = message(node.dataset.message);
}

followup.addEventListener("change", () => { get("followupTemplate").hidden = !followup.checked; });

settings.addEventListener("submit", async (event) => {
  event.preventDefault();
  get("save").disabled = true;
  try {
    await chrome.storage.sync.set({
      promptTemplate: prompt.value.trim(), sendMode: mode.value, followupEnabled: followup.checked,
    });
    await chrome.storage.local.set({ sharingAccepted: consent.checked, floatingEnabled: floating.checked });
    savedStatus.textContent = message("saved");
    get("consentNote").hidden = consent.checked;
  } catch {
    savedStatus.textContent = message("saveFailed");
  } finally {
    get("save").disabled = false;
  }
});

get("openShortcuts").addEventListener("click", async () => {
  try {
    const scheme = /(?:^| )Edg\//.test(navigator.userAgent) ? "edge" : "chrome";
    await chrome.tabs.create({ url: scheme + "://extensions/shortcuts" });
  } catch {
    get("shortcutStatus").textContent = message("shortcutFailed");
  }
});

async function updateShortcut() {
  const commands = await chrome.commands.getAll();
  renderShortcuts(commands);
}

function renderShortcuts(commands) {
  for (const key of shortcutKeys) {
    key.textContent = commands.find(({ name }) => name === key.dataset.command)?.shortcut
      || message("shortcutUnassigned");
  }
}

async function init() {
  const [synced, local] = await Promise.all([
    chrome.storage.sync.get(["promptTemplate", "sendMode", "followupEnabled"]),
    chrome.storage.local.get({ sharingAccepted: false, floatingEnabled: true }),
  ]);
  prompt.placeholder = defaultFollowup();
  prompt.value = synced.promptTemplate ?? "";
  mode.value = synced.sendMode === "manual" ? "manual" : "auto";
  followup.checked = synced.followupEnabled === true;
  get("advanced").open = followup.checked;
  get("followupTemplate").hidden = !followup.checked;
  consent.checked = local.sharingAccepted;
  floating.checked = local.floatingEnabled;
  get("consentNote").hidden = consent.checked;
  settings.querySelector("fieldset").disabled = false;
}

void init().catch(() => { savedStatus.textContent = message("loadFailed"); });
function refreshShortcut() {
  void updateShortcut().catch(() => renderShortcuts([]));
}
refreshShortcut();
window.addEventListener("focus", refreshShortcut);
