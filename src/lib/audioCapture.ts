import type { AudioEnhanceSettings, AudioMetrics, AudioPresetId } from '../types/aura';

const SPECTRUM_BARS = 48;
const WAVEFORM_POINTS = 64;
const ENERGY_HISTORY_LEN = 42;
const BEAT_COOLDOWN_MS = 230;

export const AUDIO_PRESETS: Record<
  AudioPresetId,
  { label: string; bassBoost: number; clarity: number; space3D: number }
> = {
  flat: { label: 'Flat', bassBoost: 0, clarity: 0, space3D: 0 },
  'deep-bass': { label: 'Deep Bass', bassBoost: 9.5, clarity: 2.5, space3D: 0.08 },
  'hd-clarity': { label: 'HD Clarity', bassBoost: 3.5, clarity: 7.5, space3D: 0.16 },
  goosebumps: { label: 'Goosebumps', bassBoost: 10.5, clarity: 5.5, space3D: 0.36 },
  'concert-hall': { label: 'Hall 3D', bassBoost: 8, clarity: 3.5, space3D: 0.62 },
};

export function isAudioCaptureSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  );
}

/**
 * Generates a silky stereo concert-hall impulse response buffer in memory
 * so 3D earphone space works offline with zero external files.
 */
function createHallImpulse(ctx: AudioContext, seconds = 2.1, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // Slight pre-delay so vocals stay crisp and never muddy
      const pre = i < rate * 0.014 ? 0 : 1;
      const white = Math.random() * 2 - 1;
      // Gentle lowpass warmth so reverb feels plush in earphones
      lp = lp * 0.58 + white * 0.42;
      data[i] = lp * env * pre * 0.6;
    }
  }
  return impulse;
}

export class TabAudioCapture {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array | null = null;
  private timeData: Uint8Array | null = null;
  private onEndedCallback: (() => void) | null = null;

  // Mastering DSP nodes for real-time HD earphone enhancement
  private subBassFilter: BiquadFilterNode | null = null;
  private kickFilter: BiquadFilterNode | null = null;
  private presenceFilter: BiquadFilterNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private orbitPhase = 0;
  private outputGain: GainNode | null = null;
  private enhanceSettings: AudioEnhanceSettings = {
    outputEnabled: false,
    preset: 'goosebumps',
    bassBoost: 10.5,
    clarity: 5.5,
    space3D: 0.36,
    orbit8D: false,
    orbitSpeed: 0.12,
    masterVolume: 0.92,
  };

  private smoothSubBass = 0;
  private smoothBass = 0;
  private smoothMid = 0;
  private smoothTreble = 0;
  private smoothEnergy = 0;
  private beatPulse = 0;
  private lastBeatTime = 0;
  private energyHistory: number[] = [];
  private beatTimestamps: number[] = [];
  private estimatedBpm = 0;

  private spectrum: number[] = new Array(SPECTRUM_BARS).fill(0);
  private waveform: number[] = new Array(WAVEFORM_POINTS).fill(0);

  get isActive(): boolean {
    return this.stream !== null && this.analyser !== null;
  }

  getLatestLevels(): { bass: number; mid: number; treble: number; beat: number; bpm: number } {
    return {
      bass: this.smoothBass,
      mid: this.smoothMid,
      treble: this.smoothTreble,
      beat: this.beatPulse,
      bpm: this.estimatedBpm,
    };
  }

  applyEnhanceSettings(settings: AudioEnhanceSettings): void {
    this.enhanceSettings = settings;
    if (!this.audioCtx) return;
    const t = this.audioCtx.currentTime;

    if (this.subBassFilter) {
      this.subBassFilter.gain.setTargetAtTime(settings.bassBoost, t, 0.06);
    }
    if (this.kickFilter) {
      // Tight punchy kick boost scaled proportionally to bassBoost
      this.kickFilter.gain.setTargetAtTime(settings.bassBoost * 0.36, t, 0.06);
    }
    if (this.presenceFilter) {
      // Subtle vocal presence lift scaled gently with clarity
      this.presenceFilter.gain.setTargetAtTime(settings.clarity * 0.35, t, 0.06);
    }
    if (this.airFilter) {
      this.airFilter.gain.setTargetAtTime(settings.clarity, t, 0.06);
    }
    if (this.dryGain && this.wetGain) {
      const wet = Math.max(0, Math.min(0.85, settings.space3D));
      this.dryGain.gain.setTargetAtTime(1 - wet * 0.32, t, 0.08);
      this.wetGain.gain.setTargetAtTime(wet * 0.68, t, 0.08);
    }
    if (this.outputGain) {
      const out = settings.outputEnabled ? Math.max(0, Math.min(1, settings.masterVolume)) : 0;
      this.outputGain.gain.setTargetAtTime(out, t, 0.05);
    }
    if (this.pannerNode && !settings.orbit8D) {
      this.pannerNode.pan.setTargetAtTime(0, t, 0.18);
    }
  }

