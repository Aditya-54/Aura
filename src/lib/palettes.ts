import type { ColorPalette, RGB, SceneId, SceneMeta } from '../types/aura';

export const SCENES: SceneMeta[] = [
  { id: 'aurora', label: 'Aurora', subtitle: 'Northern lights over still sky' },
  { id: 'rainy-window', label: 'Rainy Window', subtitle: 'Late-night bokeh through rain' },
  { id: 'galaxy', label: 'Galaxy', subtitle: 'Slow spiral nebula & stardust' },
  { id: 'fireflies', label: 'Fireflies', subtitle: 'Twilight meadow glow' },
  { id: 'ocean-waves', label: 'Ocean Waves', subtitle: 'Moonlit horizon & calm swell' },
  { id: 'neon-pulse', label: 'Neon Pulse', subtitle: 'Beat-reactive horizon grid & sun' },
  { id: 'starfield', label: 'Starfield', subtitle: 'Warp-drift stars that surge on bass' },
  { id: 'sakura-night', label: 'Sakura Night', subtitle: 'Drifting petals & sky lanterns' },
  { id: 'twilight-meteor', label: 'Twilight Meteor', subtitle: 'Anime comet sky & evening clouds' },
  { id: 'anime-run', label: 'Anime Run', subtitle: 'Beat-synced runner & flowing scarf' },
  { id: 'night-train', label: 'Night Train', subtitle: 'Rainy Japan train window at night' },
];

export const SCENE_PALETTES: Record<SceneId, ColorPalette> = {
  aurora: {
    bgDeep: { r: 5, g: 10, b: 22 },
    bgMid: { r: 10, g: 24, b: 42 },
    primary: { r: 58, g: 214, b: 178 },
    secondary: { r: 92, g: 138, b: 242 },
    accent: { r: 162, g: 112, b: 235 },
    glow: { r: 120, g: 238, b: 205 },
  },
  'rainy-window': {
    bgDeep: { r: 8, g: 12, b: 20 },
    bgMid: { r: 18, g: 25, b: 40 },
    primary: { r: 108, g: 148, b: 212 },
    secondary: { r: 224, g: 158, b: 102 },
    accent: { r: 168, g: 134, b: 188 },
    glow: { r: 240, g: 196, b: 142 },
  },
  galaxy: {
    bgDeep: { r: 5, g: 5, b: 15 },
    bgMid: { r: 17, g: 12, b: 36 },
    primary: { r: 138, g: 104, b: 228 },
    secondary: { r: 74, g: 148, b: 232 },
    accent: { r: 218, g: 118, b: 172 },
    glow: { r: 208, g: 196, b: 255 },
  },
  fireflies: {
    bgDeep: { r: 6, g: 11, b: 14 },
    bgMid: { r: 15, g: 28, b: 26 },
    primary: { r: 238, g: 198, b: 104 },
    secondary: { r: 142, g: 196, b: 112 },
    accent: { r: 245, g: 156, b: 86 },
    glow: { r: 252, g: 232, b: 162 },
  },
  'ocean-waves': {
    bgDeep: { r: 4, g: 11, b: 24 },
    bgMid: { r: 10, g: 30, b: 56 },
    primary: { r: 58, g: 148, b: 202 },
    secondary: { r: 84, g: 196, b: 208 },
    accent: { r: 168, g: 202, b: 236 },
    glow: { r: 212, g: 228, b: 250 },
  },
  'neon-pulse': {
    bgDeep: { r: 8, g: 4, b: 22 },
    bgMid: { r: 26, g: 10, b: 48 },
    primary: { r: 236, g: 82, b: 176 },
    secondary: { r: 72, g: 192, b: 242 },
    accent: { r: 158, g: 88, b: 248 },
    glow: { r: 255, g: 158, b: 218 },
  },
  starfield: {
    bgDeep: { r: 3, g: 5, b: 14 },
    bgMid: { r: 11, g: 17, b: 38 },
    primary: { r: 104, g: 168, b: 244 },
    secondary: { r: 162, g: 122, b: 238 },
    accent: { r: 94, g: 222, b: 212 },
    glow: { r: 214, g: 232, b: 255 },
  },
  'sakura-night': {
    bgDeep: { r: 10, g: 9, b: 26 },
    bgMid: { r: 28, g: 18, b: 48 },
    primary: { r: 244, g: 158, b: 188 },
    secondary: { r: 148, g: 108, b: 204 },
    accent: { r: 248, g: 196, b: 132 },
    glow: { r: 255, g: 220, b: 232 },
  },
  'twilight-meteor': {
    bgDeep: { r: 6, g: 10, b: 28 },
    bgMid: { r: 20, g: 26, b: 68 },
    primary: { r: 102, g: 198, b: 246 },
    secondary: { r: 174, g: 114, b: 232 },
    accent: { r: 244, g: 134, b: 146 },
    glow: { r: 236, g: 242, b: 255 },
  },
  'anime-run': {
    bgDeep: { r: 7, g: 8, b: 22 },
    bgMid: { r: 24, g: 16, b: 52 },
    primary: { r: 248, g: 92, b: 138 },
    secondary: { r: 86, g: 162, b: 242 },
    accent: { r: 252, g: 192, b: 108 },
    glow: { r: 255, g: 224, b: 232 },
  },
  'night-train': {
    bgDeep: { r: 6, g: 11, b: 24 },
    bgMid: { r: 16, g: 26, b: 48 },
    primary: { r: 106, g: 168, b: 224 },
    secondary: { r: 146, g: 118, b: 192 },
    accent: { r: 246, g: 192, b: 118 },
    glow: { r: 226, g: 238, b: 255 },
  },
};

