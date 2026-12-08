/**
 * Procedural Web Audio API Sound Synthesizer for the Toyota Land Cruiser 200 5.7L V8.
 * Note: Uses 100% real-time Web Audio oscillator/filter synthesis (no external audio sample assets).
 * Safely no-ops in headless Node environments or before first user gesture.
 */
export class VehicleAudioEngine {
  constructor() {
    this._ctx = null;
    this._started = false;
    this._muted = false;

    this._masterGain = null;
    this._v8Gain = null;
    this._v8OscA = null;
    this._v8OscB = null;
    this._v8SubOsc = null;
    this._v8Filter = null;

    this._hornGain = null;
    this._hornOscA = null;
    this._hornOscB = null;
    this._hornActive = false;

    this._skidGain = null;
    this._skidFilter = null;
    this._lastCueTimes = new Map();
  }

  _canPlayCue(key, minIntervalMs = 220) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this._lastCueTimes.get(key) ?? 0;
    if (now - prev < minIntervalMs) return false;
    this._lastCueTimes.set(key, now);
    return true;
  }

  _ensureContext() {
    if (this._started || this._muted) return this._started;
    const AudioCtx = typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext);
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      this._ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.24;
      master.connect(ctx.destination);
      this._masterGain = master;

      // Dual-bank 3UR-FE V8 Synthesis (sawtooth + triangle waves shaped by dynamic lowpass)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 2.2;

      const v8Gain = ctx.createGain();
      v8Gain.gain.value = 0;

      const oscA = ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 42;

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 84;

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 21;

      oscA.connect(filter);
      oscB.connect(filter);
      subOsc.connect(filter);
      filter.connect(v8Gain);
      v8Gain.connect(master);

      oscA.start();
      oscB.start();
      subOsc.start();

      this._v8Filter = filter;
      this._v8Gain = v8Gain;
      this._v8OscA = oscA;
      this._v8OscB = oscB;
      this._v8SubOsc = subOsc;

      // Dual-tone Japanese luxury SUV Horn (400 Hz + 500 Hz)
      const hornGain = ctx.createGain();
      hornGain.gain.value = 0;
      const hA = ctx.createOscillator();
      const hB = ctx.createOscillator();
      hA.type = 'sawtooth';
      hB.type = 'sawtooth';
      hA.frequency.value = 400;
      hB.frequency.value = 500;
      const hFilter = ctx.createBiquadFilter();
      hFilter.type = 'lowpass';
      hFilter.frequency.value = 1350;
      hA.connect(hFilter);
      hB.connect(hFilter);
      hFilter.connect(hornGain);
      hornGain.connect(master);
      hA.start();
      hB.start();
      this._hornGain = hornGain;
      this._hornOscA = hA;
      this._hornOscB = hB;

      // Tire Scrub / Gravel Noise Buffer
      const len = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const sFilter = ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.value = 950;
      sFilter.Q.value = 1.8;
      const sGain = ctx.createGain();
      sGain.gain.value = 0;
      noise.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(master);
      noise.start();
      this._skidFilter = sFilter;
      this._skidGain = sGain;

      this._started = true;
      return true;
    } catch {
      return false;
    }
  }

  setHorn(active) {
    this._hornActive = Boolean(active);
    if (this._hornActive) this._ensureContext();
  }

  playDoorLatch(opening = true) {
    if (!this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const g = this._ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(opening ? 140 : 95, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this._masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }

  playLockChime(locked = true) {
    if (!this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const chirps = locked ? [0] : [0, 0.14];
      for (const offset of chirps) {
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(locked ? 2150 : 2580, now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.14, now + offset + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
        osc.connect(g);
        g.connect(this._masterGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.085);
      }
    } catch {}
  }

  playGearShift() {
    if (!this._canPlayCue('gear', 140) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const g = this._ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(this._masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {}
  }

  playStarterFault() {
    if (!this._canPlayCue('fault', 300) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      for (const dt of [0, 0.14]) {
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now + dt);
        osc.frequency.linearRampToValueAtTime(110, now + dt + 0.09);
        g.gain.setValueAtTime(0.12, now + dt);
        g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.10);
        osc.connect(g);
        g.connect(this._masterGain);
        osc.start(now + dt);
        osc.stop(now + dt + 0.11);
      }
    } catch {}
  }

  playDoorSlide(opening = true) {
    if (!this._canPlayCue('storeDoor', 380) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const g = this._ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(opening ? 320 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(opening ? 520 : 260, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(this._masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {}
  }

  playDoorbellChime() {
    if (!this._canPlayCue('doorbell', 650) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const notes = [
        { f: 784, t: 0, d: 0.24 },
        { f: 659.25, t: 0.20, d: 0.36 }
      ];
      for (const n of notes) {
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        g.gain.setValueAtTime(0.001, now + n.t);
        g.gain.linearRampToValueAtTime(0.18, now + n.t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(g);
        g.connect(this._masterGain);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      }
    } catch {}
  }

  playGateMotor(opening = true) {
    if (!this._canPlayCue('gateMotor', 450) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const filter = this._ctx.createBiquadFilter();
      const g = this._ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(opening ? 68 : 82, now);
      osc.frequency.linearRampToValueAtTime(opening ? 88 : 62, now + 0.45);
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this._masterGain);
      osc.start(now);
      osc.stop(now + 0.50);
    } catch {}
  }

  playAccessBeep(granted = true) {
    if (!this._canPlayCue('accessBeep', 160) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      const tones = granted ? [880, 1174.66] : [260, 210];
      tones.forEach((freq, idx) => {
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = granted ? 'sine' : 'square';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        g.gain.setValueAtTime(0.12, now + idx * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.10);
        osc.connect(g);
        g.connect(this._masterGain);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.11);
      });
    } catch {}
  }

  playPurchaseChime() {
    if (!this._canPlayCue('purchase', 180) || !this._ensureContext() || !this._ctx) return;
    try {
      const now = this._ctx.currentTime;
      [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        g.gain.setValueAtTime(0.13, now + idx * 0.065);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.14);
        osc.connect(g);
        g.connect(this._masterGain);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.15);
      });
    } catch {}
  }

  update(dt, vehicle, physics, isPlayerInside = false) {
    const eng = vehicle.powertrain.engine;
    if (isPlayerInside && eng.state !== 'off') {
      this._ensureContext();
    }
    if (!this._started || !this._ctx) return;

    const now = this._ctx.currentTime;
    const isRunning = eng.state === 'running' || eng.state === 'cranking';

    if (isRunning && eng.rpm > 30) {
      // V8 4-stroke firing frequency: 4 firings per revolution -> rpm * 4 / 60
      const firingHz = Math.max(24, (eng.rpm * 4) / 60);
      this._v8OscA.frequency.setTargetAtTime(firingHz, now, 0.04);
      this._v8OscB.frequency.setTargetAtTime(firingHz * 0.5, now, 0.04);
      this._v8SubOsc.frequency.setTargetAtTime(firingHz * 0.25, now, 0.04);

      const load = eng.throttle;
      const cutoff = 160 + (eng.rpm / 6000) * 620 + load * 480;
      this._v8Filter.frequency.setTargetAtTime(cutoff, now, 0.05);

      const vol = (isPlayerInside ? 0.22 : 0.09) + load * 0.16 + (eng.state === 'cranking' ? 0.10 : 0);
      this._v8Gain.gain.setTargetAtTime(vol, now, 0.05);
    } else {
      this._v8Gain.gain.setTargetAtTime(0, now, 0.08);
    }

    // Horn
    this._hornGain.gain.setTargetAtTime(this._hornActive ? 0.26 : 0, now, 0.02);

    // Tire squeal / gravel noise on high slip
    const slips = physics.state.wheelSlips;
    const maxSlip = Math.max(slips.FL, slips.FR, slips.RL, slips.RR);
    const speed = Math.abs(physics.state.speedMps);
    const skidAmt = speed > 2.2 && maxSlip > 0.28 ? Math.min(0.18, (maxSlip - 0.28) * 0.35) : 0;
    this._skidGain.gain.setTargetAtTime(skidAmt, now, 0.04);
  }

  dispose() {
    if (this._ctx) {
      try { this._ctx.close(); } catch {}
      this._ctx = null;
    }
    this._started = false;
  }
}
