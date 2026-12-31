// Two-way bridge between Aura web app and the active Spotify / YouTube / YT Music tab.
(() => {
  const push = (payload) => {
    if (!payload) return;
    window.postMessage({ source: 'aura-extension', type: 'NOW_PLAYING', payload }, '*');
  };

  window.postMessage({ source: 'aura-extension', type: 'READY' }, '*');

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'AURA_SYNC') {
      push(msg.payload);
    }
  });

  // Forward remote playback commands from Aura -> background -> music tab
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.source !== 'aura-app' || data.type !== 'COMMAND') return;
    chrome.runtime.sendMessage({ type: 'AURA_COMMAND', command: data.command }).catch(() => {});
  });

  chrome.runtime.sendMessage({ type: 'AURA_REQUEST_LATEST' }, (res) => {
    if (res && res.payload) push(res.payload);
  });
})();
