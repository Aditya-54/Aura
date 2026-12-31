import { io, type Socket } from 'socket.io-client';
import type { ChatMessage, RoomMember, RoomSyncState, SceneId, TrackInfo } from '../types/aura';

export interface RoomAckSuccess {
  ok: true;
  state: RoomSyncState;
  members: RoomMember[];
  messages: ChatMessage[];
}

export interface RoomAckError {
  ok: false;
  error: string;
}

export type RoomAck = RoomAckSuccess | RoomAckError;

export function createRoomSocket(): Socket {
  const customUrl = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  return io(customUrl || undefined, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnectionAttempts: 8,
  });
}

export function buildInviteLink(roomId: string): string {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.search = `?room=${encodeURIComponent(roomId)}`;
  url.hash = '';
  return url.toString();
}

export function getRoomCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room')?.trim().toUpperCase();
    return code && code.length >= 3 ? code : null;
  } catch {
    return null;
  }
}

export interface RoomPlaybackPayload {
  track: TrackInfo | null;
  progressMs: number;
  isPlaying: boolean;
  lyricOffsetMs: number;
  updatedAt?: number;
}

export interface RoomScenePayload {
  scene: SceneId;
  useAlbumPalette: boolean;
}