export function rgb(c: RGB, alpha = 1): string {
  const r = Math.round(Math.max(0, Math.min(255, c.r)));
  const g = Math.round(Math.max(0, Math.min(255, c.g)));
  const b = Math.round(Math.max(0, Math.min(255, c.b)));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function hexCss(c: RGB): string {
  const toHex = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

export function clonePalette(p: ColorPalette): ColorPalette {
  return {
    bgDeep: { ...p.bgDeep },
    bgMid: { ...p.bgMid },
    primary: { ...p.primary },
    secondary: { ...p.secondary },
    accent: { ...p.accent },
    glow: { ...p.glow },
  };
}

function lerpChannel(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPalette(current: ColorPalette, target: ColorPalette, factor: number): void {
  const keys: (keyof ColorPalette)[] = ['bgDeep', 'bgMid', 'primary', 'secondary', 'accent', 'glow'];
  for (const key of keys) {
    current[key].r = lerpChannel(current[key].r, target[key].r, factor);
    current[key].g = lerpChannel(current[key].g, target[key].g, factor);
    current[key].b = lerpChannel(current[key].b, target[key].b, factor);
  }
}

function rgbToHsl({ r, g, b }: RGB): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hn = ((h % 1) + 1) % 1;
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export async function extractPaletteFromImage(url: string): Promise<ColorPalette | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const timeout = window.setTimeout(() => resolve(null), 6000);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const bins = Array.from({ length: 18 }, () => ({ weight: 0, hSin: 0, hCos: 0, sSum: 0 }));
        let totalWeight = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const [h, s, l] = rgbToHsl({ r: data[i], g: data[i + 1], b: data[i + 2] });
          if (l < 0.08 || l > 0.94) continue;
          const vibrancy = Math.pow(s, 0.8) * (1 - Math.abs(l - 0.52) * 1.4);
          const w = Math.max(0.02, vibrancy);
          const binIdx = Math.min(17, Math.floor(h * 18));
          const angle = h * Math.PI * 2;
          bins[binIdx].weight += w;
          bins[binIdx].hSin += Math.sin(angle) * w;
          bins[binIdx].hCos += Math.cos(angle) * w;
          bins[binIdx].sSum += s * w;
          totalWeight += w;
        }

        if (totalWeight <= 0) return resolve(null);

        const ranked = bins
          .map((b, idx) => ({ ...b, idx }))
          .filter((b) => b.weight > 0)
          .sort((a, b) => b.weight - a.weight);

        const pickHue = (bin: typeof ranked[number], fallbackHue: number) => {
          if (!bin || bin.weight < 0.01) return fallbackHue;
          const angle = Math.atan2(bin.hSin, bin.hCos);
          return ((angle / (Math.PI * 2)) + 1) % 1;
        };

        const primaryHue = pickHue(ranked[0], 0.55);
        const secondaryBin = ranked.find((b, i) => {
          if (i === 0) return false;
          const h = pickHue(b, primaryHue);
          const diff = Math.min(Math.abs(h - primaryHue), 1 - Math.abs(h - primaryHue));
          return diff > 0.1;
        });
        const secondaryHue = secondaryBin ? pickHue(secondaryBin, primaryHue + 0.12) : (primaryHue + 0.11) % 1;
        const accentHue = (primaryHue + 0.24) % 1;
        const avgSat = Math.max(0.28, Math.min(0.68, ranked[0].sSum / ranked[0].weight));

        resolve({
          bgDeep: hslToRgb(primaryHue, Math.min(0.45, avgSat * 0.65), 0.045),
          bgMid: hslToRgb(primaryHue, Math.min(0.48, avgSat * 0.72), 0.115),
          primary: hslToRgb(primaryHue, Math.min(0.72, Math.max(0.42, avgSat)), 0.60),
          secondary: hslToRgb(secondaryHue, Math.min(0.68, Math.max(0.38, avgSat * 0.95)), 0.56),
          accent: hslToRgb(accentHue, Math.min(0.62, Math.max(0.35, avgSat * 0.85)), 0.64),
          glow: hslToRgb(primaryHue, Math.min(0.66, avgSat * 0.8), 0.80),
        });
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };

    img.src = url;
  });
}
