// audio.js — tiny synthesized sound effects. No audio files, no network:
// every sound is a few WebAudio oscillators shaped by an envelope.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  // Browsers only start audio after a user gesture; call this on any input.
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq, { at = 0, dur = 0.18, type = "sine", gain = 0.16, slide = 0 } = {}) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // A bright two-note chime; pitch climbs with the player's streak.
  found(streak) {
    const base = 660 * Math.pow(2, Math.min(streak, 8) / 12);
    this.tone(base, { dur: 0.16, type: "triangle", gain: 0.2 });
    this.tone(base * 1.5, { at: 0.07, dur: 0.24, type: "triangle", gain: 0.18 });
    this.tone(base * 2, { at: 0.14, dur: 0.3, gain: 0.08 });
  }

  wrong() {
    this.tone(170, { dur: 0.22, type: "square", gain: 0.07, slide: -70 });
    this.tone(120, { at: 0.05, dur: 0.26, type: "triangle", gain: 0.12, slide: -40 });
  }

  hint() {
    this.tone(1180, { dur: 0.35, gain: 0.07, slide: 420 });
    this.tone(1560, { at: 0.12, dur: 0.4, gain: 0.05, slide: 300 });
  }

  tick() {
    this.tone(980, { dur: 0.06, type: "square", gain: 0.035 });
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      this.tone(freq, { at: i * 0.11, dur: 0.42, type: "triangle", gain: 0.17 });
      this.tone(freq / 2, { at: i * 0.11, dur: 0.42, gain: 0.06 });
    });
  }

  lose() {
    [392, 330, 262].forEach((freq, i) => {
      this.tone(freq, { at: i * 0.16, dur: 0.34, type: "triangle", gain: 0.13 });
    });
  }

  click() {
    this.tone(840, { dur: 0.07, type: "triangle", gain: 0.08 });
  }
}
