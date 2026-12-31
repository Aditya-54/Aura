import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface RainLine {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface TownLight {
  x: number;
  y: number;
  r: number;
  tone: 'accent' | 'glow' | 'primary';
  phase: number;
}

const stars = Array.from({ length: 85 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.56,
  r: 0.45 + Math.random() * 1.15,
  phase: Math.random() * Math.PI * 2,
}));

const townLights: TownLight[] = Array.from({ length: 34 }, (_, i) => ({
  x: Math.random(),
  y: 0.61 + Math.random() * 0.14,
  r: 1.5 + Math.random() * 3.8,
  tone: i % 3 === 0 ? 'accent' : i % 2 === 0 ? 'glow' : 'primary',
  phase: Math.random() * Math.PI * 2,
}));

const rainStreaks: RainLine[] = Array.from({ length: 68 }, () => ({
  x: Math.random(),
  y: Math.random(),
  len: 28 + Math.random() * 76,
  speed: 0.55 + Math.random() * 0.85,
  alpha: 0.08 + Math.random() * 0.18,
}));

let poleScroll = 0;
let hillScroll = 0;
let flashCooldown = 5;
let tunnelFlash = 0;

export function drawNightTrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  const trainSpeed = 0.85 + audio.bass * 0.65 + audio.beat * 0.45;
  // Subtle soothing carriage sway
  const swayY = Math.sin(t * 2.2) * 1.8 + audio.beat * 1.4;

  // 1. Deep night coastal/mountain sky outside train window
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.56, rgb(palette.bgMid, 1));
  sky.addColorStop(1, rgb(palette.secondary, 0.25 + audio.mid * 0.08));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft stars
  for (const s of stars) {
    const tw = 0.35 + 0.65 * Math.sin(t * 0.8 + s.phase);
    ctx.fillStyle = rgb(palette.glow, tw * 0.5);
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h + swayY * 0.2, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft glowing moon drifting peacefully in upper sky
  const moonX = w * 0.78;
  const moonY = h * 0.22 + swayY * 0.3;
  const moonR = Math.min(w, h) * 0.044;
  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 4.5);
  halo.addColorStop(0, rgb(palette.glow, 0.28));
  halo.addColorStop(0.5, rgb(palette.primary, 0.08));
  halo.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(250, 250, 255, 0.88)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Distant rolling Japanese hills scrolling softly
  hillScroll = (hillScroll + dt * 0.06 * trainSpeed) % 1;
  ctx.fillStyle = rgb(palette.bgDeep, 0.78);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 28; x += 28) {
    const nx = x / w + hillScroll * 2;
    const ridge =
      h * 0.66 +
      swayY * 0.5 -
      Math.sin(nx * Math.PI * 1.4) * h * 0.055 -
      Math.cos(nx * Math.PI * 3.1) * h * 0.022;
    ctx.lineTo(x, ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 3. Passing distant village/town lights gliding along the hillside
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const tl of townLights) {
    tl.x -= dt * (0.08 + (tl.y - 0.58) * 0.45) * trainSpeed;
    if (tl.x < -0.05) {
      tl.x = 1.05;
      tl.y = 0.61 + Math.random() * 0.14;
    }
    const lx = tl.x * w;
    const ly = tl.y * h + swayY * 0.5;
    const pulse = 0.65 + 0.35 * Math.sin(t * 1.1 + tl.phase);
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, tl.r * 5.2);
    g.addColorStop(0, rgb(palette[tl.tone], 0.58 * pulse * (0.88 + audio.treble * 0.25)));
    g.addColorStop(0.4, rgb(palette[tl.tone], 0.16 * pulse));
    g.addColorStop(1, rgb(palette[tl.tone], 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, tl.r * 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Overhead Shinkansen powerlines gently dipping between poles
  poleScroll = (poleScroll + dt * 0.52 * trainSpeed) % 1;
  ctx.strokeStyle = rgb(palette.bgDeep, 0.88);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= w + 24; x += 24) {
    const phase = ((x / w + poleScroll * 2) % 1) * Math.PI;
    const sag = Math.sin(phase) * 18;
    const y = h * 0.34 + sag + swayY;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Passing catenary utility poles
  const poleCount = 2;
  for (let i = 0; i < poleCount; i++) {
    const px = ((i / poleCount - poleScroll + 1) % 1) * (w + 120) - 60;
    ctx.fillStyle = rgb(palette.bgDeep, 0.9);
    ctx.fillRect(px, 0, 10, h);
    ctx.fillRect(px - 22, h * 0.32 + swayY, 54, 6);
  }

  // Occasional warm passing station/crossing light wash
  flashCooldown -= dt;
  if (flashCooldown <= 0 || (audio.isBeatFrame && Math.random() > 0.72 && tunnelFlash <= 0.05)) {
    tunnelFlash = 0.24;
    flashCooldown = 6 + Math.random() * 8;
  }
  if (tunnelFlash > 0.005) {
    tunnelFlash *= 0.92;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const wash = ctx.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0, rgb(palette.accent, 0));
    wash.addColorStop(0.5, rgb(palette.glow, tunnelFlash * (0.65 + audio.beat * 0.45)));
    wash.addColorStop(1, rgb(palette.accent, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 5. Horizontal speed-slanted rain droplets gliding across the train window glass
  ctx.lineCap = 'round';
  for (const r of rainStreaks) {
    r.x -= dt * r.speed * (0.9 + trainSpeed * 0.55);
    r.y += dt * r.speed * 0.14;
    if (r.x < -0.1) r.x = 1.1;
    if (r.y > 1.08) r.y = -0.08;
    const x = r.x * w;
    const y = r.y * h;
    ctx.strokeStyle = rgb(palette.glow, r.alpha * (0.85 + audio.treble * 0.4));
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + r.len, y - r.len * 0.14);
    ctx.stroke();
  }

  // 6. Subtle warm train interior window frame + soft reflection
  const frameColor = 'rgba(5, 7, 14, 0.88)';
  const frameSide = Math.max(12, w * 0.022);
  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, frameSide, h);
  ctx.fillRect(w - frameSide, 0, frameSide, h);
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - Math.max(66, h * 0.09), w, Math.max(66, h * 0.09));

  // Faint glossy window rim line
  ctx.strokeStyle = rgb(palette.glow, 0.12);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(frameSide, h - Math.max(66, h * 0.09));
  ctx.lineTo(w - frameSide, h - Math.max(66, h * 0.09));
  ctx.stroke();
}
