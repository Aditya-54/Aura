// Reads Spotify Web playback + executes remote Prev / Play-Pause / Next commands.
(() => {
  function parseClockTime(str) {
    if (!str) return 0;
    const parts = str.trim().split(':').map((n) => Number(n));
    if (parts.some((n) => Number.isNaN(n))) return 0;
    if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
    if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    return 0;
  }

  function readPlayback() {
    const ms = navigator.mediaSession?.metadata;
    let title = ms?.title?.trim() || '';
    let artist = ms?.artist?.trim() || '';
    let album = ms?.album?.trim() || '';
    let albumArtUrl = '';

    if (ms?.artwork && ms.artwork.length > 0) {
      const sorted = [...ms.artwork].sort((a, b) => {
        const aw = parseInt((a.sizes || '0').split('x')[0], 10) || 0;
        const bw = parseInt((b.sizes || '0').split('x')[0], 10) || 0;
        return bw - aw;
      });
      albumArtUrl = sorted[0]?.src || '';
    }

    const titleEl = document.querySelector(
      '[data-testid="context-item-info-title"] a, [data-testid="context-item-info-title"]'
    );
    const artistEl = document.querySelector('[data-testid="context-item-info-subtitles"]');
    if (!title && titleEl) title = titleEl.textContent?.trim() || '';
    if (!artist && artistEl) artist = artistEl.textContent?.trim() || '';

    const posEl = document.querySelector('[data-testid="playback-position"]');
    const durEl = document.querySelector('[data-testid="playback-duration"]');
    const progressMs = parseClockTime(posEl?.textContent);
    const durationMs = parseClockTime(durEl?.textContent);

    const pauseBtn = document.querySelector(
      '[data-testid="control-button-playpause"][aria-label*="Pause" i]'
    );
    const isPlaying = Boolean(pauseBtn) || navigator.mediaSession?.playbackState === 'playing';

    if (!title) return null;

    return {
      source: 'spotify',
      title,
      artist: artist || 'Unknown Artist',
      album,
      albumArtUrl,
      progressMs,
      durationMs,
      isPlaying,
      canControl: true,
      url: location.href,
    };
  }

  function executeCommand(command) {
    if (command === 'NEXT') {
      document.querySelector('[data-testid="control-button-skip-forward"]')?.click();
    } else if (command === 'PREV') {
      document.querySelector('[data-testid="control-button-skip-back"]')?.click();
    } else if (command === 'PLAY_PAUSE') {
      document.querySelector('[data-testid="control-button-playpause"]')?.click();
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'AURA_EXEC' && msg.command) {
      executeCommand(msg.command);
      setTimeout(sendNow, 280);
    }
  });

  function sendNow() {
    const data = readPlayback();
    if (!data) return;
    chrome.runtime.sendMessage({ type: 'AURA_NOW_PLAYING', payload: data }).catch(() => {});
  }

  let lastSignature = '';
  function tick() {
    const data = readPlayback();
    if (!data) return;
    const sig = `${data.title}|${data.artist}|${data.isPlaying}|${Math.floor(data.progressMs / 1000)}`;
    if (sig === lastSignature) return;
    lastSignature = sig;
    chrome.runtime.sendMessage({ type: 'AURA_NOW_PLAYING', payload: data }).catch(() => {});
  }

  setInterval(tick, 800);
  setTimeout(sendNow, 400);
})();
