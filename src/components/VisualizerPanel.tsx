import { Activity, Disc, Headphones, Radio, Sparkles, Waves, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AUDIO_PRESETS, type TabAudioCapture } from '../lib/audioCapture';
import type {
  AudioEnhanceSettings,
  AudioPresetId,
  VisualizerOverlayMode,
  VisualizerSettings,
} from '../types/aura';

interface VisualizerPanelProps {
  settings: VisualizerSettings;
  onChange: (next: VisualizerSettings) => void;
  audioEnhance: AudioEnhanceSettings;
  onChangeAudioEnhance: (next: AudioEnhanceSettings) => void;
  audioSupported: boolean;
  audioActive: boolean;
  onToggleAudio: () => void;
  demoPulse: boolean;
  onToggleDemoPulse: () => void;
  audioCapture: TabAudioCapture;
  onClose: () => void;
}

const OVERLAY_OPTIONS: { id: VisualizerOverlayMode; label: string; icon: React.ReactNode }[] = [
  { id: 'off', label: 'Off', icon: <Sparkles size={13} /> },
  { id: 'halo', label: 'Halo', icon: <Disc size={13} /> },
  { id: 'bars', label: 'Bars', icon: <Activity size={13} /> },
  { id: 'wave', label: 'Wave', icon: <Waves size={13} /> },
];

const PRESET_ORDER: AudioPresetId[] = ['flat', 'deep-bass', 'hd-clarity', 'goosebumps', 'concert-hall'];

