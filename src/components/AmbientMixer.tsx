import { CloudRain, Coffee, Disc3, Flame, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ambientAudio } from '../lib/ambientAudio';

interface AmbientMixerProps {
  onClose: () => void;
}

interface ChannelRowProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  defaultOn: number;
  onChange: (v: number) => void;
}

function ChannelRow({ icon, label, value, defaultOn, onChange }: ChannelRowProps) {
  return (
    <div className="mixer-row">
      <div className="mixer-label">
        {icon}
        <span>{label}</span>
        <span className="mixer-pct">{Math.round(value * 100)}%</span>
        <button
          type="button"
          className="mixer-mute"
          onClick={() => onChange(value > 0 ? 0 : defaultOn)}
          title={value > 0 ? `Mute ${label.toLowerCase()}` : `Enable ${label.toLowerCase()}`}
          aria-label={value > 0 ? `Mute ${label.toLowerCase()}` : `Enable ${label.toLowerCase()}`}
        >
          {value > 0 ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>
      </div>
      <input
        type="range"
        className="aura-range"
        min={0}
        max={1}
        step={0.02}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${label} volume`}
      />
    </div>
  );
}

export function AmbientMixer({ onClose }: AmbientMixerProps) {
  const [rain, setRain] = useState(() => Number(localStorage.getItem('aura.ambient.rain') || '0'));
  const [cafe, setCafe] = useState(() => Number(localStorage.getItem('aura.ambient.cafe') || '0'));
  const [fire, setFire] = useState(() => Number(localStorage.getItem('aura.ambient.fire') || '0'));
  const [vinyl, setVinyl] = useState(() => Number(localStorage.getItem('aura.ambient.vinyl') || '0'));

  useEffect(() => {
    localStorage.setItem('aura.ambient.rain', String(rain));
    ambientAudio.setRainVolume(rain);
  }, [rain]);

  useEffect(() => {
    localStorage.setItem('aura.ambient.cafe', String(cafe));
    ambientAudio.setCafeVolume(cafe);
  }, [cafe]);

  useEffect(() => {
    localStorage.setItem('aura.ambient.fire', String(fire));
    ambientAudio.setFireVolume(fire);
  }, [fire]);

  useEffect(() => {
    localStorage.setItem('aura.ambient.vinyl', String(vinyl));
    ambientAudio.setVinylVolume(vinyl);
  }, [vinyl]);

  return (
    <section className="tool-card">
      <div className="tool-card-head">
        <div className="panel-title-group">
          <Volume2 size={14} className="panel-accent-icon" />
          <span>Ambient sounds</span>
        </div>
        <button type="button" className="icon-close" onClick={onClose} aria-label="Close ambient mixer">
          <X size={14} />
        </button>
      </div>

      <ChannelRow icon={<CloudRain size={15} />} label="Rain" value={rain} defaultOn={0.45} onChange={setRain} />
      <ChannelRow icon={<Coffee size={15} />} label="Cafe" value={cafe} defaultOn={0.4} onChange={setCafe} />
      <ChannelRow icon={<Flame size={15} />} label="Fireplace" value={fire} defaultOn={0.42} onChange={setFire} />
      <ChannelRow icon={<Disc3 size={15} />} label="Vinyl" value={vinyl} defaultOn={0.34} onChange={setVinyl} />

      <p className="panel-note">
        Synthesized live in Web Audio — zero streaming or downloads.
      </p>
    </section>
  );
}
