import { useEffect, useRef } from 'react';
import type { TabAudioCapture } from '../lib/audioCapture';
import { clonePalette, lerpPalette, SCENE_PALETTES } from '../lib/palettes';
import type { ColorPalette, SceneId, VisualizerSettings } from '../types/aura';
import { drawAnimeRunner } from './scenes/animeRunner';
import { drawAurora } from './scenes/aurora';
import { drawBeatOverlays } from './scenes/beatOverlays';
import { drawFireflies } from './scenes/fireflies';
import { drawGalaxy } from './scenes/galaxy';
import { drawNeonPulse } from './scenes/neonPulse';
import { drawNightTrain } from './scenes/nightTrain';
import { drawOceanWaves } from './scenes/oceanWaves';
import { drawRainyWindow } from './scenes/rainyWindow';
import { drawSakuraNight } from './scenes/sakuraNight';
import { drawStarfield } from './scenes/starfield';
import { drawTwilightMeteor } from './scenes/twilightMeteor';

interface VisualizerCanvasProps {
  scene: SceneId;
  targetPalette: ColorPalette | null;
  audioCapture: TabAudioCapture;
  isPlaying: boolean;
  visualizerSettings: VisualizerSettings;
  demoPulse: boolean;
}

export function VisualizerCanvas({
  scene,
  targetPalette,
  audioCapture,
  isPlaying,
  visualizerSettings,
  demoPulse,
}: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SceneId>(scene);
  const targetPaletteRef = useRef<ColorPalette>(targetPalette ?? SCENE_PALETTES[scene]);
  const currentPaletteRef = useRef<ColorPalette>(clonePalette(targetPalette ?? SCENE_PALETTES[scene]));
  const isPlayingRef = useRef<boolean>(isPlaying);
  const settingsRef = useRef<VisualizerSettings>(visualizerSettings);
  const demoPulseRef = useRef<boolean>(demoPulse);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    targetPaletteRef.current = targetPalette ?? SCENE_PALETTES[scene];
  }, [targetPalette, scene]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    settingsRef.current = visualizerSettings;
  }, [visualizerSettings]);

  useEffect(() => {
    demoPulseRef.current = demoPulse;
  }, [demoPulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastTime = performance.now();
    let elapsed = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      lerpPalette(currentPaletteRef.current, targetPaletteRef.current, Math.min(1, dt * 1.4));

      const s = settingsRef.current;
      const audio = audioCapture.sample(
        elapsed,
        isPlayingRef.current,
        s.intensity,
        demoPulseRef.current
      );
      const pal = currentPaletteRef.current;

      const beatScale = 1 + Math.min(0.036, (audio.beat * 0.02 + audio.bass * 0.012) * s.intensity);
      document.documentElement.style.setProperty('--beat-scale', beatScale.toFixed(4));

      // Subtle micro-camera recoil on big bass drops when Goosebump FX is active
      ctx.save();
      if (s.goosebumpMode && audio.beat > 0.32 && audio.subBass > 0.38) {
        const amp = Math.min(4.2, (audio.beat * 2.6 + audio.subBass * 1.8) * s.intensity);
        const sx = (Math.random() - 0.5) * 2 * amp;
        const sy = (Math.random() - 0.5) * 2 * amp;
        ctx.translate(sx, sy);
        ctx.scale(1.012, 1.012);
        ctx.translate(-width * 0.006, -height * 0.006);
      }

      switch (sceneRef.current) {
        case 'aurora':
          drawAurora(ctx, width, height, elapsed, pal, audio);
          break;
        case 'rainy-window':
          drawRainyWindow(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'galaxy':
          drawGalaxy(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'fireflies':
          drawFireflies(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'ocean-waves':
          drawOceanWaves(ctx, width, height, elapsed, pal, audio);
          break;
        case 'neon-pulse':
          drawNeonPulse(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'starfield':
          drawStarfield(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'sakura-night':
          drawSakuraNight(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'twilight-meteor':
          drawTwilightMeteor(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'anime-run':
          drawAnimeRunner(ctx, width, height, elapsed, pal, audio, dt);
          break;
        case 'night-train':
          drawNightTrain(ctx, width, height, elapsed, pal, audio, dt);
          break;
      }

      drawBeatOverlays(ctx, width, height, elapsed, pal, audio, s, dt);
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.documentElement.style.setProperty('--beat-scale', '1');
    };
  }, [audioCapture]);

  return (
    <canvas
      ref={canvasRef}
      className="aura-canvas"
      aria-hidden="true"
    />
  );
}