export function VisualizerPanel({
  settings,
  onChange,
  audioEnhance,
  onChangeAudioEnhance,
  audioSupported,
  audioActive,
  onToggleAudio,
  demoPulse,
  onToggleDemoPulse,
  audioCapture,
  onClose,
}: VisualizerPanelProps) {
  const [meters, setMeters] = useState({ bass: 0, mid: 0, treble: 0, beat: 0, bpm: 0 });

  useEffect(() => {
    const id = window.setInterval(() => {
      setMeters(audioCapture.getLatestLevels());
    }, 80);
    return () => window.clearInterval(id);
  }, [audioCapture]);

  const applyPreset = (preset: AudioPresetId) => {
    const p = AUDIO_PRESETS[preset];
    onChangeAudioEnhance({
      ...audioEnhance,
      preset,
      bassBoost: p.bassBoost,
      clarity: p.clarity,
      space3D: p.space3D,
    });
  };

  return (
    <section className="tool-card fx-card" aria-label="Beat visualizer and earphone enhancer">
      <div className="tool-card-head">
        <div className="panel-title-group">
          <Radio size={14} className="panel-accent-icon" />
          <span>Beat &amp; HD Audio FX</span>
        </div>
        <div className="tool-head-actions">
          {meters.bpm > 0 && <span className="bpm-badge">{meters.bpm} BPM</span>}
          <button type="button" className="icon-close" onClick={onClose} aria-label="Close FX panel">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Live audio meters */}
      <div className="meter-grid" aria-hidden="true">
        <div className="meter-col">
          <div className="meter-track">
            <div className="meter-fill is-bass" style={{ height: `${Math.round(meters.bass * 100)}%` }} />
          </div>
          <span>Bass</span>
        </div>
        <div className="meter-col">
          <div className="meter-track">
            <div className="meter-fill is-mid" style={{ height: `${Math.round(meters.mid * 100)}%` }} />
          </div>
          <span>Mid</span>
        </div>
        <div className="meter-col">
          <div className="meter-track">
            <div className="meter-fill is-treble" style={{ height: `${Math.round(meters.treble * 100)}%` }} />
          </div>
          <span>High</span>
        </div>
        <div className="meter-col">
          <div className="meter-track">
            <div className="meter-fill is-beat" style={{ height: `${Math.round(meters.beat * 100)}%` }} />
          </div>
          <span>Beat</span>
        </div>
      </div>

      {/* Visual overlay selector */}
      <div className="fx-section">
        <span className="field-label">Screen overlay</span>
        <div className="overlay-grid">
          {OVERLAY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`overlay-chip ${settings.overlay === opt.id ? 'is-active' : ''}`}
              onClick={() => onChange({ ...settings, overlay: opt.id })}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mixer-row">
        <div className="mixer-label">
          <span>Visual reactivity</span>
          <span className="mixer-pct">{Math.round(settings.intensity * 100)}%</span>
        </div>
        <input
          type="range"
          className="aura-range"
          min={0.3}
          max={1.8}
          step={0.05}
          value={settings.intensity}
          onChange={(e) => onChange({ ...settings, intensity: Number(e.target.value) })}
          aria-label="Visualizer reactivity intensity"
        />
      </div>

      <div className="fx-toggles">
        <button
          type="button"
          className={`fx-toggle-btn ${settings.beatRipples ? 'is-on' : ''}`}
          onClick={() => onChange({ ...settings, beatRipples: !settings.beatRipples })}
        >
          Beat ripples
        </button>
        <button
          type="button"
          className={`fx-toggle-btn ${settings.goosebumpMode ? 'is-on' : ''}`}
          onClick={() => onChange({ ...settings, goosebumpMode: !settings.goosebumpMode })}
        >
          Goosebump FX
        </button>
      </div>

      {/* HD Earphone Bass & Spatial Enhancer */}
      {audioSupported && (
        <div className="hd-audio-box">
          <div className="hd-head">
            <div className="panel-title-group">
              <Headphones size={13} className="panel-accent-icon" />
              <span>Earphone HD Enhancer</span>
            </div>
            <button
              type="button"
              className={`hd-power ${audioEnhance.outputEnabled ? 'is-on' : ''}`}
              onClick={() =>
                onChangeAudioEnhance({ ...audioEnhance, outputEnabled: !audioEnhance.outputEnabled })
              }
            >
              {audioEnhance.outputEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="preset-row">
            {PRESET_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`preset-chip ${audioEnhance.preset === id ? 'is-active' : ''}`}
                onClick={() => applyPreset(id)}
              >
                {AUDIO_PRESETS[id].label}
              </button>
            ))}
          </div>

          <div className="mixer-row">
            <div className="mixer-label">
              <span>Sub-bass punch</span>
              <span className="mixer-pct">+{audioEnhance.bassBoost.toFixed(1)} dB</span>
            </div>
            <input
              type="range"
              className="aura-range"
              min={0}
              max={14}
              step={0.5}
              value={audioEnhance.bassBoost}
              onChange={(e) =>
                onChangeAudioEnhance({ ...audioEnhance, bassBoost: Number(e.target.value) })
              }
              aria-label="Sub-bass boost"
            />
          </div>

          <div className="mixer-row">
            <div className="mixer-label">
              <span>HD vocal clarity</span>
              <span className="mixer-pct">+{audioEnhance.clarity.toFixed(1)} dB</span>
            </div>
            <input
              type="range"
              className="aura-range"
              min={0}
              max={10}
              step={0.5}
              value={audioEnhance.clarity}
              onChange={(e) =>
                onChangeAudioEnhance({ ...audioEnhance, clarity: Number(e.target.value) })
              }
              aria-label="HD clarity boost"
            />
          </div>

          <div className="mixer-row">
            <div className="mixer-label">
              <span>3D earphone space</span>
              <span className="mixer-pct">{Math.round(audioEnhance.space3D * 100)}%</span>
            </div>
            <input
              type="range"
              className="aura-range"
              min={0}
              max={0.8}
              step={0.02}
              value={audioEnhance.space3D}
              onChange={(e) =>
                onChangeAudioEnhance({ ...audioEnhance, space3D: Number(e.target.value) })
              }
              aria-label="3D spatial reverb width"
            />
          </div>

          <div className="fx-toggles">
            <button
              type="button"
              className={`fx-toggle-btn full-w ${audioEnhance.orbit8D ? 'is-on' : ''}`}
              onClick={() =>
                onChangeAudioEnhance({ ...audioEnhance, orbit8D: !audioEnhance.orbit8D })
              }
            >
              {audioEnhance.orbit8D ? '8D Orbit Auto-Pan: ON' : '8D Orbit Auto-Pan (L ↔ R)'}
            </button>
          </div>

          {audioEnhance.orbit8D && (
            <div className="mixer-row">
              <div className="mixer-label">
                <span>Orbit speed</span>
                <span className="mixer-pct">{audioEnhance.orbitSpeed.toFixed(2)} Hz</span>
              </div>
              <input
                type="range"
                className="aura-range"
                min={0.05}
                max={0.32}
                step={0.01}
                value={audioEnhance.orbitSpeed}
                onChange={(e) =>
                  onChangeAudioEnhance({ ...audioEnhance, orbitSpeed: Number(e.target.value) })
                }
                aria-label="8D orbit pan speed"
              />
            </div>
          )}

          {audioEnhance.outputEnabled && (
            <p className="hd-tip">
              Right-click your Spotify tab → <strong>Mute site</strong> so you only hear Aura’s clean HD bass output (no echo).
            </p>
          )}
        </div>
      )}

      {/* Source quick buttons */}
      <div className="fx-actions">
        {audioSupported && (
          <button
            type="button"
            className={`primary-btn ${audioActive ? 'is-live-outline' : ''}`}
            onClick={onToggleAudio}
          >
            {audioActive ? 'Stop Tab Audio' : 'Capture Spotify Tab Audio'}
          </button>
        )}
        {!audioActive && (
          <button
            type="button"
            className={`fx-toggle-btn full-w ${demoPulse ? 'is-on' : ''}`}
            onClick={onToggleDemoPulse}
          >
            {demoPulse ? 'Demo beat pulse: ON' : 'Preview demo beat pulse'}
          </button>
        )}
      </div>
    </section>
  );
}
