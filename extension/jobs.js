const LIFETIME_MS = 120_000;
const claims = new Set();
const promptKey = (tabId) => "geminiPrompt:" + tabId;
const sourceKey = (tabId) => "geminiSource:" + tabId;

export async function savePrompt(tabId, prompt, source) {
  await chrome.storage.session.set({
    [promptKey(tabId)]: { ...prompt, expiresAt: Date.now() + LIFETIME_MS },
    ...(source && { [sourceKey(tabId)]: source }),
  });
}

export async function discardPrompt(tabId) {
  await chrome.storage.session.remove([promptKey(tabId), sourceKey(tabId)]);
}

export async function readSource(tabId) {
  const key = sourceKey(tabId);
  const { [key]: source } = await chrome.storage.session.get(key);
  return source;
}

export async function claimPrompt(tabId) {
  if (claims.has(tabId)) return null;

  claims.add(tabId);
  try {
    const key = promptKey(tabId);
    const { [key]: prompt } = await chrome.storage.session.get(key);
    if (!prompt) return null;
    await chrome.storage.session.remove(key);
    const { expiresAt, ...payload } = prompt;
    return expiresAt > Date.now() ? payload : null;
  } finally {
    claims.delete(tabId);
  }
}
