import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { buildFollowup, isYouTubeUrl, timedVideoUrl, webUrl } from "../extension/settings.js";
import { chooseBounds, openGemini } from "../extension/popup.js";
import { claimPrompt, savePrompt } from "../extension/jobs.js";

const read = (file) => readFileSync(new URL("../extension/" + file, import.meta.url), "utf8");
const json = (file) => JSON.parse(read(file));

function useSession() {
  const data = new Map();
  globalThis.chrome = { storage: { session: {
    async get(key) { return { [key]: data.get(key) }; },
    async set(entries) {
      for (const [key, value] of Object.entries(entries)) data.set(key, value);
    },
    async remove(keys) { for (const key of [keys].flat()) data.delete(key); },
  } } };
  return data;
}

test("every supported locale supplies the settings, manifest and composer messages", () => {
  const locales = readdirSync(new URL("../extension/_locales/", import.meta.url));
  const keys = Object.keys(json("_locales/en/messages.json")).sort();
  const manifestText = read("manifest.json");
  const html = read("options.html");
  const refs = [
    ...[...manifestText.matchAll(/__MSG_(\w+)__/g)].map((match) => match[1]),
    ...[...html.matchAll(/data-message="(\w+)"/g)].map((match) => match[1]),
    ...["background.js", "content.js", "floating.js", "options.js", "settings.js"]
      .flatMap((file) => [...read(file).matchAll(/(?:\bmessage|\bgetMessage|\bshowProblem)\("(\w+)"/g)].map((match) => match[1])),
  ];
  for (const locale of locales) {
    const dictionary = json("_locales/" + locale + "/messages.json");
    assert.deepEqual(Object.keys(dictionary).sort(), keys);
    for (const key of refs) assert.ok(dictionary[key]?.message, locale + ": " + key);
    assert.ok(dictionary.defaultFollowup.message);
  }
});

test("template replacement preserves literal URLs and supports earlier saved templates", () => {
  globalThis.chrome = { i18n: { getMessage: () => "Default {url}" } };
  const url = "https://example.com/?q=$&";
  assert.equal(buildFollowup("{url}\n{url}", url), url + "\n" + url);
  assert.equal(buildFollowup("Review", url), "Review");
  assert.equal(buildFollowup("", url), "Default " + url);
  assert.equal(webUrl("edge://extensions"), null);
  assert.equal(webUrl("https://user:pass@example.com/"), null);
  assert.equal(webUrl(url).href, url);
});

test("timestamp uses the current video's whole seconds and rejects playback from a different video", () => {
  const watch = "https://www.youtube.com/watch?v=video&t=7s&list=queue";
  assert.equal(timedVideoUrl(webUrl(watch), { url: watch, seconds: 45.97 }),
    "https://www.youtube.com/watch?v=video&t=45s");
  const short = "https://www.youtube.com/shorts/video";
  assert.equal(timedVideoUrl(webUrl(short), { url: short, seconds: 0 }),
    "https://www.youtube.com/watch?v=video&t=0s");
  assert.equal(timedVideoUrl(webUrl(watch), { url: "https://www.youtube.com/watch?v=other", seconds: 45 }), null);
  assert.equal(timedVideoUrl(webUrl(watch), { url: watch, seconds: NaN }), null);
});

test("popup uses a separate display when available and fits the single-screen work area", () => {
  const source = { left: 0, top: 0, width: 1920, height: 1080 };
  const primary = { isPrimary: true, bounds: source, workArea: { ...source, height: 1040 } };
  const secondaryBounds = { left: -800, top: 0, width: 800, height: 600 };
  const secondary = { bounds: secondaryBounds, workArea: { ...secondaryBounds, height: 580 } };
  assert.deepEqual(chooseBounds(source, [primary, secondary]), { left: -536, top: 0, width: 520, height: 580 });
  assert.deepEqual(chooseBounds(source, [primary]), { left: 1384, top: 384, width: 520, height: 640 });
  assert.deepEqual(chooseBounds(source, []), { width: 520, height: 640 });
});

test("each inactive popup receives its own prompt before navigation, which can be claimed once", async () => {
  useSession();
  let nextTab = 2;
  const opened = [];
  const byTab = new Map();
  chrome.system = { display: { getInfo: async () => [] } };
  chrome.windows = {
    get: async () => null,
    create: async (options) => {
      opened.push(options);
      const id = nextTab++;
      return { id, tabs: [{ id }] };
    },
  };
  chrome.tabs = { async update(tabId, { url }) {
    assert.equal(url, "https://gemini.google.com/app");
    const [prompt, duplicate] = await Promise.all([claimPrompt(tabId), claimPrompt(tabId)]);
    byTab.set(tabId, prompt);
    assert.equal(duplicate, null);
  } };
  await Promise.all([
    openGemini({ text: "A", autoSend: true }, { windowId: 1 }),
    openGemini({ text: "B", autoSend: false }, { windowId: 1 }),
  ]);
  assert.ok(opened.every((options) => options.type === "popup" && !options.focused));
  assert.deepEqual([...byTab.values()], [{ text: "A", autoSend: true }, { text: "B", autoSend: false }]);
  assert.equal(await claimPrompt(2), null);
});

test("failed popup navigation and expired jobs leave no pending prompt", async () => {
  const data = useSession();
  chrome.system = { display: { getInfo: async () => [] } };
  const closed = [];
  chrome.windows = {
    get: async () => null,
    create: async () => ({ id: 4, tabs: [{ id: 7 }] }),
    remove: async (id) => { closed.push(id); },
  };
  chrome.tabs = { update: async () => { throw new Error("tab closed"); } };
  await assert.rejects(openGemini({ text: "A", autoSend: true }, { windowId: 1 }), /tab closed/);
  assert.deepEqual(closed, [4]);
  assert.equal(data.size, 0);
  await savePrompt(1, { text: "A", autoSend: true });
  data.get("geminiPrompt:1").expiresAt = 0;
  assert.equal(await claimPrompt(1), null);
  assert.equal(data.size, 0);
});

test("the floating button loads on YouTube and both shortcut defaults are registered", () => {
  const manifest = json("manifest.json");
  assert.deepEqual(manifest.content_scripts.find(({ js }) => js.includes("floating.js")).matches,
    ["https://*.youtube.com/*"]);
  assert.equal(manifest.commands["send-page"].suggested_key.default, "Alt+Q");
  assert.equal(manifest.commands["send-with-time"].suggested_key.default, "Alt+W");
  assert.equal(manifest.optional_host_permissions, undefined);
  assert.equal(isYouTubeUrl(webUrl("https://www.youtube.com/watch?v=video")), true);
  assert.equal(isYouTubeUrl(webUrl("https://youtu.be/video")), true);
  assert.equal(isYouTubeUrl(webUrl("https://youtube.com.example.com/watch?v=video")), false);
  assert.equal(isYouTubeUrl(webUrl("https://notyoutube.com/watch?v=video")), false);
});

test("composer sends only the link and recognizes a reformatted multiline follow-up as an unsent draft", async () => {
  const text = "https://www.youtube.com/watch?v=video";
  const multilineDraft = "第一段。\n第二段。";
  const renderedDraft = "第一段。\n\n第\u200b二段。";
  for (const { autoSend, followup, expectedDraft, expectedStatus } of [
    { autoSend: true, followup: "", expectedDraft: "", expectedStatus: "submitted" },
    { autoSend: true, followup: multilineDraft, expectedDraft: renderedDraft, expectedStatus: "draft" },
    { autoSend: false, followup: "Explain more", expectedDraft: text, expectedStatus: "manual" },
  ]) {
    const sent = [];
    const statuses = [];
    const editor = {
      innerText: "", focus() {}, dispatchEvent() {}, getClientRects: () => [1],
      getAttribute: () => "true",
    };
    const button = {
      getClientRects: () => [1], getAttribute: () => null,
      closest: () => button,
      click() { sent.push(editor.innerText); editor.innerText = ""; },
    };
    editor.parentElement = { querySelectorAll: () => [button] };
    vm.runInNewContext(read("content.js"), {
      chrome: { runtime: { async sendMessage(request) {
        if (request.type === "claimPrompt") return { text, autoSend, followup };
        statuses.push(request.status);
      } } },
      document: {
        querySelectorAll: () => [editor],
        execCommand(command, ui, value) { editor.innerText = value === multilineDraft ? renderedDraft : value; },
      },
      InputEvent: class {},
      console,
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(sent, autoSend ? [text] : []);
    assert.equal(editor.innerText, expectedDraft);
    assert.deepEqual(statuses, ["waiting", expectedStatus]);
  }
});

test("the worker requires consent and releases jobs only to their own Gemini tab", async () => {
  useSession();
  let accepted = false;
  let followupEnabled = false;
  let optionsOpened = 0;
  let popupOpened = 0;
  const statuses = [];
  const event = () => ({
    addListener(listener) { this.dispatch = listener; },
  });
  chrome.storage.local = { get: async () => ({ sharingAccepted: accepted }) };
  chrome.storage.sync = { get: async () => ({ promptTemplate: "Analyze {url}", followupEnabled }) };
  chrome.i18n = { getMessage: (key) => key };
  chrome.runtime = {
    onInstalled: event(), onStartup: event(), onMessage: event(),
    openOptionsPage: async () => { optionsOpened++; },
  };
  chrome.contextMenus = { onClicked: event() };
  chrome.action = { onClicked: event(), setBadgeText: async () => {}, setTitle: async () => {} };
  chrome.commands = { onCommand: event() };
  chrome.system = { display: { getInfo: async () => [] } };
  chrome.windows = {
    get: async () => null,
    async create() { popupOpened++; return { id: 2, tabs: [{ id: 3 }] }; },
  };
  chrome.tabs = { onRemoved: event(), update: async () => {}, async sendMessage(tabId, request) {
    if (request.type === "readPlayback") return { url: source.url, seconds: 12.9 };
    if (request.type === "sourceStatus") statuses.push(request.status);
  } };
  await import("../extension/background.js");

  const source = { id: 1, windowId: 1, url: "https://www.youtube.com/watch?v=video" };
  chrome.commands.onCommand.dispatch("send-page", source);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(optionsOpened, 1);
  assert.equal(popupOpened, 0);
  accepted = true;
  chrome.commands.onCommand.dispatch("send-page", { ...source, url: "https://example.com/" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(popupOpened, 0);
  chrome.commands.onCommand.dispatch("send-page", source);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(popupOpened, 1);

  const ask = (tabId, url) => new Promise((resolve) => {
    const result = chrome.runtime.onMessage.dispatch(
      { type: "claimPrompt" }, { tab: { id: tabId }, frameId: 0, url }, resolve,
    );
    if (!result) resolve(undefined);
  });
  assert.equal(await ask(3, "https://example.com/app"), undefined);
  assert.equal(await ask(1, "https://gemini.google.com/app"), null);
  assert.deepEqual(await ask(3, "https://gemini.google.com/app"), {
    text: source.url, autoSend: true, followup: "",
  });
  assert.equal(await ask(3, "https://gemini.google.com/app"), null);

  followupEnabled = true;
  chrome.contextMenus.onClicked.dispatch({ menuItemId: "send-with-time", pageUrl: source.url }, source);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(popupOpened, 2);
  const timed = source.url + "&t=12s";
  assert.deepEqual(await ask(3, "https://gemini.google.com/app"), {
    text: timed, autoSend: true, followup: "Analyze " + timed,
  });
  await new Promise((resolve) => chrome.runtime.onMessage.dispatch(
    { type: "jobStatus", status: "draft", done: true },
    { tab: { id: 3 }, frameId: 0, url: "https://gemini.google.com/app" }, resolve,
  ));
  assert.deepEqual(statuses, ["opening", "opening", "draft"]);

  chrome.commands.onCommand.dispatch("send-with-time", source);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(popupOpened, 3);
  assert.equal((await ask(3, "https://gemini.google.com/app")).text, timed);
});
