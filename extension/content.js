(() => {
  const EDITOR = 'rich-textarea [contenteditable="true"], .ql-editor[contenteditable="true"]';
  const SEND_ICON = 'mat-icon[fonticon="arrow_upward"], mat-icon[data-mat-icon-name="arrow_upward"]';
  const SEND_BUTTON = 'button[data-test-id="send-button"]';
  const message = (key) => chrome.i18n.getMessage(key);

  void run().catch((error) => console.error("VideoAsk:", error));

  async function run() {
    const job = await chrome.runtime.sendMessage({ type: "claimPrompt" });
    if (!job) return;
    const { text, autoSend, followup } = job;
    await report("waiting");

    const editor = await waitFor(findEditor, 30_000);
    if (!editor || editorText(editor).trim() || !fill(editor, text)) {
      showProblem("fillFailed", text);
      report("failed", true);
      return;
    }
    if (!autoSend) {
      report("manual", true);
      return;
    }

    const button = await waitFor(() => readyButton(text), 8_000);
    if (!button || button !== readyButton(text)) {
      showProblem("sendFailed", text);
      report("manual", true);
      return;
    }
    button.click();

    const cleared = await waitFor(() => {
      const current = findEditor();
      return current && !editorText(current).trim();
    }, 12_000);
    if (!cleared) {
      showProblem("confirmFailed", text);
      report("uncertain", true);
      return;
    }

    if (!followup) {
      report("submitted", true);
      return;
    }

    const draftEditor = findEditor();
    if (draftEditor && !editorText(draftEditor).trim()) insertText(draftEditor, followup);

    // Gemini may wrap lines with extra spaces or update its editor on the next render.
    const expected = draftContent(followup);
    const confirmed = await waitFor(() => {
      const current = findEditor();
      return current && draftContent(editorText(current)) === expected;
    }, 2000);
    if (confirmed) {
      report("draft", true);
      return;
    }

    const current = findEditor();
    if (current && draftContent(editorText(current))) {
      report("reviewDraft", true);
      return;
    }
    showProblem("followupNotFilled", followup);
    report("submitted", true);
  }

  function report(status, done = false) {
    return chrome.runtime.sendMessage({ type: "jobStatus", status, done }).catch(() => {});
  }

  function findEditor() {
    return [...document.querySelectorAll(EDITOR)].find(isVisible);
  }

  function isVisible(node) {
    return Boolean(node.getClientRects().length);
  }

  function editorText(editor) {
    return editor.innerText ?? editor.textContent;
  }

  function comparable(text) {
    return text.replaceAll("\u00a0", " ").replace(/\r\n?/g, "\n").trim();
  }

  function draftContent(text) {
    return text.replace(/[\s\u200b\ufeff]+/gu, "");
  }

  function fill(editor, text) {
    insertText(editor, text);
    return comparable(editorText(editor)) === comparable(text);
  }

  function insertText(editor, text) {
    editor.focus();
    document.execCommand("insertText", false, text);
    editor.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  }

  function readyButton(text) {
    const editor = findEditor();
    if (!editor || comparable(editorText(editor)) !== comparable(text)) return null;

    for (let parent = editor.parentElement; parent; parent = parent.parentElement) {
      const buttons = new Set([...parent.querySelectorAll(SEND_BUTTON + ", " + SEND_ICON)]
        .map((node) => node.closest("button"))
        .filter((node) => node && isVisible(node)));
      if (!buttons.size) continue;
      if (buttons.size !== 1) return null;

      const [button] = buttons;
      return !button.disabled && button.getAttribute("aria-disabled") !== "true" ? button : null;
    }
    return null;
  }

  function waitFor(read, limit) {
    const result = read();
    if (result) return Promise.resolve(result);

    return new Promise((resolve) => {
      const finish = (value) => {
        observer.disconnect();
        clearTimeout(timeout);
        resolve(value);
      };
      const observer = new MutationObserver(() => {
        const value = read();
        if (value) finish(value);
      });
      const timeout = setTimeout(() => finish(null), limit);
      observer.observe(document.documentElement, {
        childList: true, subtree: true, attributes: true, characterData: true,
      });
    });
  }

  function showProblem(key, text) {
    const aside = document.createElement("aside");
    aside.lang = chrome.i18n.getUILanguage();
    aside.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483647;width:min(360px,calc(100vw - 24px));box-sizing:border-box;padding:12px;border:1px solid #c6d1e7;border-radius:8px;background:#fff;color:#192542;font:14px/1.5 system-ui";

    const status = document.createElement("div");
    status.setAttribute("role", "status");
    status.textContent = message(key);

    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = message("showPrompt");
    const draft = document.createElement("textarea");
    draft.readOnly = true;
    draft.rows = 3;
    draft.style.width = "100%";
    draft.setAttribute("aria-label", message("prompt"));
    draft.value = text;
    const copy = document.createElement("button");
    copy.type = "button";
    copy.textContent = message("copyText");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = message("copiedText");
      } catch {
        draft.focus();
        draft.select();
      }
    });
    details.append(summary, draft, copy);

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = message("dismiss");
    close.addEventListener("click", () => aside.remove());
    aside.append(status, details, close);
    document.body.append(aside);
  }
})();
