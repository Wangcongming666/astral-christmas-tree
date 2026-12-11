/**
 * Procedural Web Audio Christmas Music Box, Crystal Chimes & Firework Synth
 * Zero external audio assets required; includes live FFT energy analysis.
 */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

// Gentle festive celesta medley: Carol of the Bells + Jingle Bells + Silent Night motifs
const MELODY_SEQUENCE = [
  // Phrase 1: Sparkling Jingle Bells motif
  { n: 'E5', b: 'C3', d: 0.34 },
  { n: 'E5', b: null, d: 0.34 },
  { n: 'E5', b: 'G3', d: 0.68 },
  { n: 'E5', b: 'C3', d: 0.34 },
  { n: 'E5', b: null, d: 0.34 },
  { n: 'E5', b: 'G3', d: 0.68 },
  { n: 'E5', b: 'C3', d: 0.34 },
  { n: 'G5', b: null, d: 0.34 },
  { n: 'C5', b: 'E3', d: 0.48 },
  { n: 'D5', b: null, d: 0.2 },
  { n: 'E5', b: 'G3', d: 1.2 },

  // Phrase 2
  { n: 'F5', b: 'F3', d: 0.34 },
  { n: 'F5', b: null, d: 0.34 },
  { n: 'F5', b: 'C4', d: 0.48 },
  { n: 'F5', b: null, d: 0.2 },
  { n: 'F5', b: 'C3', d: 0.34 },
  { n: 'E5', b: null, d: 0.34 },
  { n: 'E5', b: 'G3', d: 0.34 },
  { n: 'E5', b: null, d: 0.34 },
  { n: 'E5', b: 'G3', d: 0.34 },
  { n: 'D5', b: null, d: 0.34 },
  { n: 'D5', b: 'D3', d: 0.34 },
  { n: 'E5', b: null, d: 0.34 },
  { n: 'D5', b: 'G3', d: 0.68 },
  { n: 'G5', b: 'G3', d: 0.72 },

  // Phrase 3: Dreamy Silent Night / Celestial Bridge
  { n: 'G5', b: 'C3', d: 0.62 },
  { n: 'A5', b: null, d: 0.24 },
  { n: 'G5', b: 'G3', d: 0.42 },
  { n: 'E5', b: 'C4', d: 1.1 },
  { n: 'G5', b: 'C3', d: 0.62 },
  { n: 'A5', b: null, d: 0.24 },
  { n: 'G5', b: 'G3', d: 0.42 },
  { n: 'E5', b: 'E3', d: 1.1 },
  { n: 'D6', b: 'G3', d: 0.75 },
  { n: 'D6', b: null, d: 0.38 },
  { n: 'B5', b: 'G3', d: 1.05 },
  { n: 'C6', b: 'C3', d: 0.75 },
  { n: 'C6', b: null, d: 0.38 },
  { n: 'G5', b: 'E3', d: 1.15 },

  // Phrase 4: Sparkling arpeggio resolution
  { n: 'A5', b: 'F3', d: 0.5 },
  { n: 'G5', b: null, d: 0.35 },
  { n: 'E5', b: 'C3', d: 0.5 },
  { n: 'D5', b: 'G3', d: 0.5 },
  { n: 'C5', b: 'C3', d: 0.45 },
  { n: 'E5', b: null, d: 0.35 },
  { n: 'G5', b: 'G3', d: 0.45 },
  { n: 'C6', b: 'C3', d: 1.4 },
];

const CHIME_SCALE = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6'];

