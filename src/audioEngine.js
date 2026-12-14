// Minimalist Architectural Acoustic Engine:
// - 2 restrained ambient architectural soundscapes (felt piano & bowed cello harmonics)
// - Drag-and-drop MP3/WAV/OGG/M4A playback
// - Real-time multi-band FFT extraction for subtle physical louver/roof/light motion

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.masterGain = null;
    this.freqData = null;

    this.mode = 'demo'; // 'demo' | 'file'
    this.trackId = 'stillness';
    this.isPlaying = false;
    this.duration = 64;
    this.currentTime = 0;

    this._schedulerTimer = null;
    this._nextStepTime = 0;
    this._stepIndex = 0;
    this._trackStartCtxTime = 0;
    this._pausedOffset = 0;

    this.audioEl = null;
    this.mediaElSource = null;
    this.currentFile = null;
    this.currentFileUrl = null;

    this.features = { sub: 0, bass: 0, mid: 0, high: 0, energy: 0 };
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.86;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  selectSoundscape(id, autoPlay = true) {
    this.stopAll();
    this.mode = 'demo';
    this.trackId = id;
    this._pausedOffset = 0;
    this.currentTime = 0;
    this.duration = 64;
    if (autoPlay) this.play();
  }

  play() {
    this.ensureContext();
    if (this.mode === 'file' && this.audioEl) {
      this.audioEl.play();
      this.isPlaying = true;
      return;
    }
    if (this.isPlaying) return;

    this.isPlaying = true;
    const bpm = this.trackId === 'resonance' ? 64 : 74;
    const stepDur = 60 / bpm / 2; // 8th note
    this._stepIndex = Math.floor(this._pausedOffset / stepDur);
    this._trackStartCtxTime = this.ctx.currentTime - this._pausedOffset;
    this._nextStepTime = this.ctx.currentTime + 0.04;
    this._schedulerTimer = setInterval(() => this._schedule(), 40);
  }

  pause() {
    if (this.mode === 'file' && this.audioEl) {
      this.audioEl.pause();
      this.isPlaying = false;
      return;
    }
    if (this.mode === 'demo' && this.isPlaying) {
      this._pausedOffset = this.currentTime;
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
      this.isPlaying = false;
    }
  }

  togglePlay() {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  stopAll() {
    if (this._schedulerTimer) {
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
    }
    if (this.audioEl) this.audioEl.pause();
    this.isPlaying = false;
  }

  async loadFile(file) {
    this.ensureContext();
    this.stopAll();
    this.mode = 'file';
    this.currentFile = file;

    if (this.currentFileUrl) URL.revokeObjectURL(this.currentFileUrl);
    this.currentFileUrl = URL.createObjectURL(file);

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.loop = true;
      this.mediaElSource = this.ctx.createMediaElementSource(this.audioEl);
      this.mediaElSource.connect(this.masterGain);
    }

    this.audioEl.src = this.currentFileUrl;
    await new Promise((resolve, reject) => {
      const ok = () => {
        this.duration = this.audioEl.duration || 60;
        this.audioEl.removeEventListener('loadedmetadata', ok);
        this.audioEl.removeEventListener('error', err);
        resolve();
      };
      const err = (e) => {
        this.audioEl.removeEventListener('loadedmetadata', ok);
        this.audioEl.removeEventListener('error', err);
        reject(e);
      };
      this.audioEl.addEventListener('loadedmetadata', ok);
      this.audioEl.addEventListener('error', err);
    });

    await this.audioEl.play();
    this.isPlaying = true;
    return { duration: this.duration, name: file.name };
  }

  _midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _playFeltNote(t, midi, dur, vol = 0.16) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    const hz = this._midiToHz(midi);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(hz * 2, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, t);
    filter.frequency.exponentialRampToValueAtTime(340, t + dur);

    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.05);
    osc2.stop(t + dur + 0.05);
  }

  _playBowedChord(t, midis, dur, vol = 0.065) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.linearRampToValueAtTime(920, t + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(380, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    filter.connect(g);
    g.connect(this.masterGain);

    midis.forEach((m, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(this._midiToHz(m), t);
      osc.detune.setValueAtTime((i - 1) * 4, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.06);
    });
  }

  _schedule() {
    if (!this.ctx || !this.isPlaying || this.mode !== 'demo') return;
    const bpm = this.trackId === 'resonance' ? 64 : 74;
    const stepDur = 60 / bpm / 2;

    while (this._nextStepTime < this.ctx.currentTime + 0.16) {
      if (this._stepIndex * stepDur >= this.duration) {
        this._stepIndex = 0;
        this._trackStartCtxTime = this._nextStepTime;
      }
      const step = this._stepIndex;
      const t = this._nextStepTime;

      if (this.trackId === 'stillness') {
        // Sparse Ryuichi Sakamoto / Nils Frahm style felt piano chords
        const prog = [
          [48, 55, 62, 67, 71], // Cmaj9
          [45, 52, 60, 64, 67], // Am7
          [41, 48, 57, 60, 64], // Fmaj7
          [43, 50, 59, 62, 67], // G6
        ];
        const ch = prog[Math.floor(step / 16) % 4];
        const s = step % 16;
        if (s === 0) this._playBowedChord(t, ch.slice(0, 3), stepDur * 15, 0.055);
        if (s === 0 || s === 3 || s === 6 || s === 10 || s === 13) {
          const note = ch[(s + Math.floor(step / 16)) % ch.length];
          this._playFeltNote(t, note, stepDur * 5.5, 0.14);
        }
      } else {
        // Deep cello-like architectural stone resonance
        const prog = [
          [38, 45, 53, 57], // Dm
          [34, 41, 50, 57], // Bbmaj7
          [36, 43, 52, 55], // C
          [33, 40, 48, 52], // Am
        ];
        const ch = prog[Math.floor(step / 16) % 4];
        if (step % 16 === 0) this._playBowedChord(t, ch, stepDur * 16, 0.085);
        if (step % 8 === 4) this._playFeltNote(t, ch[3] + 12, stepDur * 6, 0.08);
      }

      this._nextStepTime += stepDur;
      this._stepIndex++;
    }
  }

  update() {
    if (this.mode === 'file' && this.audioEl) {
      this.currentTime = this.audioEl.currentTime || 0;
      this.duration = this.audioEl.duration || this.duration;
    } else if (this.mode === 'demo' && this.isPlaying && this.ctx) {
      const elapsed = this.ctx.currentTime - this._trackStartCtxTime;
      this.currentTime = ((elapsed % this.duration) + this.duration) % this.duration;
    }

    if (!this.analyser || !this.freqData || !this.isPlaying) {
      this.features.sub *= 0.92;
      this.features.bass *= 0.92;
      this.features.mid *= 0.92;
      this.features.high *= 0.92;
      this.features.energy *= 0.92;
      return this.features;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const binCount = this.freqData.length;
    const hzPerBin = (this.ctx.sampleRate / 2) / binCount;

    const avg = (loHz, hiHz) => {
      const lo = Math.max(0, Math.floor(loHz / hzPerBin));
      const hi = Math.min(binCount - 1, Math.ceil(hiHz / hzPerBin));
      let s = 0;
      for (let i = lo; i <= hi; i++) s += this.freqData[i] / 255;
      return s / Math.max(1, hi - lo + 1);
    };

    this.features.sub += (avg(20, 100) - this.features.sub) * 0.18;
    this.features.bass += (avg(100, 260) - this.features.bass) * 0.18;
    this.features.mid += (avg(260, 1800) - this.features.mid) * 0.18;
    this.features.high += (avg(1800, 9000) - this.features.high) * 0.2;
    this.features.energy =
      this.features.sub * 0.3 +
      this.features.bass * 0.25 +
      this.features.mid * 0.3 +
      this.features.high * 0.15;

    return this.features;
  }
}
