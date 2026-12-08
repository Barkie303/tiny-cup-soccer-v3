// Tiny WebAudio synth: whistle peeps, boot thumps and a goal roar.
// No audio files anywhere — every sound is built from oscillators
// and filtered noise at the moment it is needed.

export class WhistleBox {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  wake() {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      this.ctx = new AudioCtor();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, seconds, type, gainValue, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(gainValue || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }
  noiseBurst(seconds, gainValue, filterFreq) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue || 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter).connect(gain).connect(this.ctx.destination);
    source.start(now);
  }

  whistle(longBlast) {
    this.tone(2350, longBlast ? 0.55 : 0.16, 'square', 0.045, 2100);
  }

  bootKick(power) {
    this.tone(120 + power * 60, 0.12, 'sine', 0.16, 55);
    this.noiseBurst(0.06, 0.05, 500);
  }

  goalRoar() {
    this.noiseBurst(1.4, 0.22, 1100);
    this.tone(392, 0.5, 'triangle', 0.09);
    this.tone(523, 0.6, 'triangle', 0.09);
    this.tone(659, 0.9, 'triangle', 0.1);
  }

  pickupChime() {
    this.tone(880, 0.12, 'sine', 0.08, 1320);
  }

  postClang() {
    this.tone(1480, 0.35, 'triangle', 0.1, 900);
  }
}

