import { CheckSquare, CloudRain, Disc3, Eye, Music2, Radio, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { AmbientMixer } from './components/AmbientMixer';
import { ClockAndTimer } from './components/ClockAndTimer';
import { ControlDock } from './components/ControlDock';
import { LyricsOverlay } from './components/LyricsOverlay';
import { MusicPanel } from './components/MusicPanel';
import { RoomPanel } from './components/RoomPanel';
import { TodoList } from './components/TodoList';
import { VisualizerCanvas } from './components/VisualizerCanvas';
import { VisualizerPanel } from './components/VisualizerPanel';
import { ambientAudio } from './lib/ambientAudio';
import { isAudioCaptureSupported, TabAudioCapture } from './lib/audioCapture';
import { lookupCoverArt } from './lib/coverArt';
import {
  fetchLyricsForTrack,
  getLyricsByRecord,
  loadTrackOffset,
  saveTrackOffset,
  type LrcLibRecord,
} from './lib/lrc';
import { extractPaletteFromImage, hexCss, SCENE_PALETTES } from './lib/palettes';
import {
  createRoomSocket,
  getRoomCodeFromUrl,
  type RoomAck,
  type RoomPlaybackPayload,
  type RoomScenePayload,
} from './lib/roomClient';
import {
  beginSpotifyLogin,
  clearSpotifySession,
  fetchSpotifyCurrentlyPlaying,
  handleSpotifyCallback,
  loadStoredTokens,
  type SpotifyTokens,
} from './lib/spotify';
import type {
  AudioEnhanceSettings,
  ChatMessage,
  ColorPalette,
  LyricsState,
  RoomMember,
  SceneId,
  TrackInfo,
  VisualizerSettings,
} from './types/aura';

const IDLE_TIMEOUT_MS = 3500;
const SHOW_ROOMS = import.meta.env.VITE_ENABLE_ROOMS === 'true';
const DEFAULT_FX: VisualizerSettings = {
  overlay: 'bars',
  intensity: 1.0,
  beatRipples: true,
  bassBloom: true,
  goosebumpMode: true,
};

const DEFAULT_AUDIO_ENHANCE: AudioEnhanceSettings = {
  outputEnabled: false,
  preset: 'goosebumps',
  bassBoost: 10.5,
  clarity: 5.5,
  space3D: 0.36,
  orbit8D: false,
  orbitSpeed: 0.12,
  masterVolume: 0.92,
};

function loadAudioEnhanceSettings(): AudioEnhanceSettings {
  try {
    const raw = localStorage.getItem('aura.audioEnhance');
    if (!raw) return DEFAULT_AUDIO_ENHANCE;
    const p = JSON.parse(raw) as Partial<AudioEnhanceSettings>;
    return {
      outputEnabled: Boolean(p.outputEnabled),
      preset:
        p.preset === 'flat' ||
        p.preset === 'deep-bass' ||
        p.preset === 'hd-clarity' ||
        p.preset === 'goosebumps' ||
        p.preset === 'concert-hall'
          ? p.preset
          : DEFAULT_AUDIO_ENHANCE.preset,
      bassBoost:
        typeof p.bassBoost === 'number'
          ? Math.max(0, Math.min(14, p.bassBoost))
          : DEFAULT_AUDIO_ENHANCE.bassBoost,
      clarity:
        typeof p.clarity === 'number'
          ? Math.max(0, Math.min(10, p.clarity))
          : DEFAULT_AUDIO_ENHANCE.clarity,
      space3D:
        typeof p.space3D === 'number'
          ? Math.max(0, Math.min(0.8, p.space3D))
          : DEFAULT_AUDIO_ENHANCE.space3D,
      orbit8D: typeof p.orbit8D === 'boolean' ? p.orbit8D : DEFAULT_AUDIO_ENHANCE.orbit8D,
      orbitSpeed:
        typeof p.orbitSpeed === 'number'
          ? Math.max(0.05, Math.min(0.32, p.orbitSpeed))
          : DEFAULT_AUDIO_ENHANCE.orbitSpeed,
      masterVolume: DEFAULT_AUDIO_ENHANCE.masterVolume,
    };
  } catch {
    return DEFAULT_AUDIO_ENHANCE;
  }
}

function loadVisualizerSettings(): VisualizerSettings {
  try {
    const raw = localStorage.getItem('aura.fx');
    if (!raw) return DEFAULT_FX;
    const parsed = JSON.parse(raw) as Partial<VisualizerSettings>;
    return {
      overlay:
        parsed.overlay === 'off' ||
        parsed.overlay === 'halo' ||
        parsed.overlay === 'bars' ||
        parsed.overlay === 'wave'
          ? parsed.overlay
          : DEFAULT_FX.overlay,
      intensity:
        typeof parsed.intensity === 'number'
          ? Math.max(0.3, Math.min(1.8, parsed.intensity))
          : DEFAULT_FX.intensity,
      beatRipples: typeof parsed.beatRipples === 'boolean' ? parsed.beatRipples : DEFAULT_FX.beatRipples,
      bassBloom: typeof parsed.bassBloom === 'boolean' ? parsed.bassBloom : DEFAULT_FX.bassBloom,
      goosebumpMode:
        typeof parsed.goosebumpMode === 'boolean' ? parsed.goosebumpMode : DEFAULT_FX.goosebumpMode,
    };
  } catch {
    return DEFAULT_FX;
  }
}

export function App() {
  const [scene, setScene] = useState<SceneId>(() => {
    const saved = localStorage.getItem('aura.scene');
    if (
      saved === 'aurora' ||
      saved === 'rainy-window' ||
      saved === 'galaxy' ||
      saved === 'fireflies' ||
      saved === 'ocean-waves' ||
      saved === 'neon-pulse' ||
      saved === 'starfield' ||
      saved === 'sakura-night' ||
      saved === 'twilight-meteor' ||
      saved === 'anime-run' ||
      saved === 'night-train'
    ) {
      return saved;
    }
    return 'aurora';
  });

  const [useAlbumPalette, setUseAlbumPalette] = useState(true);
  const [albumPalette, setAlbumPalette] = useState<ColorPalette | null>(null);

  const [spotifyTokens, setSpotifyTokens] = useState<SpotifyTokens | null>(() => loadStoredTokens());
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  const [track, setTrack] = useState<TrackInfo | null>(null);
  const [progressMs, setProgressMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [lyrics, setLyrics] = useState<LyricsState>({ status: 'idle', lines: [] });
  const [lyricOffsetMs, setLyricOffsetMs] = useState(0);
  const skipNextAutoFetchRef = useRef(false);

  const [audioActive, setAudioActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isIdle, setIsIdle] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [musicOpen, setMusicOpen] = useState(false);
  const [musicInitialTab, setMusicInitialTab] = useState<'spotify' | 'search'>('spotify');
  const [todoOpen, setTodoOpen] = useState(false);
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [fxSettings, setFxSettings] = useState<VisualizerSettings>(() => loadVisualizerSettings());
  const [audioEnhance, setAudioEnhance] = useState<AudioEnhanceSettings>(() =>
    loadAudioEnhanceSettings()
  );
  const [demoPulse, setDemoPulse] = useState(false);

  useEffect(() => {
    localStorage.setItem('aura.fx', JSON.stringify(fxSettings));
  }, [fxSettings]);

  useEffect(() => {
    localStorage.setItem('aura.audioEnhance', JSON.stringify(audioEnhance));
    audioCaptureRef.current.applyEnhanceSettings(audioEnhance);
  }, [audioEnhance]);

  // Room state (hidden behind VITE_ENABLE_ROOMS=true while shipping v1)
  const urlRoomCode = useMemo(() => (SHOW_ROOMS ? getRoomCodeFromUrl() : null), []);
  const [roomOpen, setRoomOpen] = useState(() => Boolean(urlRoomCode));
  const [displayName, setDisplayName] = useState(
    () => localStorage.getItem('aura.displayName') || 'Night Owl'
  );
  const [socketConnected, setSocketConnected] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomMembers, setRoomMembers] = useState<RoomMember[]>([]);
  const [roomMessages, setRoomMessages] = useState<ChatMessage[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const roomOpenRef = useRef<boolean>(roomOpen);
  const applyingRemoteRef = useRef(false);
  const trackRef = useRef<TrackInfo | null>(track);
  const progressRef = useRef<number>(progressMs);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const lyricOffsetRef = useRef<number>(lyricOffsetMs);

  const audioCaptureRef = useRef<TabAudioCapture>(new TabAudioCapture());
  const idleTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(Date.now());
  const audioSupported = useMemo(() => isAudioCaptureSupported(), []);
  const albumArtUrl = track?.albumArtUrl;

  const anyPanelOpen = musicOpen || todoOpen || ambientOpen || roomOpen || fxOpen;

  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);
  useEffect(() => {
    roomOpenRef.current = roomOpen;
    if (roomOpen) setHasUnreadChat(false);
  }, [roomOpen]);
  useEffect(() => {
    trackRef.current = track;
  }, [track]);
  useEffect(() => {
    progressRef.current = progressMs;
  }, [progressMs]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    lyricOffsetRef.current = lyricOffsetMs;
  }, [lyricOffsetMs]);
  useEffect(() => {
    localStorage.setItem('aura.displayName', displayName);
  }, [displayName]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    localStorage.setItem('aura.scene', scene);
  }, [scene]);

  // Connect to Socket.IO room server lazily when rooms panel opens or URL has ?room=
  const ensureSocket = useCallback((): Socket => {
    if (socketRef.current) return socketRef.current;
    const socket = createRoomSocket();
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('room:members', (members: RoomMember[]) => {
      setRoomMembers(members);
    });

    socket.on('room:message', (msg: ChatMessage) => {
      setRoomMessages((prev) => [...prev.slice(-79), msg]);
      if (!roomOpenRef.current && !msg.system) {
        setHasUnreadChat(true);
      }
    });

    socket.on('room:scene', (payload: RoomScenePayload) => {
      applyingRemoteRef.current = true;
      setScene(payload.scene);
      setUseAlbumPalette(payload.useAlbumPalette);
      window.setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 60);
    });

    socket.on('room:playback', (payload: RoomPlaybackPayload) => {
      applyingRemoteRef.current = true;
      if (payload.track) {
        const latency = payload.isPlaying && payload.updatedAt ? Math.max(0, Date.now() - payload.updatedAt) : 0;
        setTrack({ ...payload.track, source: 'room' });
        setProgressMs(payload.progressMs + latency);
        setIsPlaying(payload.isPlaying);
        setLyricOffsetMs(payload.lyricOffsetMs);
        lastTickRef.current = Date.now();
      } else {
        setTrack(null);
        setIsPlaying(false);
        setProgressMs(0);
      }
      window.setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 80);
    });

    return socket;
  }, []);

  useEffect(() => {
    if (roomOpen || urlRoomCode) {
      ensureSocket();
    }
  }, [roomOpen, urlRoomCode, ensureSocket]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, []);

  const broadcastScene = useCallback((nextScene: SceneId, nextUsePalette: boolean) => {
    if (applyingRemoteRef.current) return;
    if (roomIdRef.current && socketRef.current?.connected) {
      socketRef.current.emit('room:scene', { scene: nextScene, useAlbumPalette: nextUsePalette });
    }
  }, []);

  const broadcastPlayback = useCallback(
    (nextTrack: TrackInfo | null, nextProgressMs: number, nextIsPlaying: boolean, nextOffsetMs: number) => {
      if (applyingRemoteRef.current) return;
      if (roomIdRef.current && socketRef.current?.connected) {
        socketRef.current.emit('room:playback', {
          track: nextTrack,
          progressMs: nextProgressMs,
          isPlaying: nextIsPlaying,
          lyricOffsetMs: nextOffsetMs,
        });
      }
    },
    []
  );

  const handleSelectScene = useCallback(
    (next: SceneId) => {
      setScene(next);
      broadcastScene(next, useAlbumPalette);
    },
    [broadcastScene, useAlbumPalette]
  );

  const handleToggleAlbumPalette = useCallback(() => {
    setUseAlbumPalette((prev) => {
      const next = !prev;
      broadcastScene(scene, next);
      return next;
    });
  }, [broadcastScene, scene]);

  const applyRoomSnapshot = useCallback((ack: RoomAck & { ok: true }) => {
    setRoomId(ack.state.roomId);
    setRoomMembers(ack.members);
    setRoomMessages(ack.messages);
    setRoomError(null);
    applyingRemoteRef.current = true;
    setScene(ack.state.scene);
    setUseAlbumPalette(ack.state.useAlbumPalette);
    if (ack.state.track) {
      const elapsed =
        ack.state.isPlaying && ack.state.updatedAt ? Math.max(0, Date.now() - ack.state.updatedAt) : 0;
      setTrack({ ...ack.state.track, source: 'room' });
      setProgressMs(ack.state.progressMs + elapsed);
      setIsPlaying(ack.state.isPlaying);
      setLyricOffsetMs(ack.state.lyricOffsetMs);
      lastTickRef.current = Date.now();
    }
    window.setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 80);

    // Put room code in URL for easy copying / refreshing
    const url = new URL(window.location.href);
    url.searchParams.set('room', ack.state.roomId);
    window.history.replaceState({}, document.title, url.toString());
  }, []);

  const handleCreateRoom = useCallback(() => {
    const socket = ensureSocket();
    setRoomBusy(true);
    setRoomError(null);
    const timeout = window.setTimeout(() => {
      setRoomBusy(false);
      setRoomError('Could not reach room server. Start it with: npm run server');
    }, 4500);

    socket.emit(
      'room:create',
      {
        name: displayName,
        initialScene: scene,
        useAlbumPalette,
        track: trackRef.current,
        progressMs: progressRef.current,
        isPlaying: isPlayingRef.current,
        lyricOffsetMs: lyricOffsetRef.current,
      },
      (ack: RoomAck) => {
        window.clearTimeout(timeout);
        setRoomBusy(false);
        if (ack.ok) {
          applyRoomSnapshot(ack);
          showToast(`Room ${ack.state.roomId} created`);
        } else {
          setRoomError(ack.error);
        }
      }
    );
  }, [ensureSocket, displayName, scene, useAlbumPalette, applyRoomSnapshot, showToast]);

  const handleJoinRoom = useCallback(
    (code: string) => {
      const socket = ensureSocket();
      setRoomBusy(true);
      setRoomError(null);
      const timeout = window.setTimeout(() => {
        setRoomBusy(false);
        setRoomError('Could not reach room server. Start it with: npm run server');
      }, 4500);

      socket.emit('room:join', { roomId: code, name: displayName }, (ack: RoomAck) => {
        window.clearTimeout(timeout);
        setRoomBusy(false);
        if (ack.ok) {
          applyRoomSnapshot(ack);
          showToast(`Joined room ${ack.state.roomId}`);
        } else {
          setRoomError(ack.error);
        }
      });
    },
    [ensureSocket, displayName, applyRoomSnapshot, showToast]
  );

  const handleLeaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    setRoomId(null);
    setRoomMembers([]);
    setRoomMessages([]);
    setHasUnreadChat(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, document.title, url.pathname + url.search);
    showToast('Left room');
  }, [showToast]);

  const handleSendChat = useCallback(
    (text: string) => {
      if (!roomIdRef.current || !socketRef.current?.connected) return;
      socketRef.current.emit('room:chat', { text, senderName: displayName });
    },
    [displayName]
  );

  // Listen for automatic updates from the bundled Aura Music Bridge Chrome/Edge extension
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.source !== 'aura-extension') return;
      if (data.type === 'READY') {
        setExtensionConnected(true);
        return;
      }
      if (data.type === 'NOW_PLAYING' && data.payload?.title) {
        setExtensionConnected(true);
        // Prefer Spotify OAuth API when explicitly connected for Spotify
        if (spotifyTokens && data.payload.source === 'spotify') return;
        const p = data.payload as {
          source: 'spotify' | 'ytmusic';
          title: string;
          artist: string;
          album?: string;
          albumArtUrl?: string;
          progressMs?: number;
          durationMs?: number;
          isPlaying?: boolean;
          url?: string;
          updatedAt?: number;
        };
        const extId = `ext:${p.source}:${p.title.toLowerCase()}::${p.artist.toLowerCase()}`;
        const prev = trackRef.current;
        const latency = p.isPlaying && p.updatedAt ? Math.max(0, Date.now() - p.updatedAt) : 0;
        const nextPos = (p.progressMs ?? 0) + latency;
        const trackChanged = !prev || prev.id !== extId;
        const drifted = Math.abs(progressRef.current - nextPos) > 2500;
        const stateChanged = isPlayingRef.current !== Boolean(p.isPlaying);

        const nextTrack: TrackInfo = {
          id: extId,
          title: p.title,
          artist: p.artist,
          album: p.album,
          durationMs: p.durationMs ?? 0,
          albumArtUrl: p.albumArtUrl || (prev && prev.id === extId ? prev.albumArtUrl : undefined),
          source: p.source,
          externalUrl: p.url || (prev && prev.id === extId ? prev.externalUrl : undefined),
        };

        if (trackChanged || drifted || stateChanged) {
          setTrack(nextTrack);
          setProgressMs(nextPos);
          setIsPlaying(Boolean(p.isPlaying));
          lastTickRef.current = Date.now();
          broadcastPlayback(nextTrack, nextPos, Boolean(p.isPlaying), lyricOffsetRef.current);
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [spotifyTokens, broadcastPlayback]);

  // Free album art fallback (iTunes Search API) so YT Music & extension tracks match scene colors
  useEffect(() => {
    if (!track || track.albumArtUrl) return;
    let cancelled = false;
    const currentId = track.id;
    lookupCoverArt(track.title, track.artist).then((url) => {
      if (cancelled || !url) return;
      setTrack((prev) => (prev && prev.id === currentId && !prev.albumArtUrl ? { ...prev, albumArtUrl: url } : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.title, track?.artist, track?.albumArtUrl]);

  // Handle Spotify PKCE OAuth redirect callback once on mount
  useEffect(() => {
    let active = true;
    handleSpotifyCallback().then((res) => {
      if (!active || !res.handled) return;
      if (res.tokens) {
        setSpotifyTokens(res.tokens);
        setSpotifyError(null);
        showToast('Spotify connected');
      } else if (res.error) {
        setSpotifyError(res.error);
        setMusicOpen(true);
        setMusicInitialTab('spotify');
        showToast(res.error);
      }
    });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Poll Spotify currently playing every 3 seconds when connected
  useEffect(() => {
    if (!spotifyTokens) return;
    let cancelled = false;
    let timerId = 0;

    const poll = async () => {
      const snap = await fetchSpotifyCurrentlyPlaying(spotifyTokens, (next) => {
        if (!cancelled) setSpotifyTokens(next);
      });
      if (cancelled) return;

      if (snap.error) setSpotifyError(snap.error);
      else setSpotifyError(null);

      if (snap.track) {
        const prev = trackRef.current;
        const trackChanged = !prev || prev.id !== snap.track.id;
        const stateChanged = isPlayingRef.current !== snap.isPlaying;
        const drifted = Math.abs(progressRef.current - snap.progressMs) > 2500;

        setTrack(snap.track);
        setProgressMs(snap.progressMs);
        setIsPlaying(snap.isPlaying);
        lastTickRef.current = Date.now();

        if (trackChanged || stateChanged || drifted) {
          broadcastPlayback(snap.track, snap.progressMs, snap.isPlaying, lyricOffsetRef.current);
        }
      } else if (trackRef.current?.source === 'spotify' && !snap.error) {
        if (isPlayingRef.current) {
          setIsPlaying(false);
          broadcastPlayback(trackRef.current, progressRef.current, false, lyricOffsetRef.current);
        }
      }

      const delay = snap.retryAfterMs ?? 3000;
      timerId = window.setTimeout(poll, delay);
    };

    poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spotifyTokens?.accessToken, broadcastPlayback]);

  // Smooth playback position interpolation
  useEffect(() => {
    if (!isPlaying || !track) return;
    lastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      setProgressMs((prev) => {
        const next = prev + delta;
        if (track.durationMs > 0 && next >= track.durationMs) {
          if (track.source === 'ytmusic' || track.source === 'room') setIsPlaying(false);
          return track.durationMs;
        }
        return next;
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [isPlaying, track?.id, track?.durationMs, track?.source]);

  // Extract night-friendly color palette from album art
  useEffect(() => {
    if (!albumArtUrl) {
      setAlbumPalette(null);
      return;
    }
    let cancelled = false;
    extractPaletteFromImage(albumArtUrl).then((pal) => {
      if (!cancelled) setAlbumPalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [albumArtUrl]);

  // Fetch LRCLIB lyrics whenever track changes
  useEffect(() => {
    if (!track) {
      setLyrics({ status: 'idle', lines: [] });
      setLyricOffsetMs(0);
      return;
    }
    if (!applyingRemoteRef.current) {
      setLyricOffsetMs(loadTrackOffset(track.id));
    }
    if (skipNextAutoFetchRef.current) {
      skipNextAutoFetchRef.current = false;
      return;
    }
    const controller = new AbortController();
    setLyrics({ status: 'loading', lines: [] });
    fetchLyricsForTrack(track, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setLyrics(res);
      })
      .catch(() => {
        // Ignore abort errors
      });
    return () => controller.abort();
  }, [track?.id, track?.title, track?.artist]);

  const handleShiftOffset = useCallback(
    (deltaMs: number) => {
      setLyricOffsetMs((prev) => {
        const next = Math.round((prev + deltaMs) / 100) * 100;
        if (trackRef.current) saveTrackOffset(trackRef.current.id, next);
        broadcastPlayback(trackRef.current, progressRef.current, isPlayingRef.current, next);
        return next;
      });
    },
    [broadcastPlayback]
  );

  const handleResetOffset = useCallback(() => {
    setLyricOffsetMs(0);
    if (trackRef.current) saveTrackOffset(trackRef.current.id, 0);
    broadcastPlayback(trackRef.current, progressRef.current, isPlayingRef.current, 0);
  }, [broadcastPlayback]);

  const handleSpotifyLogin = useCallback(
    async (clientId: string) => {
      const res = await beginSpotifyLogin(clientId);
      if (res.error) {
        setSpotifyError(res.error);
        showToast(res.error);
      }
    },
    [showToast]
  );

  const handleSpotifyLogout = useCallback(() => {
    clearSpotifySession();
    setSpotifyTokens(null);
    setSpotifyError(null);
    if (track?.source === 'spotify') {
      setTrack(null);
      setIsPlaying(false);
      setProgressMs(0);
    }
    showToast('Spotify disconnected');
  }, [track?.source, showToast]);

  const handleExtensionCommand = useCallback(
    (command: 'PREV' | 'PLAY_PAUSE' | 'NEXT') => {
      window.postMessage({ source: 'aura-app', type: 'COMMAND', command }, '*');
    },
    []
  );

  const handleSelectManualRecord = useCallback(
    async (record: LrcLibRecord) => {
      const nextTrack: TrackInfo = {
        id: `lrc:${record.id}`,
        title: record.trackName,
        artist: record.artistName,
        album: record.albumName,
        durationMs: Math.round((record.duration || 0) * 1000),
        source: 'ytmusic',
      };
      const savedOffset = loadTrackOffset(nextTrack.id);
      skipNextAutoFetchRef.current = true;
      setTrack(nextTrack);
      setProgressMs(0);
      setIsPlaying(true);
      setLyricOffsetMs(savedOffset);
      const nextLyrics = await getLyricsByRecord(record);
      setLyrics(nextLyrics);
      broadcastPlayback(nextTrack, 0, true, savedOffset);
      showToast(`Loaded “${record.trackName}”`);
    },
    [broadcastPlayback, showToast]
  );

  const activePalette = useMemo(() => {
    if (useAlbumPalette && albumPalette) return albumPalette;
    return SCENE_PALETTES[scene];
  }, [useAlbumPalette, albumPalette, scene]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', hexCss(activePalette.glow));
  }, [activePalette]);

  useEffect(() => {
    const capture = audioCaptureRef.current;
    return () => {
      capture.stop();
      ambientAudio.dispose();
    };
  }, []);

  const toggleAudioCapture = useCallback(async () => {
    const capture = audioCaptureRef.current;
    if (capture.isActive) {
      capture.stop();
      setAudioActive(false);
      showToast('Tab audio capture stopped');
      return;
    }
    const res = await capture.start(() => {
      setAudioActive(false);
      showToast('Tab audio sharing ended');
    });
    if (res.ok) {
      setAudioActive(true);
      setDemoPulse(false);
      showToast('Live beat & bass visualizer active');
    } else if (res.error) {
      showToast(res.error);
    }
  }, [showToast]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Fullscreen is unavailable in this browser');
    }
  }, [showToast]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const wake = () => {
      setIsIdle(false);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      if (!anyPanelOpen) {
        idleTimerRef.current = window.setTimeout(() => {
          setIsIdle(true);
        }, IDLE_TIMEOUT_MS);
      }
    };

    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [anyPanelOpen]);

  const toggleZen = useCallback(() => {
    setZenMode((prev) => {
      const next = !prev;
      if (next) {
        setMusicOpen(false);
        setTodoOpen(false);
        setAmbientOpen(false);
        setRoomOpen(false);
        setFxOpen(false);
        showToast('Clean screen — press H, Esc, or click Show UI to exit');
      }
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      if (e.key === 'h' || e.key === 'H') toggleZen();
      if (e.key === 'Escape') {
        if (zenMode) {
          setZenMode(false);
        } else {
          setMusicOpen(false);
          setTodoOpen(false);
          setAmbientOpen(false);
          setRoomOpen(false);
          setFxOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen, toggleZen, zenMode]);

  return (
    <>
      <VisualizerCanvas
        scene={scene}
        targetPalette={activePalette}
        audioCapture={audioCaptureRef.current}
        isPlaying={isPlaying || audioActive}
        visualizerSettings={fxSettings}
        demoPulse={demoPulse && !audioActive}
      />
      <div className="aura-vignette" aria-hidden="true" />

      {toast && (
        <div className="aura-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {zenMode ? (
        <div
          className={`zen-layer ${isIdle ? 'is-idle' : ''}`}
          onDoubleClick={() => setZenMode(false)}
        >
          <button
            type="button"
            className="zen-exit-pill fade-ui fade-bottom"
            onClick={() => setZenMode(false)}
            title="Show UI & lyrics (H / Esc)"
          >
            <Eye size={14} />
            <span>Show UI</span>
          </button>
        </div>
      ) : (
        <div className={`aura-shell ${isIdle && !anyPanelOpen ? 'is-idle' : ''}`}>
        <header className="aura-topbar">
          <div className="aura-topbar-left fade-ui fade-top">
            <div className="aura-brand">
              <span className="aura-brand-dot" aria-hidden="true" />
              <span className="aura-brand-name">Aura</span>
              <span className="aura-brand-sub">Night Companion</span>
            </div>

            {track && (
              <button
                type="button"
                className="now-playing-pill"
                onClick={() => {
                  setMusicInitialTab(track.source === 'ytmusic' ? 'search' : 'spotify');
                  setMusicOpen(true);
                }}
                title="Open music controls"
              >
                {track.albumArtUrl ? (
                  <img src={track.albumArtUrl} alt="" className="np-art" />
                ) : (
                  <span className="np-art-fallback" aria-hidden="true">
                    <Music2 size={14} />
                  </span>
                )}
                <div className="np-text">
                  <div className="np-title">{track.title}</div>
                  <div className="np-artist">
                    {track.artist}
                    {track.source === 'room' ? ' · Synced room' : ''}
                  </div>
                </div>
              </button>
            )}
          </div>

          {track && (
            <div className="aura-topbar-clock">
              <ClockAndTimer compact onNotify={showToast} />
            </div>
          )}
        </header>

        <main className="aura-stage">
          {!track && <ClockAndTimer onNotify={showToast} />}
          <LyricsOverlay
            track={track}
            lyrics={lyrics}
            progressMs={progressMs}
            offsetMs={lyricOffsetMs}
            onShiftOffset={handleShiftOffset}
            onResetOffset={handleResetOffset}
            onOpenSearch={() => {
              setMusicInitialTab('search');
              setMusicOpen(true);
            }}
          />
        </main>

        <footer className="aura-bottom fade-ui fade-bottom">
          <ControlDock
            scene={scene}
            onSelectScene={handleSelectScene}
            audioSupported={audioSupported}
            audioActive={audioActive}
            onToggleAudio={toggleAudioCapture}
            hasAlbumArt={Boolean(albumArtUrl)}
            useAlbumPalette={useAlbumPalette}
            onToggleAlbumPalette={handleToggleAlbumPalette}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onEnterZen={toggleZen}
            extraButtons={
              <>
                <button
                  type="button"
                  className={`dock-btn ${fxOpen ? 'is-active' : ''} ${demoPulse && !audioActive ? 'is-live' : ''}`}
                  onClick={() => {
                    setFxOpen((v) => {
                      const next = !v;
                      if (next) setRoomOpen(false);
                      return next;
                    });
                  }}
                  title="Beat & visualizer FX (halo, bars, wave, ripples)"
                >
                  <Radio size={15} />
                  <span className="dock-btn-label">FX</span>
                </button>
                <button
                  type="button"
                  className={`dock-btn ${musicOpen ? 'is-active' : ''}`}
                  onClick={() => setMusicOpen((v) => !v)}
                  title="Music (Spotify & Lyrics Search)"
                >
                  <Disc3 size={15} />
                  <span className="dock-btn-label">Music</span>
                </button>
                <button
                  type="button"
                  className={`dock-btn ${ambientOpen ? 'is-active' : ''}`}
                  onClick={() => setAmbientOpen((v) => !v)}
                  title="Ambient sounds (rain & cafe)"
                >
                  <CloudRain size={15} />
                  <span className="dock-btn-label">Sounds</span>
                </button>
                <button
                  type="button"
                  className={`dock-btn ${todoOpen ? 'is-active' : ''}`}
                  onClick={() => setTodoOpen((v) => !v)}
                  title="To-do list"
                >
                  <CheckSquare size={15} />
                  <span className="dock-btn-label">Tasks</span>
                </button>
                {SHOW_ROOMS && (
                  <button
                    type="button"
                    className={`dock-btn dock-btn-room ${roomOpen ? 'is-active' : ''} ${roomId ? 'is-live' : ''}`}
                    onClick={() => {
                      setRoomOpen((v) => {
                        const next = !v;
                        if (next) {
                          setAmbientOpen(false);
                          setTodoOpen(false);
                        }
                        return next;
                      });
                    }}
                    title="Listen Together rooms"
                  >
                    <Users size={15} />
                    <span className="dock-btn-label">{roomId ? roomId : 'Room'}</span>
                    {hasUnreadChat && <span className="unread-dot" aria-label="Unread messages" />}
                  </button>
                )}
              </>
            }
          />
        </footer>
        </div>
      )}

      {(ambientOpen || todoOpen || fxOpen) && !roomOpen && (
        <div className="tool-stack">
          {fxOpen && (
            <VisualizerPanel
              settings={fxSettings}
              onChange={setFxSettings}
              audioEnhance={audioEnhance}
              onChangeAudioEnhance={setAudioEnhance}
              audioSupported={audioSupported}
              audioActive={audioActive}
              onToggleAudio={toggleAudioCapture}
              demoPulse={demoPulse && !audioActive}
              onToggleDemoPulse={() => setDemoPulse((v) => !v)}
              audioCapture={audioCaptureRef.current}
              onClose={() => setFxOpen(false)}
            />
          )}
          {ambientOpen && <AmbientMixer onClose={() => setAmbientOpen(false)} />}
          {todoOpen && <TodoList onClose={() => setTodoOpen(false)} />}
        </div>
      )}

      {musicOpen && (
        <MusicPanel
          track={track}
          progressMs={progressMs}
          isPlaying={isPlaying}
          spotifyConnected={Boolean(spotifyTokens)}
          spotifyError={spotifyError}
          extensionConnected={extensionConnected}
          onExtensionCommand={handleExtensionCommand}
          onSpotifyLogin={handleSpotifyLogin}
          onSpotifyLogout={handleSpotifyLogout}
          onSelectManualRecord={handleSelectManualRecord}
          onToggleManualPlay={() => {
            setIsPlaying((v) => {
              const next = !v;
              broadcastPlayback(trackRef.current, progressRef.current, next, lyricOffsetRef.current);
              return next;
            });
          }}
          onSeekManual={(ms) => {
            setProgressMs(ms);
            lastTickRef.current = Date.now();
            broadcastPlayback(trackRef.current, ms, isPlayingRef.current, lyricOffsetRef.current);
          }}
          onClose={() => setMusicOpen(false)}
          initialTab={musicInitialTab}
        />
      )}

      {SHOW_ROOMS && roomOpen && (
        <RoomPanel
          connected={socketConnected}
          roomId={roomId}
          members={roomMembers}
          messages={roomMessages}
          displayName={displayName}
          onChangeDisplayName={setDisplayName}
          initialJoinCode={urlRoomCode}
          roomError={roomError}
          busy={roomBusy}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onSendChat={handleSendChat}
          onClose={() => setRoomOpen(false)}
        />
      )}
    </>
  );
}
