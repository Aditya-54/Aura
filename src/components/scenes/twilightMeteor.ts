import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
  width: number;
  split: boolean;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

const stars = Array.from({ length: 165 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.74,
  r: 0.45 + Math.random() * 1.4,
  phase: Math.random() * Math.PI * 2,
  speed: 0.5 + Math.random() * 1.2,
}));

const clouds: Cloud[] = Array.from({ length: 11 }, (_, i) => ({
  x: Math.random(),
  y: 0.5 + (i % 4) * 0.08 + Math.random() * 0.05,
  w: 0.26 + Math.random() * 0.24,
  h: 0.06 + Math.random() * 0.06,
  speed: 0.004 + Math.random() * 0.008,
  alpha: 0.14 + Math.random() * 0.12,
}));

const meteors: Meteor[] = [];
let spawnCooldown = 0.8;

function spawnMeteor(w: number, h: number, main = false): void {
  const fromLeft = Math.random() > 0.2;
  const startX = fromLeft ? w * (0.05 + Math.random() * 0.55) : w * (0.4 + Math.random() * 0.5);
  const startY = h * (0.02 + Math.random() * 0.22);
  const speed = main ? 430 : 280 + Math.random() * 180;
  meteors.push({
    x: startX,
    y: startY,
    vx: speed * 0.92,
    vy: speed * 0.42,
    len: main ? 240 : 120 + Math.random() * 90,
    life: 0,
    maxLife: main ? 2.1 : 1.1 + Math.random() * 0.7,
    width: main ? 3.2 : 1.5 + Math.random() * 1.0,
    split: main,
  });
}

export function drawTwilightMeteor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  // Dramatic cobalt → violet → glowing twilight amber-rose gradient
  const sky = ctx.createLinearGradient(0, 0, w * 0.2, h);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.42, rgb(palette.bgMid, 1));
  sky.addColorStop(0.76, rgb(palette.secondary, 0.38 + audio.mid * 0.12));
  sky.addColorStop(0.92, rgb(palette.accent, 0.28 + audio.bass * 0.14));
  sky.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft Milky Way diagonal haze band
  ctx.save();
  ctx.translate(w * 0.52, h * 0.38);
  ctx.rotate(-0.42);
  const mw = ctx.createLinearGradient(0, -h * 0.24, 0, h * 0.24);
  mw.addColorStop(0, rgb(palette.primary, 0));
  mw.addColorStop(0.5, rgb(palette.primary, 0.1 + audio.energy * 0.08));
  mw.addColorStop(1, rgb(palette.primary, 0));
  ctx.fillStyle = mw;
  ctx.fillRect(-w, -h * 0.24, w * 2, h * 0.48);
  ctx.restore();

  // Twinkling high-altitude stars
  for (const s of stars) {
    const tw = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.fillStyle = rgb(palette.glow, Math.min(0.95, tw * 0.72 * (1 + audio.treble * 0.35)));
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spawn luminous meteors periodically AND on punchy beat drops
  spawnCooldown -= dt;
  if (spawnCooldown <= 0 && meteors.length < 7) {
    spawnMeteor(w, h, meteors.length === 0);
    spawnCooldown = 1.6 + Math.random() * 2.4;
  } else if (audio.isBeatFrame && meteors.length < 5 && Math.random() > 0.35) {
    spawnMeteor(w, h, false);
  }

  // Render prismatic meteor trails
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.life += dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const p = m.life / m.maxLife;
    if (p >= 1) {
      meteors.splice(i, 1);
      continue;
    }
    const fade = Math.sin(p * Math.PI);
    const norm = Math.hypot(m.vx, m.vy) || 1;
    const dx = (m.vx / norm) * m.len;
    const dy = (m.vy / norm) * m.len;

    const grad = ctx.createLinearGradient(m.x - dx, m.y - dy, m.x, m.y);
    grad.addColorStop(0, rgb(palette.secondary, 0));
    grad.addColorStop(0.55, rgb(palette.primary, 0.52 * fade));
    grad.addColorStop(0.88, rgb(palette.accent, 0.72 * fade));
    grad.addColorStop(1, rgb(palette.glow, 0.95 * fade));
    ctx.strokeStyle = grad;
    ctx.lineWidth = m.width * (0.9 + audio.beat * 0.35);
    ctx.beginPath();
    ctx.moveTo(m.x - dx, m.y - dy);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();

    // Glowing comet head
    const head = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.width * 7);
    head.addColorStop(0, rgb(palette.glow, 0.85 * fade));
    head.addColorStop(0.4, rgb(palette.primary, 0.25 * fade));
    head.addColorStop(1, rgb(palette.primary, 0));
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.width * 7, 0, Math.PI * 2);
    ctx.fill();

    // Split second twin trail for signature anime sky moment
    if (m.split) {
      ctx.strokeStyle = rgb(palette.accent, 0.38 * fade);
      ctx.lineWidth = m.width * 0.52;
      ctx.beginPath();
      ctx.moveTo(m.x - dx * 0.75, m.y - dy * 0.75 + 6);
      ctx.lineTo(m.x - 10, m.y + 10);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Soft anime twilight clouds floating along the horizon
  for (const c of clouds) {
    c.x += c.speed * dt;
    if (c.x > 1.35) c.x = -0.35;
    const cx = c.x * w;
    const cy = c.y * h;
    const rx = c.w * w * 0.5;
    const ry = c.h * h;
    const g = ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx);
    g.addColorStop(0, rgb(palette.glow, c.alpha * 0.75));
    g.addColorStop(0.55, rgb(palette.secondary, c.alpha * 0.45));
    g.addColorStop(1, rgb(palette.bgMid, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant silhouette ridge
  ctx.fillStyle = rgb(palette.bgDeep, 0.96);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 28) {
    const nx = x / w;
    const ridge =
      h * 0.88 -
      Math.sin(nx * Math.PI * 1.4 + 0.8) * h * 0.045 -
      Math.cos(nx * Math.PI * 4.2 + 0.3) * h * 0.015;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}
