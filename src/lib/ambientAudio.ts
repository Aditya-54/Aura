/**
 * Procedural Web Audio synthesizer for calm ambient beds:
 * Rain, Cafe, Fireplace crackle, and nostalgic Vinyl dust.
 * Zero external MP3 dependencies — works offline and instantaneously.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private cafeGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private vinylGain: GainNode | null = null;
  private initialized = false;

  private ensureInit(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.initialized) {
      this.buildRainGraph(this.ctx);
      this.buildCafeGraph(this.ctx);
      this.buildFireGraph(this.ctx);
      this.buildVinylGraph(this.ctx);
      this.initialized = true;
    }
    return this.ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  private createBrownNoiseBuffer(ctx: AudioContext, seconds = 8): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 0.24;
      }
    }
    return buffer;
  }

  private createCrackleBuffer(ctx: AudioContext, density: number, softness: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const seconds = 6;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        let val = 0;
        if (Math.random() < density) {
          val = (Math.random() * 2 - 1) * (0.25 + Math.random() * 0.75);
        }
        prev = prev * softness + val * (1 - softness);
        data[i] = prev * 0.65;
      }
    }
    return buffer;
  }

  private buildRainGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.rainGain = master;

    const wash = ctx.createBufferSource();
    wash.buffer = this.createPinkNoiseBuffer(ctx, 6);
    wash.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2100;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;

    const washGain = ctx.createGain();
    washGain.gain.value = 0.65;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 420;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();

    wash.connect(hp);
    hp.connect(lp);
    lp.connect(washGain);
    washGain.connect(master);
    wash.start();

    const rumble = ctx.createBufferSource();
    rumble.buffer = this.createBrownNoiseBuffer(ctx, 8);
    rumble.loop = true;

    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'lowpass';
    rFilter.frequency.value = 420;

    const rGain = ctx.createGain();
    rGain.gain.value = 0.42;

    rumble.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(master);
    rumble.start();
  }

  private buildCafeGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.cafeGain = master;

    const bed = ctx.createBufferSource();
    bed.buffer = this.createBrownNoiseBuffer(ctx, 8);
    bed.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 380;
    band.Q.value = 0.65;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.85;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.16;
    lfo.connect(lfoGain);
    lfoGain.connect(bedGain.gain);
    lfo.start();

    bed.connect(band);
    band.connect(bedGain);
    bedGain.connect(master);
    bed.start();

    const shimmer = ctx.createBufferSource();
    shimmer.buffer = this.createPinkNoiseBuffer(ctx, 6);
    shimmer.loop = true;

    const midBand = ctx.createBiquadFilter();
    midBand.type = 'bandpass';
    midBand.frequency.value = 920;
    midBand.Q.value = 1.1;

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.18;

    const shimmerLfo = ctx.createOscillator();
    shimmerLfo.frequency.value = 0.23;
    const shimmerLfoGain = ctx.createGain();
    shimmerLfoGain.gain.value = 260;
    shimmerLfo.connect(shimmerLfoGain);
    shimmerLfoGain.connect(midBand.frequency);
    shimmerLfo.start();

    shimmer.connect(midBand);
    midBand.connect(shimmerGain);
    shimmerGain.connect(master);
    shimmer.start();
  }

  private buildFireGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.fireGain = master;

    // Warm roaring hearth low bed
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.createBrownNoiseBuffer(ctx, 8);
    rumble.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const rGain = ctx.createGain();
    rGain.gain.value = 0.72;
    rumble.connect(lp);
    lp.connect(rGain);
    rGain.connect(master);
    rumble.start();

    // Organic soft ember crackles
    const pops = ctx.createBufferSource();
    pops.buffer = this.createCrackleBuffer(ctx, 0.0014, 0.65);
    pops.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 950;
    const popGain = ctx.createGain();
    popGain.gain.value = 0.95;
    pops.connect(hp);
    hp.connect(popGain);
    popGain.connect(master);
    pops.start();
  }

  private buildVinylGraph(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.vinylGain = master;

    // Gentle analog needle hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.createPinkNoiseBuffer(ctx, 6);
    hiss.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2800;
    bp.Q.value = 0.7;
    const hGain = ctx.createGain();
    hGain.gain.value = 0.14;
    hiss.connect(bp);
    bp.connect(hGain);
    hGain.connect(master);
    hiss.start();

    // Nostalgic vinyl micro-pops
    const dust = ctx.createBufferSource();
    dust.buffer = this.createCrackleBuffer(ctx, 0.00055, 0.35);
    dust.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const dGain = ctx.createGain();
    dGain.gain.value = 0.62;
    dust.connect(hp);
    hp.connect(dGain);
    dGain.connect(master);
    dust.start();
  }

  private setNodeVolume(getNode: () => GainNode | null, volume: number, scale: number): void {
    const v = Math.max(0, Math.min(1, volume));
    if (v === 0 && !this.initialized) return;
    const ctx = this.ensureInit();
    const node = getNode();
    if (node) {
      node.gain.setTargetAtTime(v * scale, ctx.currentTime, 0.12);
    }
  }

  setRainVolume(volume: number): void {
    this.setNodeVolume(() => this.rainGain, volume, 0.9);
  }

  setCafeVolume(volume: number): void {
    this.setNodeVolume(() => this.cafeGain, volume, 0.85);
  }

  setFireVolume(volume: number): void {
    this.setNodeVolume(() => this.fireGain, volume, 0.92);
  }

  setVinylVolume(volume: number): void {
    this.setNodeVolume(() => this.vinylGain, volume, 0.78);
  }

  playGentleChime(): void {
    try {
      const ctx = this.ctx ?? new AudioContext();
      this.ctx = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0, now + idx * 0.16);
        gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.16 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 1.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 1.9);
      });
    } catch {
      // Audio playback blocked or unavailable
    }
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.rainGain = null;
      this.cafeGain = null;
      this.fireGain = null;
      this.vinylGain = null;
      this.initialized = false;
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();
