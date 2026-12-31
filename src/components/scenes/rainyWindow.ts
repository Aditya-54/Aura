import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  tone: 'primary' | 'secondary' | 'accent' | 'glow';
  drift: number;
  phase: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  w: number;
}

interface GlassBead {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobble: number;
  trail: number;
}

const bokeh: BokehOrb[] = Array.from({ length: 24 }, (_, i) => ({
  x: Math.random(),
  y: 0.16 + Math.random() * 0.72,
  r: 28 + Math.random() * 88,
  tone: i % 4 === 0 ? 'glow' : i % 3 === 0 ? 'secondary' : i % 2 === 0 ? 'primary' : 'accent',
  drift: 0.002 + Math.random() * 0.004,
  phase: Math.random() * Math.PI * 2,
}));

const streaks: RainDrop[] = Array.from({ length: 95 }, () => ({
  x: Math.random(),
  y: Math.random(),
  len: 16 + Math.random() * 44,
  speed: 0.28 + Math.random() * 0.45,
  alpha: 0.07 + Math.random() * 0.16,
  w: 0.7 + Math.random() * 0.9,
}));

const beads: GlassBead[] = Array.from({ length: 34 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 1.8 + Math.random() * 3.4,
  speed: 0.012 + Math.random() * 0.036,
  wobble: Math.random() * Math.PI * 2,
  trail: 28 + Math.random() * 85,
}));

export function drawRainyWindow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  // Deep misty midnight glass backdrop
  const bg = ctx.createLinearGradient(0, 0, w * 0.4, h);
  bg.addColorStop(0, rgb(palette.bgDeep, 1));
  bg.addColorStop(0.55, rgb(palette.bgMid, 1));
  bg.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft out-of-focus city bokeh orbs pulsing gently with audio
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const orb of bokeh) {
    const ox = ((orb.x + Math.sin(t * 0.08 + orb.phase) * orb.drift) % 1) * w;
    const oy = orb.y * h + Math.cos(t * 0.1 + orb.phase) * 8;
    const radius = orb.r * (Math.min(w, h) / 760) * (1 + audio.bass * 0.18 + Math.sin(t * 0.4 + orb.phase) * 0.05);
    const col = palette[orb.tone];
    const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, radius);
    grad.addColorStop(0, rgb(col, 0.22 + audio.mid * 0.1));
    grad.addColorStop(0.55, rgb(col, 0.09 + audio.energy * 0.05));
    grad.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ox, oy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Falling exterior rain streaks (subtle diagonal)
  ctx.strokeStyle = rgb(palette.glow, 0.2);
  const slant = 0.16;
  for (const drop of streaks) {
    drop.y += drop.speed * dt * (1 + audio.energy * 0.25);
    drop.x += drop.speed * dt * slant;
    if (drop.y > 1.1) {
      drop.y = -0.1;
      drop.x = Math.random();
    }
    if (drop.x > 1.05) drop.x -= 1.1;

    const x = drop.x * w;
    const y = drop.y * h;
    ctx.strokeStyle = rgb(palette.glow, drop.alpha * (0.85 + audio.treble * 0.55));
    ctx.lineWidth = drop.w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + drop.len * slant, y + drop.len);
    ctx.stroke();
  }

  // Soft window condensation haze around edges
  const fog = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  fog.addColorStop(0, rgb(palette.bgMid, 0.04));
  fog.addColorStop(1, rgb(palette.bgDeep, 0.48));
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, w, h);

  // Sliding glass droplets with vertical glistening trails
  for (const bead of beads) {
    const step = bead.speed * dt * (0.75 + 0.5 * Math.sin(t * 0.8 + bead.wobble));
    bead.y += step;
    const wobbleX = Math.sin(t * 0.9 + bead.wobble + bead.y * 14) * 1.6;
    if (bead.y > 1.12) {
      bead.y = -0.06;
      bead.x = Math.random();
    }

    const x = bead.x * w + wobbleX;
    const y = bead.y * h;

    // Trail
    const trailGrad = ctx.createLinearGradient(x, y - bead.trail, x, y);
    trailGrad.addColorStop(0, rgb(palette.glow, 0));
    trailGrad.addColorStop(1, rgb(palette.glow, 0.14));
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = bead.r * 0.52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - wobbleX * 0.4, y - bead.trail);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Droplet body
    const dropGrad = ctx.createRadialGradient(x - bead.r * 0.3, y - bead.r * 0.35, 0, x, y, bead.r * 1.1);
    dropGrad.addColorStop(0, rgb(palette.glow, 0.55 + audio.treble * 0.2));
    dropGrad.addColorStop(0.55, rgb(palette.primary, 0.18));
    dropGrad.addColorStop(1, rgb(palette.bgDeep, 0.25));
    ctx.fillStyle = dropGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, bead.r * 0.88, bead.r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vertical window mullion shadow far off-center for cozy framing
  ctx.fillStyle = rgb(palette.bgDeep, 0.22);
  ctx.fillRect(0, 0, w * 0.018, h);
  ctx.fillRect(w * 0.982, 0, w * 0.018, h);
  ctx.fillRect(0, h * 0.96, w, h * 0.04);
}
