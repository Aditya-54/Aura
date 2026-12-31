import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

const stars: Star[] = Array.from({ length: 130 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.72,
  r: 0.45 + Math.random() * 1.35,
  phase: Math.random() * Math.PI * 2,
  speed: 0.4 + Math.random() * 1.1,
}));

export function drawAurora(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics
): void {
  // Deep night polar sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.58, rgb(palette.bgMid, 1));
  sky.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars
  for (const s of stars) {
    const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    const boost = 1 + audio.treble * 0.55;
    ctx.fillStyle = rgb(palette.glow, Math.min(0.9, twinkle * 0.55 * boost));
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft ambient horizon glow
  const horizonGlow = ctx.createRadialGradient(
    w * 0.5,
    h * 0.72,
    w * 0.04,
    w * 0.5,
    h * 0.65,
    w * 0.72
  );
  horizonGlow.addColorStop(0, rgb(palette.primary, 0.14 + audio.bass * 0.1));
  horizonGlow.addColorStop(0.45, rgb(palette.secondary, 0.08 + audio.mid * 0.06));
  horizonGlow.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, h);

  // Flowing northern-lights ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const ribbons = [
    { color: palette.primary, baseY: 0.44, amp: 0.075, freq: 1.7, speed: 0.18, height: 0.34, alpha: 0.26 },
    { color: palette.secondary, baseY: 0.38, amp: 0.09, freq: 1.3, speed: -0.14, height: 0.36, alpha: 0.21 },
    { color: palette.accent, baseY: 0.33, amp: 0.065, freq: 2.1, speed: 0.11, height: 0.3, alpha: 0.16 },
    { color: palette.glow, baseY: 0.48, amp: 0.055, freq: 2.4, speed: -0.2, height: 0.2, alpha: 0.13 },
  ];

  const step = Math.max(24, Math.floor(w / 46));
  for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
    const rb = ribbons[rIdx];
    const reactAmp = 1 + audio.bass * 0.45 + audio.mid * 0.25;
    const curtainH = h * rb.height * (0.95 + audio.energy * 0.35);

    ctx.beginPath();
    const xs: number[] = [];
    const ys: number[] = [];

    for (let x = -step; x <= w + step; x += step) {
      const nx = x / w;
      const wave1 = Math.sin(nx * Math.PI * rb.freq + t * rb.speed + rIdx * 1.3);
      const wave2 = Math.cos(nx * Math.PI * (rb.freq * 2.1) - t * rb.speed * 0.8 + rIdx);
      const y = h * rb.baseY + (wave1 * 0.65 + wave2 * 0.35) * h * rb.amp * reactAmp;
      xs.push(x);
      ys.push(y);
      if (xs.length === 1) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    // Close curtain upwards into soft vertical aurora rays
    for (let i = xs.length - 1; i >= 0; i--) {
      const nx = xs[i] / w;
      const shimmer = 0.72 + 0.28 * Math.sin(nx * 14 + t * 0.45 + rIdx * 2.1);
      ctx.lineTo(xs[i], ys[i] - curtainH * shimmer);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, h * (rb.baseY - rb.height), 0, h * (rb.baseY + rb.amp));
    grad.addColorStop(0, rgb(rb.color, 0));
    grad.addColorStop(0.55, rgb(rb.color, (rb.alpha * 0.55) * (0.9 + audio.energy * 0.5)));
    grad.addColorStop(0.88, rgb(rb.color, rb.alpha * (0.95 + audio.bass * 0.65)));
    grad.addColorStop(1, rgb(rb.color, 0));
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle vertical ray sheen
    ctx.strokeStyle = rgb(rb.color, (0.045 + audio.treble * 0.04));
    ctx.lineWidth = step * 0.55;
    for (let i = 0; i < xs.length; i += 2) {
      const nx = xs[i] / w;
      const fade = 0.5 + 0.5 * Math.sin(nx * 20 - t * 0.6 + rIdx);
      if (fade < 0.45) continue;
      ctx.beginPath();
      ctx.moveTo(xs[i], ys[i]);
      ctx.lineTo(xs[i], ys[i] - curtainH * 0.7 * fade);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Soft distant mountain ridge silhouette for grounding
  ctx.fillStyle = rgb(palette.bgDeep, 0.96);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 28) {
    const nx = x / w;
    const ridge =
      h * 0.87 -
      Math.sin(nx * Math.PI * 1.1) * h * 0.045 -
      Math.sin(nx * Math.PI * 3.8 + 1.2) * h * 0.022 -
      Math.cos(nx * Math.PI * 7.5 + 0.6) * h * 0.008;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Faint mirror reflection of aurora along the lower mist
  const lake = ctx.createLinearGradient(0, h * 0.86, 0, h);
  lake.addColorStop(0, rgb(palette.primary, 0.08 + audio.bass * 0.06));
  lake.addColorStop(1, rgb(palette.bgDeep, 0.35));
  ctx.fillStyle = lake;
  ctx.fillRect(0, h * 0.87, w, h * 0.13);
}
