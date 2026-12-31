export type SceneId =
  | 'aurora'
  | 'rainy-window'
  | 'galaxy'
  | 'fireflies'
  | 'ocean-waves'
  | 'neon-pulse'
  | 'starfield'
  | 'sakura-night'
  | 'twilight-meteor'
  | 'anime-run'
  | 'night-train';

export type VisualizerOverlayMode = 'off' | 'halo' | 'bars' | 'wave';

export type AudioPresetId = 'flat' | 'deep-bass' | 'hd-clarity' | 'goosebumps' | 'concert-hall';

export interface AudioEnhanceSettings {
  outputEnabled: boolean; // Route processed audio to earphones/speakers
  preset: AudioPresetId;
  bassBoost: number;      // 0..14 dB sub-bass shelf
  clarity: number;        // 0..10 dB HD air / treble sparkle
  space3D: number;        // 0..1 stereo concert hall reverb wet mix
  orbit8D: boolean;       // Smooth left-right 8D auto-pan around earphones
  orbitSpeed: number;     // 0.05..0.35 Hz
  masterVolume: number;   // 0..1 safe output volume
}

export interface VisualizerSettings {
  overlay: VisualizerOverlayMode;
  intensity: number;      // 0.3 .. 1.8
  beatRipples: boolean;
  bassBloom: boolean;
  goosebumpMode: boolean; // Cinematic anamorphic kick flare + micro-shake
}

export interface SceneMeta {
  id: SceneId;
  label: string;
  subtitle: string;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface ColorPalette {
  bgDeep: RGB;
  bgMid: RGB;
  primary: RGB;
  secondary: RGB;
  accent: RGB;
  glow: RGB;
}

export interface AudioMetrics {
  subBass: number;    // 0..1 punchy kick region
  bass: number;       // 0..1 smoothed
  mid: number;        // 0..1 smoothed
  treble: number;     // 0..1 smoothed
  energy: number;     // 0..1 smoothed
  beat: number;       // 0..1 sharp transient decaying smoothly after beat hit
  isBeatFrame: boolean;
  bpm: number;        // estimated BPM (0 if unknown)
  spectrum: number[]; // 48 normalized smoothed bars (0..1)
  waveform: number[]; // 64 normalized time-domain samples (-1..1)
  active: boolean;
}

export interface TrackInfo {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  albumArtUrl?: string;
  source: 'spotify' | 'ytmusic' | 'room';
  externalUrl?: string;
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export type LyricsStatus = 'idle' | 'loading' | 'synced' | 'plain' | 'instrumental' | 'not-found' | 'error';

export interface LyricsState {
  status: LyricsStatus;
  lines: LyricLine[];
  plainLyrics?: string;
  trackName?: string;
  artistName?: string;
  lrclibId?: number;
  errorMessage?: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoomMember {
  id: string;
  name: string;
}

export interface RoomSyncState {
  roomId: string;
  scene: SceneId;
  useAlbumPalette: boolean;
  track: TrackInfo | null;
  progressMs: number;
  isPlaying: boolean;
  lyricOffsetMs: number;
  updatedAt: number;
}