export class ChristmasAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.freqData = null;
    this.reverbSend = null;
    this.isPlaying = false;
    this.stepIndex = 0;
    this.timerId = null;
    this.energy = 0;
    this.beatFlash = 0;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.52;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    // Subtle stereo delay / shimmer reverb for dreamy music box atmosphere
    const delayL = this.ctx.createDelay(1.0);
    const delayR = this.ctx.createDelay(1.0);
    delayL.delayTime.value = 0.24;
    delayR.delayTime.value = 0.36;

    const fbL = this.ctx.createGain();
    const fbR = this.ctx.createGain();
    fbL.gain.value = 0.32;
    fbR.gain.value = 0.28;

    const wetFilter = this.ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2900;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.38;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 1.0;

    this.reverbSend.connect(delayL);
    this.reverbSend.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);
    delayL.connect(wetFilter);
    delayR.connect(wetFilter);
    wetFilter.connect(wetGain);
    wetGain.connect(this.master);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    return true;
  }

  toggleMusic() {
    if (!this.ensureContext()) return false;
    if (this.isPlaying) {
      this.stopMusic();
      return false;
    }
    this.startMusic();
    return true;
  }

  startMusic() {
    if (!this.ensureContext()) return;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.scheduleNextNote();
  }

  stopMusic() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  scheduleNextNote() {
    if (!this.isPlaying) return;
    const step = MELODY_SEQUENCE[this.stepIndex % MELODY_SEQUENCE.length];
    this.stepIndex = (this.stepIndex + 1) % MELODY_SEQUENCE.length;

    const freq = NOTE_FREQ[step.n];
    if (freq) {
      this.playCelestaNote(freq, 0.24, 1.85);
      this.beatFlash = Math.min(1, this.beatFlash + 0.55);
    }
    if (step.b && NOTE_FREQ[step.b]) {
      this.playWarmPadNote(NOTE_FREQ[step.b], 0.12, step.d * 2.2 + 0.8);
    }

    this.timerId = setTimeout(() => this.scheduleNextNote(), step.d * 1000);
  }

  playCelestaNote(freq, volume = 0.22, duration = 1.6) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Fundamental crystal sine
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Bell overtone (triangle an octave + fifth subtly detuned)
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const osc3 = this.ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3.005, now);

    const gain1 = this.ctx.createGain();
    const gain2 = this.ctx.createGain();
    const gain3 = this.ctx.createGain();

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(volume * 0.28, now + 0.008);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.45);

    gain3.gain.setValueAtTime(0.0001, now);
    gain3.gain.linearRampToValueAtTime(volume * 0.1, now + 0.005);
    gain3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.22);

    osc1.connect(gain1);
    osc2.connect(gain2);
    osc3.connect(gain3);

    gain1.connect(this.master);
    gain2.connect(this.master);
    gain3.connect(this.master);
    gain1.connect(this.reverbSend);
    gain2.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration * 0.5 + 0.05);
    osc3.stop(now + duration * 0.25 + 0.05);
  }

  playWarmPadNote(freq, volume = 0.1, duration = 2.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    gain.connect(this.reverbSend);

    osc.start(now);
    osc.stop(now + duration + 0.06);
  }

  playInteractionChime(normalizedHeight = 0.5) {
    if (!this.ensureContext()) return;
    const idx = Math.min(
      CHIME_SCALE.length - 1,
      Math.max(0, Math.floor(normalizedHeight * CHIME_SCALE.length))
    );
    const freq = NOTE_FREQ[CHIME_SCALE[idx]];
    this.playCelestaNote(freq, 0.26, 2.0);
    // Subtle harmonic sparkle fifth
    setTimeout(() => {
      if (this.ctx) this.playCelestaNote(freq * 1.5, 0.12, 1.4);
    }, 65);
    this.beatFlash = Math.min(1, this.beatFlash + 0.7);
  }

  playWishChime() {
    if (!this.ensureContext()) return;
    const notes = ['C5', 'E5', 'G5', 'B5', 'C6', 'E6'];
    notes.forEach((n, i) => {
      setTimeout(() => {
        if (this.ctx) this.playCelestaNote(NOTE_FREQ[n], 0.18, 2.2);
      }, i * 75);
    });
    this.beatFlash = 1.0;
  }

  playFireworkBurst() {
    if (!this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // Soft resonant bass thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(135, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.28);

    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.28, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    thump.connect(thumpGain);
    thumpGain.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.35);

    // Filtered crackle noise burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.55);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 2.1);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1600 + Math.random() * 900, now);
    bandpass.Q.value = 1.2;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(this.master);
    noiseGain.connect(this.reverbSend);
    noise.start(now);

    this.beatFlash = Math.min(1, this.beatFlash + 0.65);
  }

  update(dt) {
    this.beatFlash = Math.max(0, this.beatFlash - dt * 1.9);
    if (this.analyser && this.freqData && this.ctx && this.ctx.state === 'running') {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      const len = Math.min(24, this.freqData.length);
      for (let i = 0; i < len; i++) {
        sum += this.freqData[i];
      }
      const target = Math.min(1, sum / (len * 185));
      this.energy += (target - this.energy) * Math.min(1, dt * 10);
    } else {
      this.energy *= 0.92;
    }
    return Math.min(1, this.energy * 0.85 + this.beatFlash * 0.45);
  }
}