  async start(onEnded?: () => void): Promise<{ ok: boolean; error?: string }> {
    if (!isAudioCaptureSupported()) {
      return { ok: false, error: 'Tab audio capture is not supported in this browser.' };
    }

    this.stop();
    this.onEndedCallback = onEnded ?? null;

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 1 },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
        } as MediaTrackConstraints,
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        return {
          ok: false,
          error: 'No audio track shared. Select a browser tab and enable "Share tab audio".',
        };
      }

      stream.getVideoTracks().forEach((track) => track.stop());

      audioTracks[0].addEventListener('ended', () => {
        this.stop();
        this.onEndedCallback?.();
      });

      const audioCtx = new AudioContext({ latencyHint: 'interactive' });
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(new MediaStream(audioTracks));

      // Analyser reads raw signal so visuals stay crisp regardless of mute/output toggle
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      // Build studio-style HD mastering chain for earphones
      const subBass = audioCtx.createBiquadFilter();
      subBass.type = 'lowshelf';
      subBass.frequency.value = 68;

      const kick = audioCtx.createBiquadFilter();
      kick.type = 'peaking';
      kick.frequency.value = 115;
      kick.Q.value = 1.1;

      const mudCut = audioCtx.createBiquadFilter();
      mudCut.type = 'peaking';
      mudCut.frequency.value = 340;
      mudCut.Q.value = 1.2;
      mudCut.gain.value = -1.6; // keeps heavy bass super clean & tight

      const presence = audioCtx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2800;
      presence.Q.value = 0.85;

      const air = audioCtx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 10200;

      // Parallel stereo hall reverb for goosebump depth in earphones
      const dryGain = audioCtx.createGain();
      const wetGain = audioCtx.createGain();
      const convolver = audioCtx.createConvolver();
      convolver.buffer = createHallImpulse(audioCtx, 2.0, 2.5);

      const reverbHp = audioCtx.createBiquadFilter();
      reverbHp.type = 'highpass';
      reverbHp.frequency.value = 180; // keep sub-bass dry & punchy!

      // Soft mastering compressor / limiter so heavy bass hits hard without clipping
      const limiter = audioCtx.createDynamicsCompressor();
      limiter.threshold.value = -8.5;
      limiter.knee.value = 18;
      limiter.ratio.value = 4.2;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.17;

      const panner = audioCtx.createStereoPanner();
      panner.pan.value = 0;

      const outputGain = audioCtx.createGain();
      outputGain.gain.value = 0;

      source.connect(subBass);
      subBass.connect(kick);
      kick.connect(mudCut);
      mudCut.connect(presence);
      presence.connect(air);

      // Dry path
      air.connect(dryGain);
      dryGain.connect(limiter);

      // 3D stereo hall wet path (sub-bass filtered out for crispness)
      air.connect(reverbHp);
      reverbHp.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(limiter);

      limiter.connect(panner);
      panner.connect(outputGain);
      outputGain.connect(audioCtx.destination);

      this.stream = stream;
      this.audioCtx = audioCtx;
      this.analyser = analyser;
      this.freqData = new Uint8Array(analyser.frequencyBinCount);
      this.timeData = new Uint8Array(analyser.fftSize);

      this.subBassFilter = subBass;
      this.kickFilter = kick;
      this.presenceFilter = presence;
      this.airFilter = air;
      this.dryGain = dryGain;
      this.wetGain = wetGain;
      this.pannerNode = panner;
      this.outputGain = outputGain;

      // Apply user's current preset/slider settings immediately
      this.applyEnhanceSettings(this.enhanceSettings);

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Capture cancelled.';
      if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('cancel')) {
        return { ok: false, error: 'Audio capture cancelled.' };
      }
      return { ok: false, error: msg };
    }
  }

  sample(
    timeSec: number,
    isPlayingFallback: boolean,
    intensity = 1,
    demoPulse = false
  ): AudioMetrics {
    const scale = Math.max(0.3, Math.min(2.0, intensity));

    if (!this.analyser || !this.freqData || !this.timeData) {
      const bpm = demoPulse ? 116 : isPlayingFallback ? 78 : 0;
      let isBeatFrame = false;
      let subBass: number;
      let bass: number;
      let mid: number;
      let treble: number;

      if (demoPulse) {
        const beatFreq = bpm / 60;
        const phase = (timeSec * beatFreq) % 1;
        const kick = Math.pow(Math.max(0, 1 - phase * 2.4), 2.4);
        if (phase < 0.06 && performance.now() - this.lastBeatTime > 380) {
          this.lastBeatTime = performance.now();
          this.beatPulse = 1;
          isBeatFrame = true;
        }
        this.beatPulse *= 0.91;
        subBass = Math.min(1, kick * 0.92 * scale);
        bass = Math.min(1, (kick * 0.75 + 0.16 * (0.5 + 0.5 * Math.sin(timeSec * 3.1))) * scale);
        mid = Math.min(1, (0.28 + 0.25 * (0.5 + 0.5 * Math.sin(timeSec * 4.4 + 1.1))) * scale);
        treble = Math.min(1, (0.18 + 0.24 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * beatFreq * Math.PI * 2 + 1.5), 3)) * scale);
      } else {
        this.beatPulse *= 0.9;
        const pace = isPlayingFallback ? 1.0 : 0.45;
        subBass = (Math.sin(timeSec * 1.15 * pace) * 0.5 + 0.5) * (isPlayingFallback ? 0.26 : 0.12);
        bass = (Math.sin(timeSec * 1.15 * pace) * 0.5 + 0.5) * (isPlayingFallback ? 0.34 : 0.16);
        mid = (Math.sin(timeSec * 0.72 * pace + 1.4) * 0.5 + 0.5) * (isPlayingFallback ? 0.26 : 0.12);
        treble = (Math.sin(timeSec * 1.9 * pace + 2.8) * 0.5 + 0.5) * (isPlayingFallback ? 0.18 : 0.09);
      }

      for (let i = 0; i < SPECTRUM_BARS; i++) {
        const n = i / (SPECTRUM_BARS - 1);
        const target =
          (1 - n * 0.55) * bass * 0.9 +
          Math.sin(n * Math.PI * 2 + timeSec * (demoPulse ? 4.2 : 1.1)) * (demoPulse ? 0.14 : 0.05) +
          n * treble * 0.75;
        const clamped = Math.max(0.02, Math.min(1, target));
        this.spectrum[i] += (clamped - this.spectrum[i]) * 0.22;
      }

      for (let i = 0; i < WAVEFORM_POINTS; i++) {
        const n = i / (WAVEFORM_POINTS - 1);
        this.waveform[i] =
          Math.sin(n * Math.PI * (demoPulse ? 6 : 4) + timeSec * (demoPulse ? 5.2 : 1.6)) *
          (0.12 + bass * 0.45) *
          Math.sin(n * Math.PI);
      }

      return {
        subBass,
        bass,
        mid,
        treble,
        energy: Math.min(1, bass * 0.48 + mid * 0.34 + treble * 0.18),
        beat: Math.min(1, this.beatPulse * scale),
        isBeatFrame,
        bpm: demoPulse ? bpm : 0,
        spectrum: this.spectrum,
        waveform: this.waveform,
        active: false,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData as Uint8Array<ArrayBuffer>);
    this.analyser.getByteTimeDomainData(this.timeData as Uint8Array<ArrayBuffer>);

    // Drive smooth 8D Orbit left-right panning in earphones when enabled
    if (this.pannerNode && this.audioCtx && this.enhanceSettings.orbit8D && this.enhanceSettings.outputEnabled) {
      this.orbitPhase += this.enhanceSettings.orbitSpeed * (Math.PI * 2) * (1 / 60);
      const pan = Math.sin(this.orbitPhase) * 0.78;
      this.pannerNode.pan.setTargetAtTime(pan, this.audioCtx.currentTime, 0.08);
    }

    const bins = this.freqData;
    const avg = (start: number, end: number) => {
      let sum = 0;
      const clampedEnd = Math.min(end, bins.length);
      const count = Math.max(1, clampedEnd - start);
      for (let i = start; i < clampedEnd; i++) sum += bins[i];
      return sum / (count * 255);
    };

    const rawSubBass = avg(1, 5);
    const rawBass = avg(1, 11);
    const rawMid = avg(12, 72);
    const rawTreble = avg(73, 210);
    const rawEnergy = rawBass * 0.52 + rawMid * 0.32 + rawTreble * 0.16;

    const kickEnergy = rawSubBass * 0.65 + rawBass * 0.35;
    this.energyHistory.push(kickEnergy);
    if (this.energyHistory.length > ENERGY_HISTORY_LEN) {
      this.energyHistory.shift();
    }

    const avgHist =
      this.energyHistory.reduce((acc, v) => acc + v, 0) / Math.max(1, this.energyHistory.length);
    const variance =
      this.energyHistory.reduce((acc, v) => acc + (v - avgHist) * (v - avgHist), 0) /
      Math.max(1, this.energyHistory.length);
    const stdDev = Math.sqrt(variance);
    const dynamicThreshold = Math.max(0.24, avgHist + Math.max(0.085, stdDev * 1.15));

    const nowMs = performance.now();
    let isBeatFrame = false;
    if (kickEnergy > dynamicThreshold && nowMs - this.lastBeatTime > BEAT_COOLDOWN_MS) {
      isBeatFrame = true;
      this.beatPulse = Math.min(1, 0.72 + (kickEnergy - dynamicThreshold) * 1.4);
      if (this.lastBeatTime > 0) {
        const dtMs = nowMs - this.lastBeatTime;
        if (dtMs > 280 && dtMs < 1300) {
          this.beatTimestamps.push(nowMs);
          if (this.beatTimestamps.length > 10) this.beatTimestamps.shift();
          if (this.beatTimestamps.length >= 3) {
            const spans: number[] = [];
            for (let i = 1; i < this.beatTimestamps.length; i++) {
              const s = this.beatTimestamps[i] - this.beatTimestamps[i - 1];
              if (s > 280 && s < 1300) spans.push(s);
            }
            if (spans.length >= 2) {
              const avgSpan = spans.reduce((a, b) => a + b, 0) / spans.length;
              let bpm = 60000 / avgSpan;
              while (bpm < 72) bpm *= 2;
              while (bpm > 180) bpm /= 2;
              this.estimatedBpm = Math.round(bpm);
            }
          }
        }
      }
      this.lastBeatTime = nowMs;
    } else {
      this.beatPulse *= 0.9;
    }

    const smooth = (curr: number, target: number, atk = 0.34, rel = 0.1) =>
      curr + (target - curr) * (target > curr ? atk : rel);

    this.smoothSubBass = smooth(this.smoothSubBass, Math.min(1, rawSubBass * 1.32 * scale), 0.42, 0.12);
    this.smoothBass = smooth(this.smoothBass, Math.min(1, rawBass * 1.28 * scale), 0.38, 0.11);
    this.smoothMid = smooth(this.smoothMid, Math.min(1, rawMid * 1.45 * scale), 0.3, 0.1);
    this.smoothTreble = smooth(this.smoothTreble, Math.min(1, rawTreble * 1.9 * scale), 0.32, 0.11);
    this.smoothEnergy = smooth(this.smoothEnergy, Math.min(1, rawEnergy * 1.35 * scale), 0.3, 0.09);

    const minBin = 1;
    const maxBin = Math.min(bins.length - 1, 280);
    for (let i = 0; i < SPECTRUM_BARS; i++) {
      const f0 = Math.floor(minBin * Math.pow(maxBin / minBin, i / SPECTRUM_BARS));
      const f1 = Math.max(f0 + 1, Math.floor(minBin * Math.pow(maxBin / minBin, (i + 1) / SPECTRUM_BARS)));
      let sum = 0;
      for (let b = f0; b < f1 && b < bins.length; b++) sum += bins[b];
      const norm = sum / (Math.max(1, f1 - f0) * 255);
      const tilt = 0.92 + (i / SPECTRUM_BARS) * 0.65;
      const val = Math.min(1, Math.pow(norm, 1.05) * tilt * scale);
      this.spectrum[i] = smooth(this.spectrum[i], val, 0.44, 0.14);
    }

    const td = this.timeData;
    const step = td.length / WAVEFORM_POINTS;
    for (let i = 0; i < WAVEFORM_POINTS; i++) {
      const idx = Math.floor(i * step);
      const raw = (td[idx] - 128) / 128;
      this.waveform[i] += (raw * scale - this.waveform[i]) * 0.45;
    }

    return {
      subBass: this.smoothSubBass,
      bass: this.smoothBass,
      mid: this.smoothMid,
      treble: this.smoothTreble,
      energy: this.smoothEnergy,
      beat: Math.min(1, this.beatPulse * Math.min(1.4, scale)),
      isBeatFrame,
      bpm: nowMs - this.lastBeatTime < 3500 ? this.estimatedBpm : 0,
      spectrum: this.spectrum,
      waveform: this.waveform,
      active: true,
    };
  }

  stop(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqData = null;
    this.timeData = null;
    this.subBassFilter = null;
    this.kickFilter = null;
    this.presenceFilter = null;
    this.airFilter = null;
    this.dryGain = null;
    this.wetGain = null;
    this.pannerNode = null;
    this.orbitPhase = 0;
    this.outputGain = null;
    this.smoothSubBass = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.smoothTreble = 0;
    this.smoothEnergy = 0;
    this.beatPulse = 0;
    this.lastBeatTime = 0;
    this.energyHistory = [];
    this.beatTimestamps = [];
    this.estimatedBpm = 0;
    this.spectrum.fill(0);
    this.waveform.fill(0);
  }
}
