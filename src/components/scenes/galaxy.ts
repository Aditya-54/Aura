import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette } from '../../types/aura';

interface SpiralStar {
  angle: number;
  dist: number; // 0..1
  size: number;
  speed: number;
  tone: 'primary' | 'secondary' | 'accent' | 'glow';
  twinkle: number;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  phase: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const spiralStars: SpiralStar[] = Array.from({ length: 240 }, (_, i) => {
  const arm = i % 3;
  const dist = Math.pow(Math.random(), 0.72);
  const spread = (Math.random() - 0.5) * (0.55 + dist * 0.65);
  return {
    angle: arm * ((Math.PI * 2) / 3) + dist * 3.8 + spread,
    dist,
    size: 0.7 + (1 - dist * 0.55) * Math.random() * 2.1,
    speed: 0.035 + (1 - dist) * 0.055,
    tone: i % 5 === 0 ? 'accent' : i % 3 === 0 ? 'secondary' : i % 2 === 0 ? 'glow' : 'primary',
    twinkle: Math.random() * Math.PI * 2,
  };
});

const bgStars: BgStar[] = Array.from({ length: 140 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.4 + Math.random() * 1.15,
  alpha: 0.18 + Math.random() * 0.55,
  phase: Math.random() * Math.PI * 2,
}));

const comet: ShootingStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1.5 };
let nextComet = 4;

export function drawGalaxy(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  dt: number
): void {
  const cx = w * 0.5;
  const cy = h * 0.47;
  const scale = Math.max(w, h) * 0.56;

  // Deep cosmic void gradient
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 1.25);
  bg.addColorStop(0, rgb(palette.bgMid, 1));
  bg.addColorStop(0.55, rgb(palette.bgDeep, 1));
  bg.addColorStop(1, 'rgba(2, 3, 9, 1)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Background deep-field stars
  for (const s of bgStars) {
    const twinkle = 0.45 + 0.55 * Math.sin(t * 0.7 + s.phase);
    ctx.fillStyle = rgb(palette.glow, s.alpha * twinkle * (1 + audio.treble * 0.4));
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft swirling nebula clouds
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const nebulaBlobs = [
    { angle: t * 0.04, dist: 0.12, r: 0.36, color: palette.primary, alpha: 0.17 },
    { angle: t * 0.03 + 2.2, dist: 0.16, r: 0.34, color: palette.secondary, alpha: 0.15 },
    { angle: t * 0.025 + 4.3, dist: 0.14, r: 0.3, color: palette.accent, alpha: 0.13 },
    { angle: -t * 0.015, dist: 0.02, r: 0.22, color: palette.glow, alpha: 0.19 },
  ];

  for (const nb of nebulaBlobs) {
    const nx = cx + Math.cos(nb.angle) * scale * nb.dist;
    const ny = cy + Math.sin(nb.angle) * scale * nb.dist * 0.58;
    const radius = scale * nb.r * (1 + audio.bass * 0.16);
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, radius);
    g.addColorStop(0, rgb(nb.color, nb.alpha * (1 + audio.energy * 0.45)));
    g.addColorStop(0.55, rgb(nb.color, nb.alpha * 0.35));
    g.addColorStop(1, rgb(nb.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(nx, ny, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating spiral arm stars (tilted disk perspective)
  const spin = t * 0.045;
  for (const st of spiralStars) {
    const a = st.angle + spin * (0.45 + (1 - st.dist) * 0.9);
    const radius = st.dist * scale * 0.78 * (1 + audio.bass * 0.06);
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius * 0.44;
    const tw = 0.45 + 0.55 * Math.sin(t * 1.4 + st.twinkle);
    const alpha = (0.28 + (1 - st.dist) * 0.55) * tw * (1 + audio.treble * 0.35);

    ctx.fillStyle = rgb(palette[st.tone], Math.min(0.95, alpha));
    ctx.beginPath();
    ctx.arc(x, y, st.size * (1 + audio.mid * 0.25), 0, Math.PI * 2);
    ctx.fill();
  }

  // Occasional gentle shooting star
  nextComet -= dt;
  if (!comet.active && nextComet <= 0) {
    comet.active = true;
    comet.x = (0.1 + Math.random() * 0.5) * w;
    comet.y = (0.05 + Math.random() * 0.25) * h;
    comet.vx = 260 + Math.random() * 140;
    comet.vy = 95 + Math.random() * 65;
    comet.life = 0;
    comet.maxLife = 1.2 + Math.random() * 0.7;
    nextComet = 7 + Math.random() * 9;
  }

  if (comet.active) {
    comet.life += dt;
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    const p = comet.life / comet.maxLife;
    const fade = Math.sin(p * Math.PI);
    const tailX = comet.x - comet.vx * 0.28;
    const tailY = comet.y - comet.vy * 0.28;
    const grad = ctx.createLinearGradient(tailX, tailY, comet.x, comet.y);
    grad.addColorStop(0, rgb(palette.glow, 0));
    grad.addColorStop(1, rgb(palette.glow, 0.75 * fade));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(comet.x, comet.y);
    ctx.stroke();

    if (comet.life >= comet.maxLife) {
      comet.active = false;
    }
  }

  ctx.restore();
}
