import { rgb } from '../../lib/palettes';
import type { AudioMetrics, ColorPalette, VisualizerSettings } from '../../types/aura';

interface Shockwave {
  r: number;
  alpha: number;
  width: number;
}

const shockwaves: Shockwave[] = [];

export function drawBeatOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  palette: ColorPalette,
  audio: AudioMetrics,
  settings: VisualizerSettings,
  dt: number
): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const minDim = Math.min(w, h);

  // 1. Subtle bass bloom around the canvas edge on kick energy (keeps center text crisp)
  if (settings.bassBloom && (audio.bass > 0.08 || audio.beat > 0.08)) {
    const strength = Math.min(0.24, (audio.bass * 0.11 + audio.beat * 0.13) * settings.intensity);
    const bloom = ctx.createRadialGradient(cx, cy, minDim * 0.24, cx, cy, Math.max(w, h) * 0.74);
    bloom.addColorStop(0, rgb(palette.primary, 0));
    bloom.addColorStop(0.55, rgb(palette.secondary, strength * 0.35));
    bloom.addColorStop(1, rgb(palette.glow, strength * 0.42));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 2. Soft beat shockwave ripples expanding outward from behind center
  if (settings.beatRipples && audio.isBeatFrame && shockwaves.length < 6) {
    shockwaves.push({
      r: minDim * 0.2,
      alpha: Math.min(0.42, (settings.goosebumpMode ? 0.3 : 0.22) * settings.intensity),
      width: (settings.goosebumpMode ? 2.2 : 1.4) + audio.subBass * 2.2,
    });
  }

  // 2b. Goosebump cinematic anamorphic lens flare across the horizon on heavy kick hits
  if (settings.goosebumpMode && audio.beat > 0.22) {
    const flareA = Math.min(0.42, audio.beat * 0.32 * settings.intensity);
    const flareH = Math.max(24, minDim * 0.08 * (0.6 + audio.subBass * 0.8));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flare = ctx.createRadialGradient(cx, h * 0.52, 4, cx, h * 0.52, w * 0.46);
    flare.addColorStop(0, rgb(palette.glow, flareA));
    flare.addColorStop(0.32, rgb(palette.primary, flareA * 0.42));
    flare.addColorStop(1, rgb(palette.secondary, 0));
    ctx.fillStyle = flare;
    ctx.fillRect(0, h * 0.52 - flareH, w, flareH * 2);

    // Thin crisp cinema streak
    const streak = ctx.createLinearGradient(0, h * 0.52, w, h * 0.52);
    streak.addColorStop(0, rgb(palette.glow, 0));
    streak.addColorStop(0.5, rgb(palette.glow, flareA * 0.72));
    streak.addColorStop(1, rgb(palette.glow, 0));
    ctx.fillStyle = streak;
    ctx.fillRect(0, h * 0.52 - 1.2, w, 2.4);
    ctx.restore();
  }

  if (shockwaves.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += dt * (220 + audio.bass * 160);
      sw.alpha -= dt * 0.4;
      if (sw.alpha <= 0.008 || sw.r > Math.max(w, h) * 0.78) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = rgb(palette.glow, sw.alpha);
      ctx.lineWidth = sw.width;
      ctx.beginPath();
      ctx.arc(cx, cy, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (settings.overlay === 'off') return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  // 3. Cinema-framed Radial Halo (wide radius & softly dimmed so lyrics never clash!)
  if (settings.overlay === 'halo') {
    const spec = audio.spectrum;
    const count = spec.length;
    const baseR = minDim * (0.31 + audio.bass * 0.018 + audio.beat * 0.016);
    const maxLen = minDim * 0.1 * settings.intensity;
    const rot = t * 0.06;

    ctx.strokeStyle = rgb(palette.primary, 0.14 + audio.beat * 0.18);
    ctx.lineWidth = 1.2 + audio.beat * 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR - 3, 0, Math.PI * 2);
    ctx.stroke();

    const totalBars = count * 2;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, (baseR * Math.PI * 2) / (totalBars * 2.2));

    for (let i = 0; i < totalBars; i++) {
      const specIdx = i < count ? i : totalBars - 1 - i;
      const val = spec[specIdx];
      const angle = (i / totalBars) * Math.PI * 2 - Math.PI / 2 + rot;
      // Gently fade the left/right edges where wide lyric lines cross
      const horizFade = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(angle)), 1.5);
      const len = 3 + Math.pow(val, 1.08) * maxLen;

      const x0 = cx + Math.cos(angle) * baseR;
      const y0 = cy + Math.sin(angle) * baseR;
      const x1 = cx + Math.cos(angle) * (baseR + len);
      const y1 = cy + Math.sin(angle) * (baseR + len);

      const mix = specIdx / (count - 1);
      const col = mix < 0.38 ? palette.primary : mix < 0.72 ? palette.secondary : palette.accent;
      ctx.strokeStyle = rgb(col, (0.14 + val * 0.34) * horizFade);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  // 4. Sleek Mirrored Bottom Spectrum Bars (sits cleanly above dock, zero lyric overlap!)
  if (settings.overlay === 'bars') {
    const spec = audio.spectrum;
    const count = spec.length;
    const maxH = Math.min(180, h * 0.21) * settings.intensity;
    const baseY = h - 88;
    const totalWidth = Math.min(w * 0.86, 980);
    const startX = (w - totalWidth) * 0.5;
    const barSlot = totalWidth / count;
    const barW = Math.max(3, barSlot * 0.56);

    for (let i = 0; i < count; i++) {
      const mirrorIdx = Math.abs(i - (count - 1) / 2) / ((count - 1) / 2);
      const specIdx = Math.min(count - 1, Math.floor(mirrorIdx * (count - 1)));
      const val = spec[specIdx];
      const barH = Math.max(3, Math.pow(val, 1.08) * maxH);
      const x = startX + i * barSlot + (barSlot - barW) * 0.5;

      const grad = ctx.createLinearGradient(x, baseY - barH, x, baseY);
      grad.addColorStop(0, rgb(palette.glow, 0.72));
      grad.addColorStop(0.55, rgb(palette.primary, 0.44));
      grad.addColorStop(1, rgb(palette.secondary, 0.1));

      ctx.fillStyle = grad;
      ctx.beginPath();
      const radius = Math.min(barW * 0.5, barH * 0.5);
      ctx.roundRect(x, baseY - barH, barW, barH, [radius, radius, 2, 2]);
      ctx.fill();
    }
  }

  // 5. Silky Dual-Layer Oscilloscope Wave (positioned calmly along lower strip above dock)
  if (settings.overlay === 'wave') {
    const wf = audio.waveform;
    const points = wf.length;
    const waveH = Math.min(96, h * 0.1) * settings.intensity;
    const baseY = h * 0.87;

    const drawRibbon = (
      scaleY: number,
      phaseOffset: number,
      col: typeof palette.primary,
      alpha: number,
      width: number
    ) => {
      ctx.strokeStyle = rgb(col, alpha);
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < points; i++) {
        const n = i / (points - 1);
        const envelope = Math.sin(n * Math.PI);
        const x = n * w;
        const sample = wf[i] + Math.sin(n * 8 + t * 2.2 + phaseOffset) * 0.04;
        const y = baseY + sample * waveH * scaleY * envelope;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawRibbon(1.2, 0.8, palette.secondary, 0.24 + audio.mid * 0.2, 6);
    drawRibbon(0.95, 0, palette.primary, 0.5 + audio.bass * 0.24, 3);
    drawRibbon(0.75, -0.5, palette.glow, 0.68 + audio.beat * 0.22, 1.5);
  }

  ctx.restore();
}
