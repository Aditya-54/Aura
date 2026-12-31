import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface Building {
  x: number;
  w: number;
  h: number; // 0..1 fraction of skyline height
  windows: { rx: number; ry: number; lit: number }[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface SpeedLine {
  y: number;
  x: number;
  len: number;
  alpha: number;
  speed: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

const skylineFar: Building[] = Array.from({ length: 24 }, (_, i) => ({
  x: i / 24,
  w: 0.032 + Math.random() * 0.036,
  h: 0.14 + Math.random() * 0.2,
  windows: [],
}));

const skylineNear: Building[] = Array.from({ length: 16 }, (_, i) => {
  const bW = 0.05 + Math.random() * 0.055;
  const bH = 0.12 + Math.random() * 0.22;
  const windows: Building['windows'] = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      if (Math.random() > 0.58) {
        windows.push({
          rx: 0.16 + c * 0.26,
          ry: 0.14 + r * 0.13,
          lit: 0.35 + Math.random() * 0.65,
        });
      }
    }
  }
  return { x: i / 16, w: bW, h: bH, windows };
});

const stars = Array.from({ length: 90 }, () => ({
  x: Math.random(),
  y: Math.random() * 0.55,
  r: 0.45 + Math.random() * 1.25,
  phase: Math.random() * Math.PI * 2,
}));

const speedLines: SpeedLine[] = Array.from({ length: 28 }, () => ({
  y: Math.random() * 0.88,
  x: Math.random(),
  len: 0.08 + Math.random() * 0.18,
  alpha: 0.08 + Math.random() * 0.2,
  speed: 1.2 + Math.random() * 1.4,
}));

const sparks: Spark[] = [];
const scarf: ScarfNode[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0 }));

let runPhase = 0;
let lastFootSign = 1;
let scrollFar = 0;
let scrollNear = 0;
let scrollLamps = 0;
let scarfInitialized = false;

function solveTwoBone(
  sx: number,
  sy: number,
  angle1: number,
  len1: number,
  angle2: number,
  len2: number
): { midX: number; midY: number; endX: number; endY: number } {
  const midX = sx + Math.sin(angle1) * len1;
  const midY = sy + Math.cos(angle1) * len1;
  const endX = midX + Math.sin(angle1 + angle2) * len2;
  const endY = midY + Math.cos(angle1 + angle2) * len2;
  return { midX, midY, endX, endY };
}

