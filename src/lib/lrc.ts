import type { LyricLine, LyricsState, TrackInfo } from '../types/aura';

export interface LrcLibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  duration: number;
  instrumental: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const rows = raw.split(/\r?\n/);

  for (const row of rows) {
    const matches = [...row.matchAll(TIMESTAMP_RE)];
    if (matches.length === 0) continue;

    const text = row.replace(TIMESTAMP_RE, '').trim();
    for (const m of matches) {
      const minutes = Number(m[1]);
      const seconds = Number(m[2]);
      const fracRaw = m[3] ?? '0';
      const fracMs =
        fracRaw.length === 1
          ? Number(fracRaw) * 100
          : fracRaw.length === 2
            ? Number(fracRaw) * 10
            : Number(fracRaw.slice(0, 3));
      const timeMs = minutes * 60_000 + seconds * 1000 + fracMs;
      lines.push({ timeMs, text });
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

export function getActiveLyricIndex(lines: LyricLine[], effectivePositionMs: number): number {
  if (lines.length === 0) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= effectivePositionMs) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}

async function fetchJsonWithFallback(path: string, signal?: AbortSignal): Promise<Response> {
  // Use local proxy only on loopback dev/self-hosted servers; verify JSON so static SPA fallbacks never break lyrics
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

  if (isLocal) {
    try {
      const proxied = await fetch(`/api/lrclib${path}`, { signal });
      const ct = proxied.headers.get('content-type') || '';
      if (ct.includes('application/json') && (proxied.ok || proxied.status === 404)) {
        return proxied;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
    }
  }
  return fetch(`https://lrclib.net/api${path}`, { signal });
}

export async function searchLrcLib(query: string, signal?: AbortSignal): Promise<LrcLibRecord[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({ q: trimmed });
  const res = await fetchJsonWithFallback(`/search?${params.toString()}`, signal);
  if (!res.ok) {
    throw new Error(`LRCLIB search failed (HTTP ${res.status})`);
  }
  const data = (await res.json()) as LrcLibRecord[];
  if (!Array.isArray(data)) return [];
  // Float synced lyrics to the top while preserving LRCLIB relevance within each group
  return [...data].sort((a, b) => Number(Boolean(b.syncedLyrics)) - Number(Boolean(a.syncedLyrics)));
}

export async function getLyricsByRecord(record: LrcLibRecord): Promise<LyricsState> {
  if (record.instrumental) {
    return {
      status: 'instrumental',
      lines: [],
      trackName: record.trackName,
      artistName: record.artistName,
      lrclibId: record.id,
    };
  }
  if (record.syncedLyrics && record.syncedLyrics.trim()) {
    const parsed = parseLrc(record.syncedLyrics);
    if (parsed.length > 0) {
      return {
        status: 'synced',
        lines: parsed,
        plainLyrics: record.plainLyrics ?? undefined,
        trackName: record.trackName,
        artistName: record.artistName,
        lrclibId: record.id,
      };
    }
  }
  if (record.plainLyrics && record.plainLyrics.trim()) {
    return {
      status: 'plain',
      lines: [],
      plainLyrics: record.plainLyrics.trim(),
      trackName: record.trackName,
      artistName: record.artistName,
      lrclibId: record.id,
    };
  }
  return {
    status: 'not-found',
    lines: [],
    trackName: record.trackName,
    artistName: record.artistName,
  };
}

export async function fetchLyricsForTrack(
  track: TrackInfo,
  signal?: AbortSignal
): Promise<LyricsState> {
  const params = new URLSearchParams({
    track_name: track.title,
    artist_name: track.artist,
  });
  if (track.album) params.set('album_name', track.album);
  if (track.durationMs > 0) {
    params.set('duration', String(Math.round(track.durationMs / 1000)));
  }

  try {
    // 1. Exact match via /get
    const exactRes = await fetchJsonWithFallback(`/get?${params.toString()}`, signal);
    if (exactRes.ok) {
      const record = (await exactRes.json()) as LrcLibRecord;
      const state = await getLyricsByRecord(record);
      if (state.status !== 'not-found') return state;
    }

    // 2. Fuzzy search fallback (helps with "Remastered", "(feat. X)", or slightly different durations)
    const cleanTitle = track.title.replace(/\s*[\(\[].*?[\)\]]\s*/g, ' ').replace(/\s*-\s*remaster.*$/i, '').trim();
    const primaryArtist = track.artist.split(',')[0].trim();
    const results = await searchLrcLib(`${cleanTitle} ${primaryArtist}`, signal);

    if (results.length === 0) {
      return { status: 'not-found', lines: [], trackName: track.title, artistName: track.artist };
    }

    // Prefer synced lyrics closest to track duration
    const targetSec = track.durationMs / 1000;
    const synced = results.filter((r) => r.syncedLyrics && r.syncedLyrics.trim());
    const pool = synced.length > 0 ? synced : results;
    const best =
      targetSec > 0
        ? pool.reduce((prev, curr) =>
            Math.abs(curr.duration - targetSec) < Math.abs(prev.duration - targetSec) ? curr : prev
          )
        : pool[0];

    return getLyricsByRecord(best);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return {
      status: 'error',
      lines: [],
      errorMessage: err instanceof Error ? err.message : 'Could not reach LRCLIB.',
    };
  }
}

const OFFSET_PREFIX = 'aura.lyricOffset.';

export function loadTrackOffset(trackId: string): number {
  try {
    const raw = localStorage.getItem(OFFSET_PREFIX + trackId);
    if (!raw) return 0;
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function saveTrackOffset(trackId: string, offsetMs: number): void {
  try {
    if (offsetMs === 0) {
      localStorage.removeItem(OFFSET_PREFIX + trackId);
    } else {
      localStorage.setItem(OFFSET_PREFIX + trackId, String(offsetMs));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function formatTimeMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
