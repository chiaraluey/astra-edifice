// Real-time Web Audio Engine:
// - 3 procedural multi-section tracks (zero external audio dependencies)
// - Drag-and-drop MP3/WAV/OGG/M4A playback
// - Live microphone mode
// - Multi-band FFT + spectral-flux beat/onset detector

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.masterGain = null;
    this.recordDest = null;
    this.freqData = null;
    this.prevSpectrum = new Float32Array(64);
    this.spectrum64 = new Float32Array(64);

    this.mode = 'demo'; // 'demo' | 'file' | 'mic'
    this.trackId = 'solstice';
    this.isPlaying = false;
    this.duration = 62;
    this.currentTime = 0;

    // Procedural scheduler state
    this._schedulerTimer = null;
    this._nextStepTime = 0;
    this._stepIndex = 0;
    this._trackStartCtxTime = 0;
    this._pausedOffset = 0;
    this._noiseBuffer = null;

    // File playback state
    this.audioEl = null;
    this.mediaElSource = null;
    this.currentFile = null;
    this.currentFileUrl = null;

    // Mic state
    this.micStream = null;
    this.micSource = null;

    // Analysis telemetry
    this.features = {
      sub: 0,
      bass: 0,
      mid: 0,
      high: 0,
      energy: 0,
      onset: 0,
      beatImpulse: 0,
      snareImpulse: 0,
      spectrum: this.spectrum64,
    };

    this._energyHistory = new Float32Array(30);
    this._energyHistoryIdx = 0;
    this._lastBeatTime = 0;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.85;

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.recordDest = this.ctx.createMediaStreamDestination();

    this.masterGain.connect(compressor);
    compressor.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.analyser.connect(this.recordDest);

    // Prebuild white-noise buffer for hi-hats & snares
    const sr = this.ctx.sampleRate;
    this._noiseBuffer = this.ctx.createBuffer(1, sr * 0.5, sr);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  getRecordAudioStream() {
    this.ensureContext();
    return this.recordDest.stream;
  }

  setVolume(val) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    }
  }

  // ---------- DEMO PROCEDURAL TRACKS ----------
  selectDemoTrack(trackId, autoPlay = true) {
    this.stopAll();
    this.mode = 'demo';
    this.trackId = trackId;
    this._pausedOffset = 0;
    this.currentTime = 0;
    this.duration = trackId === 'aether' ? 64 : 62;
    if (autoPlay) {
      this.play();
    }
  }

  play() {
    this.ensureContext();
    if (this.mode === 'file' && this.audioEl) {
      this.audioEl.play();
      this.isPlaying = true;
      return;
    }
    if (this.mode === 'mic') {
      this.isPlaying = true;
      return;
    }
    if (this.isPlaying) return;

    this.isPlaying = true;
    const bpm = this._getBpm();
    const stepDur = 60 / bpm / 4; // 16th note
    this._stepIndex = Math.floor(this._pausedOffset / stepDur);
    this._trackStartCtxTime = this.ctx.currentTime - this._pausedOffset;
    this._nextStepTime = this.ctx.currentTime + 0.04;

    this._schedulerTimer = setInterval(() => this._scheduleSteps(), 25);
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

  seek(seconds) {
    const clamped = Math.max(0, Math.min(this.duration, seconds));
    if (this.mode === 'file' && this.audioEl) {
      this.audioEl.currentTime = clamped;
      this.currentTime = clamped;
      return;
    }
    if (this.mode === 'demo') {
      const wasPlaying = this.isPlaying;
      if (wasPlaying) this.pause();
      this._pausedOffset = clamped;
      this.currentTime = clamped;
      if (wasPlaying) this.play();
    }
  }

  stopAll() {
    if (this._schedulerTimer) {
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    this.isPlaying = false;
  }

  // ---------- FILE UPLOAD ----------
  async loadFile(file) {
    this.ensureContext();
    this.stopAll();
    this.mode = 'file';
    this.currentFile = file;

    if (this.currentFileUrl) {
      URL.revokeObjectURL(this.currentFileUrl);
    }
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
      const onLoaded = () => {
        this.duration = this.audioEl.duration || 60;
        this.audioEl.removeEventListener('loadedmetadata', onLoaded);
        this.audioEl.removeEventListener('error', onErr);
        resolve();
      };
      const onErr = (e) => {
        this.audioEl.removeEventListener('loadedmetadata', onLoaded);
        this.audioEl.removeEventListener('error', onErr);
        reject(e);
      };
      this.audioEl.addEventListener('loadedmetadata', onLoaded);
      this.audioEl.addEventListener('error', onErr);
    });

    await this.audioEl.play();
    this.isPlaying = true;
    return { duration: this.duration, name: file.name };
  }

  // ---------- MICROPHONE ----------
  async startMic() {
    this.ensureContext();
    this.stopAll();
    this.mode = 'mic';
    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.micSource = this.ctx.createMediaStreamSource(this.micStream);
    // Connect mic to analyser ONLY (not speakers, to avoid feedback!)
    this.micSource.connect(this.analyser);
    this.isPlaying = true;
  }

  // ---------- SYNTHESIZER SCHEDULER ----------
  _getBpm() {
    if (this.trackId === 'monolith') return 92;
    if (this.trackId === 'aether') return 108;
    return 124;
  }

  _scheduleSteps() {
    if (!this.ctx || !this.isPlaying || this.mode !== 'demo') return;
    const bpm = this._getBpm();
    const stepDur = 60 / bpm / 4;
    const lookahead = 0.12;

    while (this._nextStepTime < this.ctx.currentTime + lookahead) {
      const songTime = this._stepIndex * stepDur;
      if (songTime >= this.duration) {
        this._stepIndex = 0;
        this._trackStartCtxTime = this._nextStepTime;
      }
      this._triggerStep(this._stepIndex, this._nextStepTime, stepDur);
      this._nextStepTime += stepDur;
      this._stepIndex++;
    }
  }

  _triggerStep(step, t, stepDur) {
    if (this.trackId === 'solstice') {
      this._triggerSolstice(step, t, stepDur);
    } else if (this.trackId === 'monolith') {
      this._triggerMonolith(step, t, stepDur);
    } else {
      this._triggerAether(step, t, stepDur);
    }
  }

  _midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _playKick(t, gainVal = 0.9, pitchStart = 145, pitchEnd = 38, dur = 0.32) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitchStart, t);
    osc.frequency.exponentialRampToValueAtTime(pitchEnd, t + 0.085);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _playSnare(t, gainVal = 0.36, bright = 2400) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bright, t);
    filter.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.18);

    // Snare body
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.09);
    og.gain.setValueAtTime(gainVal * 0.65, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  _playHat(t, gainVal = 0.14, open = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7500, t);
    const g = this.ctx.createGain();
    const dur = open ? 0.18 : 0.045;
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  _playPluck(t, midi, dur, gainVal = 0.22, cutoff = 2600, type = 'sawtooth') {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    const freq = this._midiToHz(midi);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.004, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.22), t + dur);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  _playPadChord(t, midis, dur, gainVal = 0.09, cutoff = 1200) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 0.6, t);
    filter.frequency.linearRampToValueAtTime(cutoff * 1.5, t + dur * 0.55);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.7, t + dur);
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + Math.min(0.45, dur * 0.25));
    g.gain.setValueAtTime(gainVal * 0.85, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    filter.connect(g);
    g.connect(this.masterGain);

    midis.forEach((m, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(this._midiToHz(m), t);
      osc.detune.setValueAtTime((idx - 1.5) * 7, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    });
  }

  _triggerSolstice(step, t, stepDur) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const section = Math.floor(bar / 8) % 4; // 0: intro, 1: drop, 2: vault, 3: climax

    // Chord progression: Dm9 -> Bbmaj7 -> Fmaj7 -> A7sus
    const roots = [38, 34, 41, 33];
    const chords = [
      [50, 57, 60, 64],
      [46, 53, 57, 62],
      [53, 57, 60, 64],
      [45, 52, 57, 61],
    ];
    const chordIdx = Math.floor(bar / 2) % 4;
    const root = roots[chordIdx];

    // 4-on-the-floor kick (skip half of vault intro for dynamic contrast)
    if (s % 4 === 0 && !(section === 2 && bar % 8 < 2)) {
      this._playKick(t, section === 3 ? 0.95 : 0.82, 155, 38, 0.3);
    }

    // Snare/clap on 4 and 12 in drop/climax
    if ((s === 4 || s === 12) && section >= 1) {
      this._playSnare(t, section === 3 ? 0.42 : 0.32, 2600);
    }

    // Driving offbeat hats
    if (s % 2 === 1) {
      const open = s === 2 || s === 10;
      this._playHat(t, section === 0 ? 0.08 : 0.14, open && section >= 1);
    }

    // Rolling architectural bassline
    if (s === 0 || s === 3 || s === 6 || s === 10 || s === 14) {
      const octaveBoost = s === 14 ? 12 : 0;
      this._playPluck(
        t,
        root + octaveBoost,
        stepDur * 1.9,
        section >= 1 ? 0.3 : 0.2,
        section >= 1 ? 1100 : 620,
        'sawtooth'
      );
    }

    // Shimmering 16th glass arp
    const arpPattern = [0, 1, 2, 3, 2, 1, 3, 2];
    if (section >= 1 || s % 2 === 0) {
      const note = chords[chordIdx][arpPattern[s % 8]] + (section === 3 && s % 4 === 0 ? 12 : 0);
      this._playPluck(
        t,
        note,
        stepDur * 1.6,
        section === 0 ? 0.11 : 0.17,
        section === 3 ? 5200 : 3200,
        'triangle'
      );
    }

    // Lush pad on every 2-bar change
    if (step % 32 === 0) {
      this._playPadChord(
        t,
        chords[chordIdx],
        stepDur * 31,
        section === 2 ? 0.12 : 0.085,
        section === 2 ? 2200 : 1400
      );
    }
  }

  _triggerMonolith(step, t, stepDur) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const section = Math.floor(bar / 8) % 3;
    const roots = [36, 32, 31, 34]; // C, Ab, G, Bb
    const chords = [
      [48, 55, 58, 63],
      [44, 51, 55, 60],
      [43, 50, 55, 59],
      [46, 53, 58, 62],
    ];
    const cIdx = Math.floor(bar / 2) % 4;

    // Massive half-time kicks
    if (s === 0 || s === 10 || (section >= 1 && s === 6)) {
      this._playKick(t, 0.98, 130, 32, 0.45);
    }
    // Brutalist snare on 8
    if (s === 8) {
      this._playSnare(t, 0.48, 1900);
    }
    // Metallic ticks
    if (s % 2 === 0 && section >= 1) {
      this._playHat(t, s % 4 === 2 ? 0.16 : 0.08, s === 14);
    }
    // Deep brassy sub-stab
    if (s === 0 || (section >= 1 && s === 12)) {
      this._playPluck(t, roots[cIdx], stepDur * 5, 0.34, section === 1 ? 1500 : 900, 'sawtooth');
    }
    // High tense lead notes
    if (section >= 1 && (s === 3 || s === 7 || s === 11 || s === 15)) {
      const m = chords[cIdx][(s >> 2) % 4] + 12;
      this._playPluck(t, m, stepDur * 2.2, 0.15, 3400, 'sawtooth');
    }
    if (step % 32 === 0) {
      this._playPadChord(t, chords[cIdx], stepDur * 30, 0.1, 1300);
    }
  }

  _triggerAether(step, t, stepDur) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const section = Math.floor(bar / 8) % 3;
    const chords = [
      [52, 59, 64, 67, 71], // Em9
      [48, 55, 60, 64, 67], // Cmaj7
      [55, 62, 67, 71, 74], // Gmaj7
      [50, 57, 62, 66, 69], // Dmaj
    ];
    const cIdx = Math.floor(bar / 2) % 4;

    if (s === 0 || (section >= 1 && s === 10)) {
      this._playKick(t, 0.65, 115, 42, 0.36);
    }
    if (section === 2 && (s === 4 || s === 12)) {
      this._playSnare(t, 0.22, 3400);
    }
    if (s % 4 === 2) {
      this._playHat(t, 0.09, false);
    }
    // Crystalline glass chimes
    if (s === 0 || s === 3 || s === 6 || s === 9 || s === 12) {
      const note = chords[cIdx][(s + bar) % chords[cIdx].length] + 12;
      this._playPluck(t, note, stepDur * 3.5, 0.14, 4800, 'sine');
    }
    if (step % 32 === 0) {
      this._playPadChord(t, chords[cIdx].slice(0, 4), stepDur * 32, 0.11, 2100);
    }
  }

  // ---------- FRAME ANALYSIS ----------
  update() {
    // Update currentTime
    if (this.mode === 'file' && this.audioEl) {
      this.currentTime = this.audioEl.currentTime || 0;
      this.duration = this.audioEl.duration || this.duration;
    } else if (this.mode === 'demo' && this.isPlaying && this.ctx) {
      const elapsed = this.ctx.currentTime - this._trackStartCtxTime;
      this.currentTime = ((elapsed % this.duration) + this.duration) % this.duration;
    }

    if (!this.analyser || !this.freqData) {
      // Gentle idle breathing when audio hasn't started yet
      const t = performance.now() * 0.001;
      const idle = 0.08 + 0.04 * Math.sin(t * 1.4);
      this.features.sub = idle;
      this.features.bass = idle * 0.9;
      this.features.mid = 0.07 + 0.04 * Math.sin(t * 0.9 + 1.2);
      this.features.high = 0.05 + 0.03 * Math.cos(t * 1.8);
      this.features.energy = idle;
      this.features.beatImpulse *= 0.9;
      this.features.snareImpulse *= 0.9;
      for (let i = 0; i < 64; i++) {
        this.spectrum64[i] = 0.06 + 0.04 * Math.sin(t * 1.5 + i * 0.25);
      }
      return this.features;
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const binCount = this.freqData.length; // 1024
    const nyquist = this.ctx.sampleRate / 2;
    const hzPerBin = nyquist / binCount;

    const avgBand = (loHz, hiHz) => {
      const lo = Math.max(0, Math.floor(loHz / hzPerBin));
      const hi = Math.min(binCount - 1, Math.ceil(hiHz / hzPerBin));
      let sum = 0;
      let n = 0;
      for (let i = lo; i <= hi; i++) {
        sum += this.freqData[i] / 255;
        n++;
      }
      return n > 0 ? sum / n : 0;
    };

    const rawSub = avgBand(20, 95);
    const rawBass = avgBand(95, 260);
    const rawMid = avgBand(260, 2000);
    const rawHigh = avgBand(2000, 11000);

    // Smooth bands
    this.features.sub += (rawSub - this.features.sub) * 0.35;
    this.features.bass += (rawBass - this.features.bass) * 0.32;
    this.features.mid += (rawMid - this.features.mid) * 0.28;
    this.features.high += (rawHigh - this.features.high) * 0.35;

    const rawEnergy = rawSub * 0.34 + rawBass * 0.28 + rawMid * 0.24 + rawHigh * 0.14;
    this.features.energy += (rawEnergy - this.features.energy) * 0.25;

    // 64 logarithmic bins + spectral flux onset
    let flux = 0;
    for (let i = 0; i < 64; i++) {
      const t0 = i / 64;
      const t1 = (i + 1) / 64;
      const b0 = Math.floor(Math.pow(binCount, t0 * 0.85));
      const b1 = Math.max(b0 + 1, Math.floor(Math.pow(binCount, t1 * 0.85)));
      let s = 0;
      for (let b = b0; b < Math.min(binCount, b1); b++) {
        s += this.freqData[b] / 255;
      }
      const val = s / Math.max(1, b1 - b0);
      const diff = val - this.prevSpectrum[i];
      if (diff > 0) flux += diff;
      this.prevSpectrum[i] = val;
      this.spectrum64[i] += (val - this.spectrum64[i]) * 0.4;
    }

    const normFlux = Math.min(1, flux / 6.5);
    this.features.onset = normFlux;

    // Adaptive beat / kick detection
    let avgHist = 0;
    for (let i = 0; i < this._energyHistory.length; i++) {
      avgHist += this._energyHistory[i];
    }
    avgHist /= this._energyHistory.length;
    this._energyHistory[this._energyHistoryIdx] = rawSub;
    this._energyHistoryIdx = (this._energyHistoryIdx + 1) % this._energyHistory.length;

    const now = performance.now();
    if (rawSub > Math.max(0.32, avgHist * 1.28) && now - this._lastBeatTime > 210) {
      this.features.beatImpulse = 1.0;
      this._lastBeatTime = now;
    } else {
      this.features.beatImpulse *= 0.86;
    }

    // Snare / transient spike in highs+mids
    if (normFlux > 0.42 && rawHigh > 0.22) {
      this.features.snareImpulse = Math.min(1, this.features.snareImpulse + 0.75);
    } else {
      this.features.snareImpulse *= 0.84;
    }

    return this.features;
  }
}