export function drawAnimeRunner(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  const groundY = h * 0.86;
  const runnerX = w < 640 ? w * 0.34 : w * 0.24;
  const scale = Math.max(0.72, Math.min(1.28, Math.min(w, h) / 680));

  // Sprint intensity rises organically with BPM/bass/beats
  const energy = Math.min(1, audio.energy * 0.9 + audio.bass * 0.5 + audio.beat * 0.45);
  const pace = audio.bpm > 0 ? Math.max(0.95, Math.min(2.15, audio.bpm / 72)) : 0.9 + energy * 1.05;
  const speedPx = (180 + energy * 340 + audio.beat * 120) * (pace * 0.72);

  // 1. Night anime twilight sky
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, rgb(palette.bgDeep, 1));
  sky.addColorStop(0.56, rgb(palette.bgMid, 1));
  sky.addColorStop(1, rgb(palette.primary, 0.28 + audio.bass * 0.16));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, groundY + 4);

  // Stars
  for (const s of stars) {
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.phase));
    ctx.fillStyle = rgb(palette.glow, tw * 0.55);
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Huge cinematic moon framing the runner silhouette
  const moonX = w * 0.72;
  const moonY = h * 0.3;
  const moonR = Math.min(w, h) * (0.115 + audio.bass * 0.014 + audio.beat * 0.012);
  const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.3, moonX, moonY, moonR * 3.4);
  moonGlow.addColorStop(0, rgb(palette.glow, 0.32 + audio.beat * 0.14));
  moonGlow.addColorStop(0.45, rgb(palette.primary, 0.12));
  moonGlow.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.4, 0, Math.PI * 2);
  ctx.fill();

  const moon = ctx.createRadialGradient(moonX - moonR * 0.2, moonY - moonR * 0.2, moonR * 0.1, moonX, moonY, moonR);
  moon.addColorStop(0, 'rgba(252, 250, 255, 0.92)');
  moon.addColorStop(0.75, rgb(palette.glow, 0.78));
  moon.addColorStop(1, rgb(palette.primary, 0.42));
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Parallax far skyline
  scrollFar = (scrollFar + dt * speedPx * 0.00018) % 1;
  ctx.fillStyle = rgb(palette.bgDeep, 0.56);
  for (const b of skylineFar) {
    const wrapped = (((b.x - scrollFar) % 1) + 1) % 1;
    const bx = wrapped * (w + b.w * w) - b.w * w;
    const bw = b.w * w + 2;
    const bh = b.h * h;
    ctx.fillRect(bx, groundY - bh, bw, bh);
  }

  // 3. Parallax near city skyline with warm glowing windows
  scrollNear = (scrollNear + dt * speedPx * 0.00046) % 1;
  for (const b of skylineNear) {
    const wrapped = (((b.x - scrollNear) % 1) + 1) % 1;
    const bx = wrapped * (w + b.w * w) - b.w * w;
    const bw = b.w * w + 2;
    const bh = b.h * h;
    ctx.fillStyle = rgb(palette.bgDeep, 0.88);
    ctx.fillRect(bx, groundY - bh, bw, bh);
    // Soft lit windows
    for (const win of b.windows) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 0.7 + win.lit * 10);
      ctx.fillStyle = rgb(palette.accent, 0.26 * win.lit * pulse * (0.9 + audio.mid * 0.35));
      ctx.fillRect(bx + win.rx * bw, groundY - bh + win.ry * bh, bw * 0.12, Math.max(2, bh * 0.04));
    }
  }

  // 4. Passing rooftop streetlamps with glowing halos
  scrollLamps = (scrollLamps + dt * speedPx * 0.00145) % 1;
  const lampCount = 4;
  for (let i = 0; i < lampCount; i++) {
    const lx = ((i / lampCount - scrollLamps + 1) % 1) * (w + 180) - 90;
    const poleH = 128 * scale;
    const ly = groundY - poleH;

    ctx.strokeStyle = rgb(palette.bgDeep, 0.96);
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.moveTo(lx, groundY);
    ctx.lineTo(lx, ly);
    ctx.lineTo(lx + 18 * scale, ly);
    ctx.stroke();

    // Glowing cone
    const cone = ctx.createRadialGradient(lx + 18 * scale, ly + 4, 0, lx + 18 * scale, ly + 30 * scale, 110 * scale);
    cone.addColorStop(0, rgb(palette.glow, 0.42 + audio.beat * 0.18));
    cone.addColorStop(0.35, rgb(palette.primary, 0.1));
    cone.addColorStop(1, rgb(palette.primary, 0));
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(lx + 18 * scale, ly + 30 * scale, 110 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Anime action speed lines during energetic moments / beats
  const lineBoost = Math.max(0.12, energy * 0.95 + audio.beat * 0.85);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (const sl of speedLines) {
    sl.x -= dt * sl.speed * (0.45 + lineBoost * 1.45);
    if (sl.x + sl.len < 0) {
      sl.x = 1.05 + Math.random() * 0.4;
      sl.y = Math.random() * 0.86;
    }
    const alpha = sl.alpha * Math.min(1, lineBoost) * 0.72;
    if (alpha < 0.03) continue;
    const lx0 = sl.x * w;
    const lx1 = (sl.x + sl.len) * w;
    const ly = sl.y * h;
    ctx.strokeStyle = rgb(palette.glow, alpha);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(lx0, ly);
    ctx.lineTo(lx1, ly);
    ctx.stroke();
  }
  ctx.restore();

  // 6. Ground rooftop deck + glowing horizon rim
  ctx.fillStyle = rgb(palette.bgDeep, 0.98);
  ctx.fillRect(0, groundY, w, h - groundY);

  const deckGlow = ctx.createLinearGradient(0, groundY - 2, 0, groundY + 18);
  deckGlow.addColorStop(0, rgb(palette.primary, 0.48 + audio.beat * 0.35));
  deckGlow.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = deckGlow;
  ctx.fillRect(0, groundY - 1, w, 20);

  // Subtle passing bridge railing bars
  ctx.strokeStyle = rgb(palette.secondary, 0.2);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 22 * scale);
  ctx.lineTo(w, groundY - 22 * scale);
  ctx.stroke();
  const postGap = 64 * scale;
  const postShift = ((scrollLamps * (w + 180)) % postGap);
  for (let x = -postShift; x < w + postGap; x += postGap) {
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, groundY - 22 * scale);
    ctx.stroke();
  }

  // 7. Articulated Anime Runner Silhouette synced to Beat!
  runPhase += dt * Math.PI * 2 * (1.28 * pace);
  const footSign = Math.sin(runPhase) >= 0 ? 1 : -1;
  if (footSign !== lastFootSign) {
    lastFootSign = footSign;
    // Footfall spark/dust burst on every stride
    const burstCount = audio.beat > 0.25 ? 7 : 4;
    for (let i = 0; i < burstCount; i++) {
      sparks.push({
        x: runnerX - 8 * scale,
        y: groundY - 2 * scale,
        vx: -110 - Math.random() * 190,
        vy: -30 - Math.random() * (85 + audio.bass * 120),
        life: 0,
        maxLife: 0.38 + Math.random() * 0.3,
        size: 1.8 + Math.random() * 2.8,
      });
    }
  }

  // Beat kick extra leap/bounce
  const bounce = Math.abs(Math.cos(runPhase)) * (11 + energy * 7) * scale + audio.beat * 6 * scale;
  const hipX = runnerX;
  const hipY = groundY - 56 * scale - bounce;
  const lean = 0.28 + energy * 0.16; // deeper anime sprint lean on heavy energy
  const torsoLen = 36 * scale;
  const neckX = hipX + Math.sin(lean) * torsoLen;
  const neckY = hipY - Math.cos(lean) * torsoLen;
  const headX = neckX + Math.sin(lean + 0.1) * 14 * scale;
  const headY = neckY - Math.cos(lean + 0.1) * 14 * scale;

  // Flowing multi-node physics scarf whipping behind neck
  if (!scarfInitialized) {
    scarf.forEach((n, i) => {
      n.x = neckX - i * 8 * scale;
      n.y = neckY;
    });
    scarfInitialized = true;
  }
  scarf[0].x = neckX;
  scarf[0].y = neckY + 2 * scale;
  const segLen = 9.5 * scale;
  for (let i = 1; i < scarf.length; i++) {
    const prev = scarf[i - 1];
    const curr = scarf[i];
    const windX = -(180 + energy * 260 + audio.beat * 180) * dt;
    const flutter = Math.sin(t * (10 + energy * 8) - i * 0.72) * (24 + energy * 38) * scale * dt;
    curr.x += windX;
    curr.y += flutter;
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    curr.x = prev.x + (dx / d) * segLen;
    curr.y = prev.y + (dy / d) * segLen;
  }

  // Aura halo around runner reacting to beat/bass
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const auraR = (66 + audio.bass * 32 + audio.beat * 28) * scale;
  const aura = ctx.createRadialGradient(hipX + 4 * scale, neckY + 12 * scale, 6, hipX, neckY + 12 * scale, auraR);
  aura.addColorStop(0, rgb(palette.primary, 0.24 + audio.beat * 0.24));
  aura.addColorStop(0.5, rgb(palette.secondary, 0.08 + audio.mid * 0.08));
  aura.addColorStop(1, rgb(palette.bgDeep, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(hipX, neckY + 12 * scale, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw glowing trailing scarf ribbon
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.moveTo(scarf[0].x, scarf[0].y);
    for (let i = 1; i < scarf.length; i++) {
      ctx.lineTo(scarf[i].x, scarf[i].y);
    }
    if (pass === 0) {
      // Soft outer glow
      ctx.strokeStyle = rgb(palette.primary, 0.45 + audio.beat * 0.3);
      ctx.lineWidth = 14 * scale;
      ctx.stroke();
    } else {
      // Crisp bright scarf core
      ctx.strokeStyle = rgb(palette.glow, 0.9);
      ctx.lineWidth = 7 * scale;
      ctx.stroke();
    }
  }
  ctx.restore();

  // Limb gait angles (clean athletic sprint)
  const legA = Math.sin(runPhase) * 0.95 + 0.16;
  const legB = Math.sin(runPhase + Math.PI) * 0.95 + 0.16;
  const kneeA = -Math.max(0.18, Math.sin(runPhase + 0.85) * 0.85 + 0.55);
  const kneeB = -Math.max(0.18, Math.sin(runPhase + Math.PI + 0.85) * 0.85 + 0.55);

  const armA = Math.sin(runPhase + Math.PI) * 0.95 + 0.12;
  const armB = Math.sin(runPhase) * 0.95 + 0.12;
  const elbowA = 1.15;
  const elbowB = 1.15;

  const thighL = 29 * scale;
  const shinL = 28 * scale;
  const upperArmL = 22 * scale;
  const foreArmL = 20 * scale;

  const backLeg = solveTwoBone(hipX, hipY, legB, thighL, kneeB, shinL);
  const frontLeg = solveTwoBone(hipX, hipY, legA, thighL, kneeA, shinL);
  const backArm = solveTwoBone(neckX, neckY + 4 * scale, armB, upperArmL, elbowB, foreArmL);
  const frontArm = solveTwoBone(neckX, neckY + 4 * scale, armA, upperArmL, elbowA, foreArmL);

  const drawLimb = (
    sx: number,
    sy: number,
    mx: number,
    my: number,
    ex: number,
    ey: number,
    thickness: number,
    strokeCol: string
  ) => {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  };

  const rimColor = rgb(palette.glow, 0.62 + audio.beat * 0.26);
  const bodyDark = '#060912';

  // Crisp subtle anime rim-light outline (sleek 1.5px edge highlight)
  ctx.save();
  ctx.translate(1.5 * scale, -0.8 * scale);
  drawLimb(neckX, neckY + 3 * scale, backArm.midX, backArm.midY, backArm.endX, backArm.endY, 7.6 * scale, rimColor);
  drawLimb(hipX, hipY, backLeg.midX, backLeg.midY, backLeg.endX, backLeg.endY, 9.6 * scale, rimColor);
  drawLimb(hipX, hipY, neckX, neckY, headX, headY + 4 * scale, 10 * scale, rimColor);
  drawLimb(hipX, hipY, frontLeg.midX, frontLeg.midY, frontLeg.endX, frontLeg.endY, 10 * scale, rimColor);
  drawLimb(neckX, neckY + 3 * scale, frontArm.midX, frontArm.midY, frontArm.endX, frontArm.endY, 8 * scale, rimColor);
  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 10.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main crisp dark anime runner silhouette
  drawLimb(neckX, neckY + 3 * scale, backArm.midX, backArm.midY, backArm.endX, backArm.endY, 7.2 * scale, bodyDark);
  drawLimb(hipX, hipY, backLeg.midX, backLeg.midY, backLeg.endX, backLeg.endY, 9.2 * scale, bodyDark);

  // Connected neck joining torso and head cleanly
  drawLimb(neckX, neckY + 3 * scale, neckX + Math.sin(lean) * 6 * scale, neckY - 3 * scale, headX, headY + 3 * scale, 6.2 * scale, bodyDark);

  // Tapered anime jacket/torso
  ctx.fillStyle = bodyDark;
  ctx.beginPath();
  ctx.moveTo(neckX - 6 * scale, neckY + 1 * scale);
  ctx.lineTo(neckX + 7 * scale, neckY);
  ctx.lineTo(hipX + 6 * scale, hipY + 3 * scale);
  ctx.lineTo(hipX - 9.5 * scale, hipY + 5 * scale);
  ctx.closePath();
  ctx.fill();

  drawLimb(hipX, hipY, frontLeg.midX, frontLeg.midY, frontLeg.endX, frontLeg.endY, 9.6 * scale, bodyDark);
  drawLimb(neckX, neckY + 3 * scale, frontArm.midX, frontArm.midY, frontArm.endX, frontArm.endY, 7.6 * scale, bodyDark);

  // Head + natural layered wind-swept anime hair
  ctx.fillStyle = bodyDark;
  ctx.beginPath();
  ctx.arc(headX, headY, 9.8 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(headX + 5 * scale, headY - 8 * scale);
  ctx.quadraticCurveTo(headX - 4 * scale, headY - 12 * scale, headX - 18 * scale, headY - 6 * scale + Math.sin(t * 13) * 1.4 * scale);
  ctx.lineTo(headX - 11 * scale, headY - 2 * scale);
  ctx.lineTo(headX - 20 * scale, headY + 2 * scale + Math.cos(t * 12) * 1.5 * scale);
  ctx.lineTo(headX - 9 * scale, headY + 4.5 * scale);
  ctx.lineTo(headX - 15 * scale, headY + 7 * scale + Math.sin(t * 11) * 1.1 * scale);
  ctx.lineTo(headX - 4 * scale, headY + 7 * scale);
  ctx.closePath();
  ctx.fill();

  // Sharp glowing eye glint
  ctx.fillStyle = rgb(palette.glow, 0.92);
  ctx.beginPath();
  ctx.ellipse(headX + 5.6 * scale, headY - 0.6 * scale, 2.0 * scale, 1.0 * scale, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // 8. Footfall sparks & ground embers
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.life += dt;
    if (sp.life >= sp.maxLife) {
      sparks.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += 260 * dt;
    const p = 1 - sp.life / sp.maxLife;
    ctx.fillStyle = rgb(palette.glow, p * 0.85);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size * p, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
