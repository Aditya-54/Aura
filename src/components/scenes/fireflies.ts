import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  pulseSpeed: number;
  phase: number;
  tone: 'primary' | 'glow' | 'accent';
}

interface HazeOrb {
  x: number;
  y: number;
  r: number;
  phase: number;
}

const fireflies: Firefly[] = Array.from({ length: 68 }, (_, i) => ({
  x: Math.random(),
  y: 0.14 + Math.random() * 0.78,
  vx: (Math.random() - 0.5) * 0.014,
  vy: (Math.random() - 0.5) * 0.01,
  size: 1.6 + Math.random() * 3.1,
  pulseSpeed: 0.55 + Math.random() * 1.1,
  phase: Math.random() * Math.PI * 2,
  tone: i % 5 === 0 ? 'accent' : i % 2 === 0 ? 'glow' : 'primary',
}));

const hazeOrbs: HazeOrb[] = Array.from({ length: 7 }, () => ({
  x: Math.random(),
  y: 0.3 + Math.random() * 0.52,
  r: 120 + Math.random() * 180,
  phase: Math.random() * Math.PI * 2,
}));

export function drawFireflies(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  // Warm twilight forest sky
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, rgb(palette.bgDeep, 1));
  bg.addColorStop(0.56, rgb(palette.bgMid, 1));
  bg.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft meadow atmospheric haze orbs
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const orb of hazeOrbs) {
    const ox = orb.x * w + Math.sin(t * 0.12 + orb.phase) * 32;
    const oy = orb.y * h + Math.cos(t * 0.1 + orb.phase) * 18;
    const r = orb.r * (1 + audio.bass * 0.15);
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
    g.addColorStop(0, rgb(palette.secondary, 0.08 + audio.mid * 0.04));
    g.addColorStop(1, rgb(palette.secondary, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting glowing fireflies
  for (const f of fireflies) {
    f.x += (f.vx + Math.sin(t * 0.35 + f.phase) * 0.008) * dt;
    f.y += (f.vy + Math.cos(t * 0.28 + f.phase) * 0.006) * dt;

    if (f.x < -0.04) f.x = 1.04;
    if (f.x > 1.04) f.x = -0.04;
    if (f.y < 0.08) f.y = 0.9;
    if (f.y > 0.94) f.y = 0.12;

    const pulse = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(t * f.pulseSpeed + f.phase), 1.8);
    const boost = 1 + audio.energy * 0.55;
    const x = f.x * w;
    const y = f.y * h;
    const haloR = f.size * (6.2 + audio.bass * 3.8);

    const halo = ctx.createRadialGradient(x, y, 0, x, y, haloR);
    halo.addColorStop(0, rgb(palette[f.tone], Math.min(0.85, 0.58 * pulse * boost)));
    halo.addColorStop(0.28, rgb(palette.primary, Math.min(0.45, 0.22 * pulse * boost)));
    halo.addColorStop(1, rgb(palette.primary, 0));

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous core
    ctx.fillStyle = rgb(palette.glow, Math.min(1, 0.9 * pulse));
    ctx.beginPath();
    ctx.arc(x, y, f.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Gentle rolling meadow silhouette along the bottom
  const drawHill = (baseY: number, amp: number, freq: number, shift: number, alpha: number) => {
    ctx.fillStyle = rgb(palette.bgDeep, alpha);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      const nx = x / w;
      const y = h * baseY + Math.sin(nx * Math.PI * freq + shift) * h * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  };

  drawHill(0.84, 0.032, 1.8, 0.4, 0.58);
  drawHill(0.89, 0.025, 2.5, 2.1, 0.85);
}
