import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface Petal {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  angle: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  depth: number; // 0.4..1
  alpha: number;
}

interface Lantern {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

const petals: Petal[] = Array.from({ length: 58 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: 5 + Math.random() * 8.5,
  speedX: 0.018 + Math.random() * 0.032,
  speedY: 0.022 + Math.random() * 0.038,
  angle: Math.random() * Math.PI * 2,
  spin: (Math.random() - 0.5) * 1.8,
  flip: Math.random() * Math.PI * 2,
  flipSpeed: 0.9 + Math.random() * 1.8,
  depth: 0.45 + Math.random() * 0.55,
  alpha: 0.42 + Math.random() * 0.46,
}));

const lanterns: Lantern[] = Array.from({ length: 12 }, () => ({
  x: Math.random(),
  y: 0.28 + Math.random() * 0.65,
  r: 4 + Math.random() * 5,
  speed: 0.008 + Math.random() * 0.014,
  phase: Math.random() * Math.PI * 2,
}));

const skyStars = Array.from({ length: 90 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.62,
  r: 0.5 + Math.random() * 1.2,
  phase: Math.random() * Math.PI * 2,
}));

function drawPetalShape(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.6);
  ctx.bezierCurveTo(size * 0.72, -size * 0.45, size * 0.68, size * 0.58, 0, size * 0.78);
  ctx.bezierCurveTo(-size * 0.68, size * 0.58, -size * 0.72, -size * 0.45, 0, -size * 0.6);
  ctx.closePath();
  ctx.fill();
}

export function drawSakuraNight(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  // Makoto Shinkai twilight indigo-to-blossom horizon sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.55, rgb(palette.bgMid, 1));
  sky.addColorStop(0.86, rgb(palette.secondary, 0.28 + audio.bass * 0.08));
  sky.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft twinkling stars
  for (const s of skyStars) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.phase));
    ctx.fillStyle = rgb(palette.glow, tw * 0.58 * (1 + audio.treble * 0.35));
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft crescent moon with warm misty halo
  const moonX = w * 0.76;
  const moonY = h * 0.22;
  const moonR = Math.min(w, h) * 0.056;
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 4.4);
  halo.addColorStop(0, rgb(palette.glow, 0.3 + audio.beat * 0.14));
  halo.addColorStop(0.4, rgb(palette.primary, 0.12));
  halo.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = rgb(palette.glow, 0.9);
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgb(palette.bgDeep, 0.92);
  ctx.beginPath();
  ctx.arc(moonX + moonR * 0.34, moonY - moonR * 0.18, moonR * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floating glowing sky lanterns drifting upward gently
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const l of lanterns) {
    l.y -= l.speed * dt * (1 + audio.bass * 0.55);
    const lx = l.x * w + Math.sin(t * 0.45 + l.phase) * 18;
    const ly = l.y * h;
    if (l.y < -0.06) {
      l.y = 1.06;
      l.x = Math.random();
    }
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, l.r * 5.2);
    g.addColorStop(0, rgb(palette.accent, 0.6 + audio.mid * 0.25));
    g.addColorStop(0.35, rgb(palette.primary, 0.18));
    g.addColorStop(1, rgb(palette.primary, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, l.r * 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgb(palette.glow, 0.85);
    ctx.beginPath();
    ctx.roundRect(lx - l.r * 0.55, ly - l.r * 0.7, l.r * 1.1, l.r * 1.4, l.r * 0.3);
    ctx.fill();
  }
  ctx.restore();

  // Distant Japanese hilltop silhouette with faint shrine torii vibe
  ctx.fillStyle = rgb(palette.bgDeep, 0.92);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 26) {
    const nx = x / w;
    const ridge =
      h * 0.84 -
      Math.sin(nx * Math.PI * 1.2 + 0.3) * h * 0.048 -
      Math.cos(nx * Math.PI * 3.1 + 1.0) * h * 0.018;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Drifting tumbling sakura petals (swirl softly faster on bass drops)
  const windBoost = 1 + audio.bass * 1.1 + audio.beat * 0.85;
  for (const p of petals) {
    p.x += (p.speedX + Math.sin(t * 0.7 + p.flip) * 0.014) * dt * p.depth * windBoost;
    p.y += p.speedY * dt * p.depth * (0.9 + audio.mid * 0.45);
    p.angle += p.spin * dt * windBoost * 0.65;
    p.flip += p.flipSpeed * dt;

    if (p.x > 1.06) p.x = -0.06;
    if (p.y > 1.08) {
      p.y = -0.06;
      p.x = Math.random();
    }

    const px = p.x * w;
    const py = p.y * h;
    const flipScale = 0.38 + 0.62 * Math.abs(Math.cos(p.flip));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.angle);
    ctx.scale(1, flipScale);
    const col = p.depth > 0.75 ? palette.glow : palette.primary;
    ctx.fillStyle = rgb(col, p.alpha * (0.85 + audio.treble * 0.25));
    drawPetalShape(ctx, p.size * p.depth);
    ctx.restore();
  }
}
