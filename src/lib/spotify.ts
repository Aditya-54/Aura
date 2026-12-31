import type { TrackInfo } from '../types/aura';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_CURRENT_PLAYING_URL = 'https://api.spotify.com/v1/me/player/currently-playing';
const SPOTIFY_SCOPES = 'user-read-currently-playing user-read-playback-state';

const STORAGE_TOKENS_KEY = 'aura.spotify.tokens';
const STORAGE_CLIENT_ID_KEY = 'aura.spotify.clientId';
const SESSION_VERIFIER_KEY = 'aura.spotify.pkceVerifier';
const SESSION_STATE_KEY = 'aura.spotify.oauthState';
const SESSION_REDIRECT_KEY = 'aura.spotify.redirectUri';

export interface SpotifyTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
}

export interface SpotifyPlaybackSnapshot {
  track: TrackInfo | null;
  progressMs: number;
  isPlaying: boolean;
  retryAfterMs?: number;
  error?: string;
  errorCode?: number;
}

export function getConfiguredClientId(): string {
  const envId = (import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined)?.trim();
  const storedId = localStorage.getItem(STORAGE_CLIENT_ID_KEY)?.trim();
  if (storedId) return storedId;
  if (envId && envId !== 'your_spotify_client_id_here') return envId;
  return '';
}

export function saveClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(STORAGE_CLIENT_ID_KEY, trimmed);
  } else {
    localStorage.removeItem(STORAGE_CLIENT_ID_KEY);
  }
}

export function getRedirectUri(): string {
  const envUri = (import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string | undefined)?.trim();
  if (envUri) return envUri;
  // Always enforce explicit IPv4 loopback 127.0.0.1 instead of localhost
  const { protocol, hostname, port } = window.location;
  const safeHost = hostname === 'localhost' ? '127.0.0.1' : hostname;
  return `${protocol}//${safeHost}${port ? `:${port}` : ''}/callback`;
}

export function isLocalhostOrigin(): boolean {
  return window.location.hostname === 'localhost';
}

export function loadStoredTokens(): SpotifyTokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_TOKENS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpotifyTokens;
    if (!parsed.accessToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveTokens(tokens: SpotifyTokens): void {
  localStorage.setItem(STORAGE_TOKENS_KEY, JSON.stringify(tokens));
}

export function clearSpotifySession(): void {
  localStorage.removeItem(STORAGE_TOKENS_KEY);
  sessionStorage.removeItem(SESSION_VERIFIER_KEY);
  sessionStorage.removeItem(SESSION_STATE_KEY);
  sessionStorage.removeItem(SESSION_REDIRECT_KEY);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

export async function beginSpotifyLogin(clientIdOverride?: string): Promise<{ error?: string }> {
  const raw = clientIdOverride ?? getConfiguredClientId();
  const clientId = raw.trim().replace(/^["']|["']$/g, '').replace(/\s+/g, '');
  if (!clientId) {
    return { error: 'Enter your Spotify Client ID first.' };
  }
  if (!/^[a-f0-9]{32}$/i.test(clientId)) {
    return {
      error: `That doesn’t look like a Spotify Client ID (expected 32 hex characters, got ${clientId.length}). Copy "Client ID" from Developer Dashboard → your app → Settings (not the Client Secret or app name).`,
    };
  }
  if (isLocalhostOrigin()) {
    return { error: 'Open Aura at http://127.0.0.1:5173 (Spotify blocks localhost).' };
  }

  saveClientId(clientId);
  const redirectUri = getRedirectUri();
  const verifier = generateRandomString(64);
  const state = generateRandomString(24);
  const challenge = await generateCodeChallenge(verifier);

  sessionStorage.setItem(SESSION_VERIFIER_KEY, verifier);
  sessionStorage.setItem(SESSION_STATE_KEY, state);
  sessionStorage.setItem(SESSION_REDIRECT_KEY, redirectUri);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
    scope: SPOTIFY_SCOPES,
  });

  window.location.assign(`${SPOTIFY_AUTH_URL}?${params.toString()}`);
  return {};
}

export async function handleSpotifyCallback(): Promise<{
  handled: boolean;
  tokens?: SpotifyTokens;
  error?: string;
}> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const errorParam = url.searchParams.get('error');
  const returnedState = url.searchParams.get('state');

  if (!code && !errorParam) {
    return { handled: false };
  }

  // Always clean callback query params from address bar
  const cleanPath = url.pathname === '/callback' ? '/' : url.pathname;
  window.history.replaceState({}, document.title, cleanPath);

  if (errorParam) {
    return {
      handled: true,
      error: errorParam === 'access_denied' ? 'Spotify login was cancelled.' : `Spotify error: ${errorParam}`,
    };
  }

  const expectedState = sessionStorage.getItem(SESSION_STATE_KEY);
  const verifier = sessionStorage.getItem(SESSION_VERIFIER_KEY);
  const redirectUri = sessionStorage.getItem(SESSION_REDIRECT_KEY) || getRedirectUri();
  const clientId = getConfiguredClientId();

  sessionStorage.removeItem(SESSION_STATE_KEY);
  sessionStorage.removeItem(SESSION_VERIFIER_KEY);
  sessionStorage.removeItem(SESSION_REDIRECT_KEY);

  if (!expectedState || returnedState !== expectedState) {
    return { handled: true, error: 'Spotify login state mismatch. Please try again.' };
  }
  if (!verifier || !clientId || !code) {
    return { handled: true, error: 'Missing PKCE verifier or Client ID. Please reconnect.' };
  }

  try {
    const res = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const desc = (errBody as { error_description?: string }).error_description;
      return { handled: true, error: desc || `Token exchange failed (HTTP ${res.status}).` };
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    const tokens: SpotifyTokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + Math.max(60, data.expires_in - 45) * 1000,
    };
    saveTokens(tokens);
    return { handled: true, tokens };
  } catch (err) {
    return {
      handled: true,
      error: err instanceof Error ? err.message : 'Network error during Spotify login.',
    };
  }
}

