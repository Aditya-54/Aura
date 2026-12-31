import {
  AlertCircle,
  Check,
  Copy,
  Disc3,
  ExternalLink,
  LogOut,
  Pause,
  Play,
  Puzzle,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatTimeMs, searchLrcLib, type LrcLibRecord } from '../lib/lrc';
import {
  getConfiguredClientId,
  getRedirectUri,
  isLocalhostOrigin,
} from '../lib/spotify';
import type { TrackInfo } from '../types/aura';

interface MusicPanelProps {
  track: TrackInfo | null;
  progressMs: number;
  isPlaying: boolean;
  spotifyConnected: boolean;
  spotifyError: string | null;
  extensionConnected?: boolean;
  onExtensionCommand?: (cmd: 'PREV' | 'PLAY_PAUSE' | 'NEXT') => void;
  onSpotifyLogin: (clientId: string) => void;
  onSpotifyLogout: () => void;
  onSelectManualRecord: (record: LrcLibRecord) => void;
  onToggleManualPlay: () => void;
  onSeekManual: (ms: number) => void;
  onClose: () => void;
  initialTab?: 'spotify' | 'search';
}

export function MusicPanel({
  track,
  progressMs,
  isPlaying,
  spotifyConnected,
  spotifyError,
  extensionConnected = false,
  onExtensionCommand,
  onSpotifyLogin,
  onSpotifyLogout,
  onSelectManualRecord,
  onToggleManualPlay,
  onSeekManual,
  onClose,
  initialTab = 'spotify',
}: MusicPanelProps) {
  const [tab, setTab] = useState<'spotify' | 'search'>(initialTab);
  const [clientId, setClientId] = useState(() => getConfiguredClientId());
  const [copiedUri, setCopiedUri] = useState(false);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<LrcLibRecord[] | null>(null);

  const redirectUri = getRedirectUri();
  const onLocalhost = isLocalhostOrigin();

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchLrcLib(trimmed);
      setResults(found);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
      setResults(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <aside className="aura-panel aura-panel-left" role="dialog" aria-label="Music sources">
      <div className="panel-header">
        <div className="panel-title-group">
          <Disc3 size={16} className="panel-accent-icon" />
          <h3>Music</h3>
        </div>
        <button type="button" className="icon-close" onClick={onClose} aria-label="Close music panel">
          <X size={16} />
        </button>
      </div>

      <div className="segmented-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'spotify'}
          className={`seg-tab ${tab === 'spotify' ? 'is-active' : ''}`}
          onClick={() => setTab('spotify')}
        >
          Spotify
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'search'}
          className={`seg-tab ${tab === 'search' ? 'is-active' : ''}`}
          onClick={() => setTab('search')}
        >
          Search Lyrics
        </button>
      </div>

      {tab === 'spotify' && (
        <div className="panel-body">
          {onLocalhost && (
            <div className="panel-callout is-warn">
              <AlertCircle size={14} />
              <div>
                Spotify blocks <code>localhost</code>. Open{' '}
                <a
                  href={`http://127.0.0.1:${window.location.port || '5173'}${window.location.pathname}`}
                >
                  http://127.0.0.1:{window.location.port || '5173'}
                </a>{' '}
                to sign in.
              </div>
            </div>
          )}

          {spotifyError && (
            <div className="panel-callout is-error">
              <AlertCircle size={14} />
              <span>{spotifyError}</span>
            </div>
          )}

          {spotifyConnected ? (
            <div className="spotify-connected">
              <div className="status-row">
                <span className="status-dot is-online" />
                <span>Spotify connected (PKCE)</span>
                <button type="button" className="text-btn" onClick={onSpotifyLogout}>
                  <LogOut size={13} /> Disconnect
                </button>
              </div>
              {track?.source === 'spotify' ? (
                <div className="mini-track-card">
                  {track.albumArtUrl && (
                    <img src={track.albumArtUrl} alt="" className="mini-album-art" />
                  )}
                  <div className="mini-track-meta">
                    <div className="mini-track-title">{track.title}</div>
                    <div className="mini-track-artist">{track.artist}</div>
                    <div className="mini-track-time">
                      {formatTimeMs(progressMs)} / {formatTimeMs(track.durationMs)}
                      {isPlaying ? ' · Playing' : ' · Paused'}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="panel-muted">
                  Start playing a song on Spotify and Aura will automatically detect it and pull synced lyrics.
                </p>
              )}
            </div>
          ) : (
            <div className="spotify-setup">
              <label className="field-label" htmlFor="spotify-client-id">
                Spotify Client ID
              </label>
              <input
                id="spotify-client-id"
                type="text"
                className="field-input"
                placeholder="Paste your Client ID from Developer Dashboard"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              />

              <div className="redirect-box">
                <span className="redirect-label">Redirect URI to register</span>
                <div className="redirect-row">
                  <code>{redirectUri}</code>
                  <button
                    type="button"
                    className="copy-mini"
                    onClick={handleCopyUri}
                    title="Copy redirect URI"
                  >
                    {copiedUri ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={() => onSpotifyLogin(clientId)}
                disabled={!clientId.trim() || onLocalhost}
              >
                Connect with Spotify
              </button>

              <p className="panel-note">
                Uses OAuth 2.0 PKCE (no client secret). Per Spotify’s current rules, your app owner account needs
                Spotify Premium and each tester (max 5) must be added in Dashboard → Users &amp; Access.
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'search' && (
        <div className="panel-body">
          <form onSubmit={handleSearch} className="search-form">
            <input
              type="text"
              className="field-input"
              placeholder="Search song & artist…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="icon-btn-primary" disabled={searching} aria-label="Search song lyrics">
              <Search size={15} />
            </button>
          </form>

          {track && track.source === 'ytmusic' && (
            <div className="manual-player">
              <div className="manual-player-top">
                <div className="mini-track-meta">
                  <div className="mini-track-title">{track.title}</div>
                  <div className="mini-track-artist">{track.artist}</div>
                </div>
                <div className="manual-controls">
                  {extensionConnected && onExtensionCommand ? (
                    <>
                      <button
                        type="button"
                        className="circle-btn"
                        onClick={() => onExtensionCommand('PREV')}
                        title="Previous song"
                        aria-label="Previous song"
                      >
                        <SkipBack size={13} />
                      </button>
                      <button
                        type="button"
                        className="circle-btn is-accent"
                        onClick={() => onExtensionCommand('PLAY_PAUSE')}
                        title={isPlaying ? 'Pause' : 'Play'}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                      >
                        {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <button
                        type="button"
                        className="circle-btn"
                        onClick={() => onExtensionCommand('NEXT')}
                        title="Next song"
                        aria-label="Next song"
                      >
                        <SkipForward size={13} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="circle-btn"
                        onClick={() => onSeekManual(0)}
                        title="Restart"
                        aria-label="Restart song timer"
                      >
                        <RotateCcw size={13} />
                      </button>
                      <button
                        type="button"
                        className="circle-btn is-accent"
                        onClick={onToggleManualPlay}
                        title={isPlaying ? 'Pause' : 'Play'}
                        aria-label={isPlaying ? 'Pause lyric timer' : 'Play lyric timer'}
                      >
                        {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <input
                type="range"
                className="aura-range"
                min={0}
                max={Math.max(1000, track.durationMs)}
                step={500}
                value={Math.min(progressMs, Math.max(1000, track.durationMs))}
                onChange={(e) => onSeekManual(Number(e.target.value))}
                aria-label="Song position"
              />
              <div className="range-times">
                <span>{formatTimeMs(progressMs)}</span>
                {track.externalUrl && (
                  <a
                    href={track.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  >
                    Open tab <ExternalLink size={10} />
                  </a>
                )}
                <span>{formatTimeMs(track.durationMs)}</span>
              </div>
            </div>
          )}

          {searching && <p className="panel-muted">Searching LRCLIB…</p>}
          {searchError && <p className="panel-error">{searchError}</p>}

          {results && (
            <div className="search-results">
              {results.length === 0 ? (
                <p className="panel-muted">No matches found. Try fewer keywords or include the artist.</p>
              ) : (
                results.slice(0, 14).map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    className="result-row"
                    onClick={() => onSelectManualRecord(rec)}
                  >
                    <div className="result-meta">
                      <span className="result-title">{rec.trackName}</span>
                      <span className="result-sub">
                        {rec.artistName} · {formatTimeMs(rec.duration * 1000)}
                      </span>
                    </div>
                    <span className={`result-badge ${rec.syncedLyrics ? 'is-synced' : ''}`}>
                      {rec.instrumental ? 'Inst.' : rec.syncedLyrics ? 'Synced' : 'Plain'}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="extension-tip">
            <div className="extension-tip-head">
              <Puzzle size={13} />
              <span>
                {extensionConnected
                  ? 'Spotify Bridge connected!'
                  : 'Auto-detect Spotify Web (no API key needed)'}
              </span>
            </div>
            {extensionConnected ? (
              <p>
                Automatically syncing your playing track, cover art, and lyrics from Spotify Web.
              </p>
            ) : (
              <p>
                Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) → enable{' '}
                <strong>Developer mode</strong> → <strong>Load unpacked</strong> → pick the{' '}
                <code>extension/</code> folder.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
