import { Music2, RotateCcw, Search } from 'lucide-react';
import { getActiveLyricIndex } from '../lib/lrc';
import type { LyricsState, TrackInfo } from '../types/aura';

interface LyricsOverlayProps {
  track: TrackInfo | null;
  lyrics: LyricsState;
  progressMs: number;
  offsetMs: number;
  onShiftOffset: (deltaMs: number) => void;
  onResetOffset: () => void;
  onOpenSearch?: () => void;
}

export function LyricsOverlay({
  track,
  lyrics,
  progressMs,
  offsetMs,
  onShiftOffset,
  onResetOffset,
  onOpenSearch,
}: LyricsOverlayProps) {
  if (!track) {
    return (
      <div className="lyrics-empty">
        <h1>Rest your eyes on the night</h1>
        <p>Connect Spotify or search any song for synced lyrics</p>
      </div>
    );
  }

  if (lyrics.status === 'loading') {
    return (
      <div className="lyrics-status">
        <div className="lyrics-pulse" aria-hidden="true" />
        <p>Finding synced lyrics for “{track.title}”…</p>
      </div>
    );
  }

  if (lyrics.status === 'instrumental') {
    return (
      <div className="lyrics-status">
        <Music2 size={22} className="lyrics-status-icon" />
        <h2 className="lyrics-status-title">Instrumental</h2>
        <p>Just breathe and drift with the sound.</p>
      </div>
    );
  }

  if (lyrics.status === 'not-found') {
    return (
      <div className="lyrics-status">
        <h2 className="lyrics-status-title">No synced lyrics found</h2>
        <p>
          LRCLIB didn’t have lyrics for “{track.title}” by {track.artist}.
        </p>
        {onOpenSearch && (
          <button type="button" className="lyrics-action-pill fade-ui" onClick={onOpenSearch}>
            <Search size={13} />
            Try another match
          </button>
        )}
      </div>
    );
  }

  if (lyrics.status === 'error') {
    return (
      <div className="lyrics-status">
        <h2 className="lyrics-status-title">Lyrics unavailable</h2>
        <p>{lyrics.errorMessage || 'Could not reach LRCLIB right now.'}</p>
      </div>
    );
  }

  if (lyrics.status === 'plain' && lyrics.plainLyrics) {
    return (
      <div className="lyrics-plain-wrap">
        <div className="lyrics-plain-head">
          <span className="lyrics-badge">Unsynced lyrics</span>
          {onOpenSearch && (
            <button type="button" className="lyrics-badge-btn fade-ui" onClick={onOpenSearch}>
              <Search size={11} />
              Find synced
            </button>
          )}
        </div>
        <div className="lyrics-plain-scroll">{lyrics.plainLyrics}</div>
      </div>
    );
  }

  if (lyrics.status !== 'synced' || lyrics.lines.length === 0) {
    return null;
  }

  const effectiveMs = progressMs + offsetMs;
  const activeIdx = getActiveLyricIndex(lyrics.lines, effectiveMs);
  const currentLine = activeIdx >= 0 ? lyrics.lines[activeIdx] : null;
  const nextLine = lyrics.lines[activeIdx + 1] ?? null;
  const prevLine = activeIdx > 0 ? lyrics.lines[activeIdx - 1] : null;

  const currentText = currentLine?.text?.trim() || (activeIdx === -1 ? '♪' : '⋯');
  const nextText = nextLine?.text?.trim() || '';
  const prevText = prevLine?.text?.trim() || '';
  const offsetLabel = `${offsetMs >= 0 ? '+' : ''}${(offsetMs / 1000).toFixed(1)}s`;

  return (
    <div className="lyrics-wrap" aria-live="polite">
      <div className="lyrics-line lyrics-prev" key={`p-${activeIdx - 1}`}>
        {prevText}
      </div>

      <div className="lyrics-line lyrics-current" key={`c-${activeIdx}`}>
        {currentText}
      </div>

      <div className="lyrics-line lyrics-next" key={`n-${activeIdx + 1}`}>
        {nextText}
      </div>

      <div className="lyrics-timing fade-ui" role="group" aria-label="Lyric timing adjustment">
        <button
          type="button"
          className="timing-btn"
          onClick={() => onShiftOffset(-500)}
          title="Shift lyrics earlier by 0.5s"
        >
          −0.5s
        </button>
        <button
          type="button"
          className="timing-btn"
          onClick={() => onShiftOffset(-100)}
          title="Shift lyrics earlier by 0.1s"
        >
          −0.1s
        </button>
        <button
          type="button"
          className={`timing-readout ${offsetMs !== 0 ? 'is-shifted' : ''}`}
          onClick={onResetOffset}
          title="Reset lyric timing offset"
        >
          <span>{offsetLabel}</span>
          {offsetMs !== 0 && <RotateCcw size={11} />}
        </button>
        <button
          type="button"
          className="timing-btn"
          onClick={() => onShiftOffset(100)}
          title="Shift lyrics later by 0.1s"
        >
          +0.1s
        </button>
        <button
          type="button"
          className="timing-btn"
          onClick={() => onShiftOffset(500)}
          title="Shift lyrics later by 0.5s"
        >
          +0.5s
        </button>
      </div>
    </div>
  );
}
