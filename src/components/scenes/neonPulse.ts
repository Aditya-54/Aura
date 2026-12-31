import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface PulseRing {
  radius: number;
  alpha: number;
}

const rings: PulseRing[] = [];
let gridOffset = 0;

export function drawNeonPulse(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  const horizonY = h * 0.56;
  const cx = w * 0.5;

  // Deep synthwave twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.65, rgb(palette.bgMid, 1));
  sky.addColorStop(1, rgb(palette.primary, 0.34 + audio.bass * 0.22));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 2);

  // Beat-reactive horizon halo
  const sunR = Math.min(w, h) * (0.145 + audio.bass * 0.032 + audio.beat * 0.025);
  const sunY = horizonY - sunR * 0.28;
  const halo = ctx.createRadialGradient(cx, sunY, sunR * 0.35, cx, sunY, sunR * 3.1);
  halo.addColorStop(0, rgb(palette.glow, 0.34 + audio.beat * 0.22));
  halo.addColorStop(0.42, rgb(palette.primary, 0.16 + audio.bass * 0.14));
  halo.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, sunY, sunR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // Sliced retro sun
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
  ctx.clip();

  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, rgb(palette.glow, 0.92));
  sunGrad.addColorStop(0.55, rgb(palette.primary, 0.85));
  sunGrad.addColorStop(1, rgb(palette.accent, 0.72));
  ctx.fillStyle = sunGrad;
  ctx.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);

  // Horizontal scanline slices across lower sun
  ctx.fillStyle = rgb(palette.bgMid, 0.88);
  for (let i = 0; i < 6; i++) {
    const sliceY = sunY + sunR * (0.12 + i * 0.145);
    const sliceH = 2.5 + i * 2.1;
    ctx.fillRect(cx - sunR, sliceY, sunR * 2, sliceH);
  }
  ctx.restore();

  // Expanding beat shockwave arcs behind the horizon
  if (audio.isBeatFrame && rings.length < 6) {
    rings.push({ radius: sunR * 0.92, alpha: 0.55 });
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, horizonY);
  ctx.clip();
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.radius += dt * (210 + audio.bass * 180);
    r.alpha -= dt * 0.52;
    if (r.alpha <= 0.01) {
      rings.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = rgb(palette.glow, r.alpha * 0.65);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, sunY, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Floor base
  const floor = ctx.createLinearGradient(0, horizonY, 0, h);
  floor.addColorStop(0, rgb(palette.bgMid, 1));
  floor.addColorStop(1, rgb(palette.bgDeep, 1));
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Subtle scrolling perspective neon grid that accelerates gently with bass
  gridOffset = (gridOffset + dt * (0.55 + audio.bass * 1.1 + audio.beat * 0.8)) % 1;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const lineColor = rgb(palette.secondary, 0.24 + audio.bass * 0.22);
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1;

  // Vertical vanishing rays
  const rayCount = 18;
  for (let i = -rayCount / 2; i <= rayCount / 2; i++) {
    const ratio = i / (rayCount / 2);
    ctx.beginPath();
    ctx.moveTo(cx + ratio * w * 0.08, horizonY);
    ctx.lineTo(cx + ratio * w * 0.92, h);
    ctx.stroke();
  }

  // Horizontal perspective bars
  const rows = 14;
  for (let i = 0; i < rows; i++) {
    const p = ((i + gridOffset) / rows);
    const y = horizonY + Math.pow(p, 2.2) * (h - horizonY);
    ctx.strokeStyle = rgb(palette.primary, (0.08 + p * 0.34) * (0.85 + audio.beat * 0.55));
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Horizon laser glow line
  const hGlow = ctx.createLinearGradient(0, horizonY - 2, 0, horizonY + 12);
  hGlow.addColorStop(0, rgb(palette.glow, 0.65 + audio.beat * 0.35));
  hGlow.addColorStop(1, rgb(palette.primary, 0));
  ctx.fillStyle = hGlow;
  ctx.fillRect(0, horizonY - 1, w, 14);

  // Subtle horizon waveform silhouette mountains
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const spec = audio.spectrum;
  for (let x = 0; x <= w; x += Math.max(12, Math.floor(w / 64))) {
    const nx = x / w;
    const mirror = Math.abs(nx - 0.5) * 2; // 0 center .. 1 edge
    const idx = Math.min(spec.length - 1, Math.floor(mirror * (spec.length - 1)));
    const amp = spec[idx] * (h * 0.1) * (0.4 + 0.6 * (1 - mirror * 0.4));
    const wave = Math.sin(nx * 14 + t * 0.6) * 4;
    ctx.lineTo(x, horizonY - amp - Math.max(0, wave));
  }
  ctx.lineTo(w, horizonY);
  ctx.closePath();
  ctx.fillStyle = rgb(palette.accent, 0.16 + audio.mid * 0.16);
  ctx.fill();

  ctx.restore();
}
