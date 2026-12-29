/** Every sound is made on the spot: no files to download. */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private beat = 0; private nextAt = 0; on = true; private timer = 0; tense = false; playing = false;
  /** Sound is a bonus: if a phone refuses it, the game still plays. */
  start() { try { this.open(); } catch (e) { console.warn('no sound', e); this.c = null; } }
  private open() {
    if (this.c) { void this.c.resume(); return; }
    const c = (this.c = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)());
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(c.destination); this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(comp);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nextAt = c.currentTime + 0.1; this.timer = window.setInterval(() => this.clockwork(), 60);
  }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.setTargetAtTime(this.on ? 0.8 : 0, this.c.currentTime, 0.02); return this.on; }
  sleep(b: boolean) { if (this.c) void (b ? this.c.suspend() : this.c.resume()); }
  private env(v: number, at: number, a: number, d: number) { const g = this.c!.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + d); g.connect(this.out); return g; }
  private hiss(v: number, a: number, d: number, type: BiquadFilterType, f0: number, f1: number, q = 1, at = this.c!.currentTime) { const c = this.c!, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + a + d); s.connect(f).connect(this.env(v, at, a, d)); s.start(at, Math.random() * 0.8); s.stop(at + a + d + 0.05); }
  private tone(v: number, f0: number, f1: number, d: number, type: OscillatorType = 'sine', at = this.c!.currentTime) { const c = this.c!, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + d); o.connect(this.env(v, at, 0.003, d)); o.start(at); o.stop(at + d + 0.05); }
  private metal(v: number, f: number, d: number, at = this.c!.currentTime) { [1, 1.51, 2.27, 2.93, 4.11].forEach((k, i) => this.tone(v / (1 + i * 0.7), f * k, f * k * 0.995, d / (1 + i * 0.4), i % 2 ? 'triangle' : 'sine', at)); }
  private go() { return !!this.c && this.on && this.c.state === 'running'; }
  swing(heavy: boolean, metal: boolean) { if (!this.go()) return; this.hiss(heavy ? 0.26 : 0.17, 0.03, heavy ? 0.2 : 0.12, 'bandpass', heavy ? 700 : 1100, heavy ? 2600 : 3200, 1.2); if (metal) this.metal(0.012, 2300, 0.18); }
  hit(heavy: boolean, blade: boolean, cold: boolean) { if (!this.go()) return; this.tone(heavy ? 0.95 : 0.6, heavy ? 170 : 210, 42, heavy ? 0.26 : 0.15); this.hiss(heavy ? 0.6 : 0.38, 0.002, heavy ? 0.13 : 0.07, 'lowpass', 3400, 300); if (blade) this.metal(0.06, 640 + Math.random() * 160, 0.22); if (cold) { this.hiss(0.5, 0.01, 0.8, 'highpass', 5200, 1400); this.tone(0.7, 90, 28, 0.6); } }
  block(metal: boolean) { if (!this.go()) return; if (metal) { this.metal(0.11, 980 + Math.random() * 240, 0.34); this.hiss(0.14, 0.001, 0.05, 'highpass', 5000, 3000); } else { this.tone(0.45, 150, 70, 0.1); this.hiss(0.2, 0.002, 0.06, 'lowpass', 1500, 400); } }
  crush() { if (!this.go()) return; this.metal(0.16, 420, 0.7); this.tone(0.8, 120, 36, 0.4); this.hiss(0.4, 0.01, 0.4, 'highpass', 2000, 900); }
  broken() { if (!this.go()) return; const t = this.c!.currentTime; for (let i = 0; i < 9; i++) this.metal(0.05, 700 + Math.random() * 2200, 0.16, t + 0.03 + i * 0.05 + Math.random() * 0.03); this.hiss(0.4, 0.01, 0.5, 'highpass', 3000, 1200); }
  mend() { if (!this.go()) return; const t = this.c!.currentTime; for (let i = 0; i < 5; i++) this.metal(0.05, 600 + i * 190, 0.1, t + i * 0.055); }
  steam(big = true) { if (!this.go()) return; if (!big) { this.hiss(0.34, 0.02, 0.32, 'bandpass', 1800, 5200, 0.8); this.metal(0.05, 760, 0.2); return; } this.hiss(0.55, 0.05, 0.75, 'bandpass', 1300, 6500, 0.7); this.tone(0.4, 60, 190, 0.5, 'triangle'); }
  half() { if (!this.go()) return; this.tone(0.1, 660, 664, 0.25, 'triangle'); }
  geyser() { if (!this.go()) return; this.hiss(0.7, 0.01, 0.6, 'bandpass', 700, 4200, 0.6); this.tone(0.8, 120, 40, 0.3); }
  full() { if (!this.go()) return; const t = this.c!.currentTime; this.tone(0.16, 880, 885, 0.3, 'triangle', t); this.tone(0.16, 1318, 1322, 0.5, 'triangle', t + 0.1); this.hiss(0.16, 0.05, 0.5, 'highpass', 4000, 7000); }
  shoot(cold: boolean, shot = false) { if (!this.go()) return; if (shot) { this.hiss(0.9, 0.001, 0.22, 'lowpass', 5200, 400); this.tone(0.9, 150, 38, 0.2); this.metal(0.05, 520, 0.25); return; } this.tone(0.5, 320, 70, 0.12, 'triangle'); this.hiss(0.4, 0.002, 0.1, 'highpass', 1800, 4200); this.metal(0.05, 880, 0.2); if (cold) { this.hiss(0.5, 0.01, 0.6, 'bandpass', 5200, 900); this.tone(0.6, 160, 34, 0.5); } }
  loaded() { if (!this.go()) return; const t = this.c!.currentTime; this.metal(0.06, 1250, 0.07, t); this.metal(0.08, 1700, 0.1, t + 0.07); }
  quake() { if (!this.go()) return; this.tone(1, 84, 24, 0.55); this.hiss(0.5, 0.004, 0.35, 'lowpass', 900, 90); this.metal(0.05, 260, 0.6); }
  shrug() { if (!this.go()) return; this.metal(0.15, 340, 0.4); this.tone(0.4, 130, 80, 0.12); }
  thud(h: number) { if (!this.go()) return; this.tone(Math.min(0.9, 0.3 + h * 0.05), 95, 34, 0.24); this.hiss(0.25, 0.003, 0.12, 'lowpass', 700, 140); }
  step() { if (!this.go()) return; this.hiss(0.05, 0.002, 0.04, 'lowpass', 900, 300); }
  dash() { if (!this.go()) return; this.hiss(0.22, 0.02, 0.2, 'bandpass', 500, 1900, 0.8); }
  bell(big = false) { if (!this.go()) return; const f = big ? 104 : 156; [1, 2, 2.4, 3, 4.2, 5.4].forEach((k, i) => this.tone((big ? 0.4 : 0.24) / (1 + i), f * k, f * k * 0.998, (big ? 3.4 : 1.7) / (1 + i * 0.3))); }
  click() { if (!this.go()) return; this.metal(0.05, 1500, 0.06); }
  /** The room itself: gears ticking in a pattern, low pistons, faster when time is short. */
  private clockwork() {
    const c = this.c!; if (c.state !== 'running') { this.nextAt = c.currentTime + 0.1; return; }
    while (this.nextAt < c.currentTime + 0.14) {
      const at = Math.max(this.nextAt, c.currentTime), b = this.beat++ % 16, q = this.playing ? 1 : 0.45, step = this.tense ? 0.1 : 0.125;
      if (this.on) {
        if (b % 2 === 0) this.metal(0.012 * q, b % 4 ? 2500 : 3300, 0.03, at);
        if (this.playing) {
          if (b === 0 || b === 6 || b === 10) this.tone(0.34, 78, 38, 0.16, 'sine', at);
          if (b === 4 || b === 12) { this.hiss(0.1, 0.004, 0.09, 'highpass', 3600, 2200, 1, at); this.metal(0.018, 520, 0.09, at); }
          if (b === 7 || b === 14 || b === 15) this.metal(0.012, 1450, 0.05, at);
          const bar = Math.floor(this.beat / 16) % 4, root = [55, 55, 65.4, 49][bar]; if (b === 0 || b === 3 || b === 8 || b === 11) this.tone(0.12, root, root, 0.2, 'sawtooth', at);
        }
      }
      this.nextAt += step;
    }
  }
}
