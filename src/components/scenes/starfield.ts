import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface WarpStar {
  x: number; // -1..1
  y: number; // -1..1
  z: number; // 0.05..1
  tone: 'glow' | 'primary' | 'secondary' | 'accent';
}

const stars: WarpStar[] = Array.from({ length: 180 }, (_, i) => ({
  x: (Math.random() - 0.5) * 2,
  y: (Math.random() - 0.5) * 2,
  z: 0.05 + Math.random() * 0.95,
  tone: i % 6 === 0 ? 'accent' : i % 3 === 0 ? 'secondary' : i % 2 === 0 ? 'primary' : 'glow',
}));

export function drawStarfield(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  const cx = w * 0.5 + Math.sin(t * 0.18) * w * 0.025;
  const cy = h * 0.48 + Math.cos(t * 0.15) * h * 0.02;

  // Deep calm space backdrop with faint trailing glow on heavy beats
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.78);
  bg.addColorStop(0, rgb(palette.bgMid, 1));
  bg.addColorStop(0.65, rgb(palette.bgDeep, 1));
  bg.addColorStop(1, 'rgba(2, 3, 9, 1)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft center portal glow reacting to kick drum
  const coreR = Math.min(w, h) * (0.28 + audio.bass * 0.12 + audio.beat * 0.1);
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
  core.addColorStop(0, rgb(palette.primary, 0.12 + audio.beat * 0.12));
  core.addColorStop(0.5, rgb(palette.secondary, 0.06 + audio.mid * 0.05));
  core.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();

  const speed = 0.09 + audio.bass * 0.38 + audio.beat * 0.45;
  const spread = Math.max(w, h) * 0.52;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';

  for (const s of stars) {
    const prevZ = s.z;
    s.z -= dt * speed;
    if (s.z <= 0.04) {
      s.x = (Math.random() - 0.5) * 2;
      s.y = (Math.random() - 0.5) * 2;
      s.z = 1;
      continue;
    }

    const px = cx + (s.x / prevZ) * spread;
    const py = cy + (s.y / prevZ) * spread;
    const x = cx + (s.x / s.z) * spread;
    const y = cy + (s.y / s.z) * spread;

    if (x < -80 || x > w + 80 || y < -80 || y > h + 80) {
      s.z = 1;
      continue;
    }

    const depth = 1 - s.z;
    const alpha = Math.min(0.95, depth * (0.65 + audio.treble * 0.45 + audio.beat * 0.25));
    const width = 0.7 + depth * (1.8 + audio.bass * 1.4);

    if (audio.bass > 0.25 || audio.beat > 0.2) {
      // Streak slightly longer when bass hits
      const tailStretch = 1 + audio.bass * 1.8 + audio.beat * 1.6;
      const tx = x - (x - px) * tailStretch;
      const ty = y - (y - py) * tailStretch;
      ctx.strokeStyle = rgb(palette[s.tone], alpha);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.fillStyle = rgb(palette[s.tone], alpha);
      ctx.beginPath();
      ctx.arc(x, y, width * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
