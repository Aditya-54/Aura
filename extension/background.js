// Multi-tab aware relay: ALWAYS prioritizes the actively playing tab (Spotify / YT Music / YouTube)!
const tabStates = new Map();
let activeMusicTabId = null;

const AURA_URLS = [
  'http://127.0.0.1:5173/*',
  'http://127.0.0.1:3001/*',
  'http://localhost:5173/*',
  'http://localhost:3001/*',
];

function pickBestTab() {
  let bestPlaying = null;
  let bestPaused = null;

  for (const state of tabStates.values()) {
    if (!state || !state.title) continue;
    if (state.isPlaying) {
      if (!bestPlaying || state.updatedAt > bestPlaying.updatedAt) {
        bestPlaying = state;
      }
    } else if (!bestPaused || state.updatedAt > bestPaused.updatedAt) {
      bestPaused = state;
    }
  }

  return bestPlaying || bestPaused || null;
}

function broadcastBest() {
  const best = pickBestTab();
  if (!best) return;
  activeMusicTabId = best.tabId;

  chrome.tabs.query({ url: AURA_URLS }, (tabs) => {
    for (const tab of tabs) {
      if (tab.id != null) {
        chrome.tabs.sendMessage(tab.id, { type: 'AURA_SYNC', payload: best }).catch(() => {});
      }
    }
  });
}

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabStates.delete(tabId)) {
    broadcastBest();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;

  if (message.type === 'AURA_NOW_PLAYING') {
    const tabId = sender.tab?.id;
    if (tabId != null && message.payload?.title) {
      tabStates.set(tabId, {
        ...message.payload,
        tabId,
        updatedAt: Date.now(),
      });
      broadcastBest();
    }
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'AURA_REQUEST_LATEST') {
    sendResponse({ payload: pickBestTab() });
    return true;
  }

  if (message.type === 'AURA_COMMAND' && activeMusicTabId != null) {
    chrome.tabs
      .sendMessage(activeMusicTabId, { type: 'AURA_EXEC', command: message.command })
      .catch(() => {});
    sendResponse({ ok: true });
    return true;
  }
});
