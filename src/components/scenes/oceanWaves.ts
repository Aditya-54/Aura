import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface SkyStar {
  x: number;
  y: number;
  r: number;
  phase: number;
}

const skyStars: SkyStar[] = Array.from({ length: 90 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.48,
  r: 0.4 + Math.random() * 1.15,
  phase: Math.random() * Math.PI * 2,
}));

export function drawOceanWaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics
): void {
  const horizonY = h * 0.56;

  // Moonlit night sky with smooth horizon haze (no harsh stripe)
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.62, rgb(palette.bgMid, 1));
  sky.addColorStop(1, rgb(palette.primary, 0.22));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 14);

  // Stars above horizon
  for (const s of skyStars) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.6 + s.phase));
    ctx.fillStyle = rgb(palette.glow, tw * 0.48 * (1 + audio.treble * 0.35));
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft harmonized moon higher in sky (leaves center lyrics wide open)
  const moonX = w * 0.5;
  const moonY = h * 0.21;
  const moonR = Math.min(w, h) * 0.044;
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 5.2);
  halo.addColorStop(0, rgb(palette.glow, 0.28 + audio.bass * 0.08 + audio.beat * 0.06));
  halo.addColorStop(0.36, rgb(palette.primary, 0.1));
  halo.addColorStop(1, rgb(palette.bgMid, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 5.2, 0, Math.PI * 2);
  ctx.fill();

  const moon = ctx.createRadialGradient(
    moonX - moonR * 0.18,
    moonY - moonR * 0.18,
    moonR * 0.08,
    moonX,
    moonY,
    moonR
  );
  moon.addColorStop(0, 'rgba(248, 250, 255, 0.92)');
  moon.addColorStop(0.65, rgb(palette.glow, 0.8));
  moon.addColorStop(1, rgb(palette.primary, 0.45));
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // Deep ocean base below horizon
  const sea = ctx.createLinearGradient(0, horizonY - 8, 0, h);
  sea.addColorStop(0, rgb(palette.bgMid, 0.96));
  sea.addColorStop(0.45, rgb(palette.bgDeep, 1));
  sea.addColorStop(1, 'rgba(2, 5, 12, 1)');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Soft horizon mist band so sky melts into water
  const mist = ctx.createLinearGradient(0, horizonY - 46, 0, horizonY + 48);
  mist.addColorStop(0, rgb(palette.bgMid, 0));
  mist.addColorStop(0.5, rgb(palette.bgMid, 0.55));
  mist.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 46, w, 94);

  // Delicate moonlight reflection shimmer on water
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 28; i++) {
    const p = i / 28;
    const y = horizonY + 10 + Math.pow(p, 1.38) * (h - horizonY - 12);
    const shimmerW = moonR * (1.1 + p * 6.4) * (0.76 + 0.24 * Math.sin(t * 1.2 + i * 0.9));
    const offsetX = Math.sin(t * 0.75 + i * 0.7) * (4 + p * 16);
    ctx.fillStyle = rgb(palette.glow, 0.16 * (1 - p * 0.72) * (0.9 + audio.treble * 0.3));
    ctx.fillRect(moonX - shimmerW * 0.5 + offsetX, y, shimmerW, 1.3 + p * 1.8);
  }
  ctx.restore();

  // Layered rolling waves (back to front)
  const layers = [
    { y: 0.6, amp: 0.01, freq: 3.1, speed: 0.32, color: palette.primary, alpha: 0.16 },
    { y: 0.67, amp: 0.015, freq: 2.5, speed: -0.26, color: palette.secondary, alpha: 0.2 },
    { y: 0.75, amp: 0.021, freq: 2.1, speed: 0.38, color: palette.primary, alpha: 0.24 },
    { y: 0.84, amp: 0.027, freq: 1.8, speed: -0.32, color: palette.bgMid, alpha: 0.68 },
    { y: 0.92, amp: 0.03, freq: 1.5, speed: 0.27, color: palette.bgDeep, alpha: 0.92 },
  ];

  const step = Math.max(18, Math.floor(w / 54));
  for (let i = 0; i < layers.length; i++) {
    const ly = layers[i];
    const reactAmp = ly.amp * (1 + audio.bass * 0.45 + audio.mid * 0.18);

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const nx = x / w;
      const y =
        h * ly.y +
        Math.sin(nx * Math.PI * ly.freq + t * ly.speed + i * 1.4) * h * reactAmp +
        Math.cos(nx * Math.PI * (ly.freq * 1.9) - t * ly.speed * 0.7) * h * reactAmp * 0.38;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    ctx.fillStyle = rgb(ly.color, ly.alpha);
    ctx.fill();

    ctx.strokeStyle = rgb(palette.glow, 0.07 + i * 0.014 + audio.treble * 0.04);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const nx = x / w;
      const y =
        h * ly.y +
        Math.sin(nx * Math.PI * ly.freq + t * ly.speed + i * 1.4) * h * reactAmp +
        Math.cos(nx * Math.PI * (ly.freq * 1.9) - t * ly.speed * 0.7) * h * reactAmp * 0.38;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