export async function refreshSpotifyTokens(current: SpotifyTokens): Promise<SpotifyTokens | null> {
  const clientId = getConfiguredClientId();
  if (!current.refreshToken || !clientId) return null;

  try {
    const res = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: current.refreshToken,
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    const updated: SpotifyTokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? current.refreshToken,
      expiresAt: Date.now() + Math.max(60, data.expires_in - 45) * 1000,
    };
    saveTokens(updated);
    return updated;
  } catch {
    return null;
  }
}

interface SpotifyCurrentlyPlayingResponse {
  is_playing: boolean;
  progress_ms: number | null;
  currently_playing_type?: string;
  item: {
    id: string;
    name: string;
    duration_ms: number;
    artists?: { name: string }[];
    album?: {
      name?: string;
      images?: { url: string; width?: number }[];
    };
    external_urls?: { spotify?: string };
  } | null;
}

export async function fetchSpotifyCurrentlyPlaying(
  tokens: SpotifyTokens,
  onTokenRefresh: (newTokens: SpotifyTokens | null) => void
): Promise<SpotifyPlaybackSnapshot> {
  let active = tokens;

  if (Date.now() >= active.expiresAt) {
    const refreshed = await refreshSpotifyTokens(active);
    if (!refreshed) {
      onTokenRefresh(null);
      return { track: null, progressMs: 0, isPlaying: false, error: 'Spotify session expired.', errorCode: 401 };
    }
    active = refreshed;
    onTokenRefresh(refreshed);
  }

  const perform = async (accessToken: string) =>
    fetch(SPOTIFY_CURRENT_PLAYING_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

  let res: Response;
  try {
    res = await perform(active.accessToken);
  } catch {
    return { track: null, progressMs: 0, isPlaying: false, error: 'Could not reach Spotify.' };
  }

  if (res.status === 401) {
    const refreshed = await refreshSpotifyTokens(active);
    if (!refreshed) {
      onTokenRefresh(null);
      return { track: null, progressMs: 0, isPlaying: false, error: 'Spotify session expired.', errorCode: 401 };
    }
    active = refreshed;
    onTokenRefresh(refreshed);
    res = await perform(active.accessToken);
  }

  if (res.status === 204) {
    return { track: null, progressMs: 0, isPlaying: false };
  }

  if (res.status === 429) {
    const retrySec = Number(res.headers.get('Retry-After') || '5');
    return {
      track: null,
      progressMs: 0,
      isPlaying: false,
      retryAfterMs: Math.max(3000, retrySec * 1000),
      error: 'Spotify rate limit reached. Pausing briefly…',
      errorCode: 429,
    };
  }

  if (res.status === 403) {
    return {
      track: null,
      progressMs: 0,
      isPlaying: false,
      error: 'Access denied (403). Make sure your Spotify account is Premium and allowlisted in the Developer Dashboard (max 5 users).',
      errorCode: 403,
    };
  }

  if (!res.ok) {
    return {
      track: null,
      progressMs: 0,
      isPlaying: false,
      error: `Spotify playback error (HTTP ${res.status}).`,
      errorCode: res.status,
    };
  }

  const data = (await res.json()) as SpotifyCurrentlyPlayingResponse;
  if (!data.item || data.currently_playing_type === 'ad') {
    return { track: null, progressMs: 0, isPlaying: false };
  }

  const images = data.item.album?.images ?? [];
  const bestImage = images.length > 0 ? images[0].url : undefined;

  return {
    track: {
      id: `sp:${data.item.id}`,
      title: data.item.name,
      artist: (data.item.artists ?? []).map((a) => a.name).join(', ') || 'Unknown Artist',
      album: data.item.album?.name,
      durationMs: data.item.duration_ms || 0,
      albumArtUrl: bestImage,
      source: 'spotify',
      externalUrl: data.item.external_urls?.spotify,
    },
    progressMs: data.progress_ms ?? 0,
    isPlaying: Boolean(data.is_playing),
  };
}
