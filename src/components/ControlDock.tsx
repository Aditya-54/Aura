import {
  Activity,
  ChevronUp,
  EyeOff,
  Maximize2,
  Minimize2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rgb, SCENE_PALETTES, SCENES } from '../lib/palettes';
import type { SceneId } from '../types/aura';

interface ControlDockProps {
  scene: SceneId;
  onSelectScene: (scene: SceneId) => void;
  audioSupported: boolean;
  audioActive: boolean;
  onToggleAudio: () => void;
  hasAlbumArt: boolean;
  useAlbumPalette: boolean;
  onToggleAlbumPalette: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onEnterZen: () => void;
  extraButtons?: React.ReactNode;
}

export function ControlDock({
  scene,
  onSelectScene,
  audioSupported,
  audioActive,
  onToggleAudio,
  hasAlbumArt,
  useAlbumPalette,
  onToggleAlbumPalette,
  isFullscreen,
  onToggleFullscreen,
  onEnterZen,
  extraButtons,
}: ControlDockProps) {
  const [scenesOpen, setScenesOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const activeMeta = SCENES.find((s) => s.id === scene) ?? SCENES[0];

  useEffect(() => {
    if (!scenesOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setScenesOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [scenesOpen]);

  return (
    <div className="aura-dock-wrap" ref={pickerRef}>
      {scenesOpen && (
        <div className="scene-popover" role="menu" aria-label="Choose visual scene">
          <div className="scene-popover-title">Scenes</div>
          <div className="scene-grid">
            {SCENES.map((s) => {
              const p = SCENE_PALETTES[s.id];
              const swatch = `linear-gradient(135deg, ${rgb(p.bgMid, 1)} 0%, ${rgb(p.primary, 0.9)} 55%, ${rgb(p.accent, 0.9)} 100%)`;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="menuitem"
                  className={`scene-tile ${scene === s.id ? 'is-active' : ''}`}
                  onClick={() => {
                    onSelectScene(s.id);
                    setScenesOpen(false);
                  }}
                >
                  <span className="scene-swatch" style={{ background: swatch }} aria-hidden="true" />
                  <span className="scene-tile-meta">
                    <span className="scene-tile-name">{s.label}</span>
                    <span className="scene-tile-sub">{s.subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="aura-dock" role="toolbar" aria-label="Aura controls">
        <button
          type="button"
          className={`dock-btn dock-scene-trigger ${scenesOpen ? 'is-active' : ''}`}
          onClick={() => setScenesOpen((v) => !v)}
          aria-expanded={scenesOpen}
          title="Change visual scene"
        >
          <Sparkles size={14} />
          <span>{activeMeta.label}</span>
          <ChevronUp size={13} className={`chevron ${scenesOpen ? 'is-open' : ''}`} />
        </button>

        <div className="dock-divider" aria-hidden="true" />

        <div className="dock-group dock-actions">
          {audioSupported && (
            <button
              type="button"
              className={`dock-btn ${audioActive ? 'is-live' : ''}`}
              onClick={onToggleAudio}
              title={
                audioActive
                  ? 'Stop tab audio capture'
                  : 'React visuals to live tab audio (Chrome / Edge)'
              }
            >
              <Activity size={15} />
              <span className="dock-btn-label">{audioActive ? 'Live' : 'Audio'}</span>
            </button>
          )}

          {hasAlbumArt && (
            <button
              type="button"
              className={`dock-btn ${useAlbumPalette ? 'is-active' : ''}`}
              onClick={onToggleAlbumPalette}
              title={useAlbumPalette ? 'Match colors to album art (on)' : 'Use scene default colors'}
            >
              <Palette size={15} />
            </button>
          )}

          {extraButtons}

          <button
            type="button"
            className="dock-btn"
            onClick={onEnterZen}
            title="Clean screen — hide lyrics & UI (H)"
            aria-label="Hide all UI and lyrics"
          >
            <EyeOff size={15} />
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
