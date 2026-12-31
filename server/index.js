import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';
const ALLOWED_SCENES = new Set([
  'aurora',
  'rainy-window',
  'galaxy',
  'fireflies',
  'ocean-waves',
  'neon-pulse',
  'starfield',
  'sakura-night',
  'twilight-meteor',
  'anime-run',
  'night-train',
]);
const MAX_MESSAGES = 80;

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

// Optional LRCLIB proxy with required User-Agent header
app.get('/api/lrclib/*', async (req, res) => {
  const subpath = req.params[0] || '';
  const queryIndex = req.originalUrl.indexOf('?');
  const qs = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
  const target = `https://lrclib.net/api/${subpath}${qs}`;
  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent': 'Aura Night Companion v1.0 (https://127.0.0.1:5173)',
      },
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err) {
    res.status(502).json({ error: 'Upstream LRCLIB request failed' });
  }
});

// Serve built frontend in production if dist/ exists
const distPath = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
  },
});

/** @type {Map<string, {
 *   id: string;
 *   scene: string;
 *   useAlbumPalette: boolean;
 *   track: any | null;
 *   progressMs: number;
 *   isPlaying: boolean;
 *   lyricOffsetMs: number;
 *   updatedAt: number;
 *   members: Map<string, { id: string; name: string }>;
 *   messages: Array<{ id: string; senderName: string; text: string; timestamp: number; system?: boolean }>;
 * }>} */
const rooms = new Map();

function generateRoomId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sanitizeName(raw) {
  const clean = String(raw || '').trim().slice(0, 24);
  return clean || 'Night Owl';
}

function sanitizeRoomId(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function createRoomRecord(roomId) {
  return {
    id: roomId,
    scene: 'aurora',
    useAlbumPalette: true,
    track: null,
    progressMs: 0,
    isPlaying: false,
    lyricOffsetMs: 0,
    updatedAt: Date.now(),
    members: new Map(),
    messages: [],
  };
}

function serializeRoom(room) {
  return {
    state: {
      roomId: room.id,
      scene: room.scene,
      useAlbumPalette: room.useAlbumPalette,
      track: room.track,
      progressMs: room.progressMs,
      isPlaying: room.isPlaying,
      lyricOffsetMs: room.lyricOffsetMs,
      updatedAt: room.updatedAt,
    },
    members: Array.from(room.members.values()),
    messages: room.messages,
  };
}

function pushMessage(room, msg) {
  room.messages.push(msg);
  if (room.messages.length > MAX_MESSAGES) {
    room.messages.splice(0, room.messages.length - MAX_MESSAGES);
  }
  io.to(room.id).emit('room:message', msg);
}

function leaveCurrentRoom(socket) {
  const roomId = socket.data.roomId;
  if (!roomId) return;
  socket.leave(roomId);
  socket.data.roomId = null;

  const room = rooms.get(roomId);
  if (!room) return;
  const member = room.members.get(socket.id);
  room.members.delete(socket.id);

  if (member) {
    pushMessage(room, {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: 'Aura',
      text: `${member.name} left the room`,
      timestamp: Date.now(),
      system: true,
    });
  }

  io.to(roomId).emit('room:members', Array.from(room.members.values()));
  if (room.members.size === 0) {
    rooms.delete(roomId);
  }
}

io.on('connection', (socket) => {
  socket.data.roomId = null;

  socket.on('room:create', (payload, ack) => {
    leaveCurrentRoom(socket);
    const roomId = generateRoomId();
    const room = createRoomRecord(roomId);
    const name = sanitizeName(payload?.name);

    if (ALLOWED_SCENES.has(payload?.initialScene)) {
      room.scene = payload.initialScene;
    }
    if (typeof payload?.useAlbumPalette === 'boolean') {
      room.useAlbumPalette = payload.useAlbumPalette;
    }
    if (payload?.track) {
      room.track = payload.track;
      room.progressMs = Number(payload.progressMs) || 0;
      room.isPlaying = Boolean(payload.isPlaying);
      room.lyricOffsetMs = Number(payload.lyricOffsetMs) || 0;
      room.updatedAt = Date.now();
    }

    room.members.set(socket.id, { id: socket.id, name });
    rooms.set(roomId, room);
    socket.join(roomId);
    socket.data.roomId = roomId;

    pushMessage(room, {
      id: `sys-${Date.now()}-open`,
      senderName: 'Aura',
      text: `${name} opened room ${roomId}`,
      timestamp: Date.now(),
      system: true,
    });

    const snapshot = serializeRoom(room);
    if (typeof ack === 'function') ack({ ok: true, ...snapshot });
  });

  socket.on('room:join', (payload, ack) => {
    const roomId = sanitizeRoomId(payload?.roomId);
    if (!roomId || roomId.length < 3) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Enter a valid room code.' });
      return;
    }

    leaveCurrentRoom(socket);
    let room = rooms.get(roomId);
    if (!room) {
      room = createRoomRecord(roomId);
      rooms.set(roomId, room);
    }

    const name = sanitizeName(payload?.name);
    room.members.set(socket.id, { id: socket.id, name });
    socket.join(roomId);
    socket.data.roomId = roomId;

    pushMessage(room, {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: 'Aura',
      text: `${name} joined the room`,
      timestamp: Date.now(),
      system: true,
    });

    io.to(roomId).emit('room:members', Array.from(room.members.values()));
    const snapshot = serializeRoom(room);
    if (typeof ack === 'function') ack({ ok: true, ...snapshot });
  });

  socket.on('room:leave', (ack) => {
    leaveCurrentRoom(socket);
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('room:scene', (payload) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    if (ALLOWED_SCENES.has(payload?.scene)) {
      room.scene = payload.scene;
    }
    if (typeof payload?.useAlbumPalette === 'boolean') {
      room.useAlbumPalette = payload.useAlbumPalette;
    }
    room.updatedAt = Date.now();
    socket.to(room.id).emit('room:scene', {
      scene: room.scene,
      useAlbumPalette: room.useAlbumPalette,
    });
  });

  socket.on('room:playback', (payload) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    if (payload && 'track' in payload) {
      room.track = payload.track ?? null;
    }
    if (typeof payload?.progressMs === 'number' && Number.isFinite(payload.progressMs)) {
      room.progressMs = Math.max(0, payload.progressMs);
    }
    if (typeof payload?.isPlaying === 'boolean') {
      room.isPlaying = payload.isPlaying;
    }
    if (typeof payload?.lyricOffsetMs === 'number' && Number.isFinite(payload.lyricOffsetMs)) {
      room.lyricOffsetMs = payload.lyricOffsetMs;
    }
    room.updatedAt = Date.now();
    socket.to(room.id).emit('room:playback', {
      track: room.track,
      progressMs: room.progressMs,
      isPlaying: room.isPlaying,
      lyricOffsetMs: room.lyricOffsetMs,
      updatedAt: room.updatedAt,
    });
  });

  socket.on('room:chat', (payload) => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    const text = String(payload?.text || '').trim().slice(0, 400);
    if (!text) return;
    const member = room.members.get(socket.id);
    pushMessage(room, {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderName: member?.name || sanitizeName(payload?.senderName),
      text,
      timestamp: Date.now(),
    });
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Aura room server listening on http://${HOST}:${PORT}`);
});
