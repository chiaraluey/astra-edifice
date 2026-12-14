import './styles.css';
import { ArchitectureScene } from './architectureScene.js';
import { AudioEngine } from './audioEngine.js';
import { DEMO_TRACKS, PALETTES } from './astraScores.js';

const canvasRoot = document.getElementById('canvas-root');
const hudRoot = document.getElementById('hud-root');

const scene = new ArchitectureScene(canvasRoot);
const audio = new AudioEngine();

// App state
const state = {
  autoDirect: true,
  drawerOpen: false,
  hudHidden: false,
  started: false,
  activeScore: DEMO_TRACKS[0].score,
  activeCueIdx: -1,
  hasServerKey: false,
  analyzing: false,
  statusText: 'Drop any MP3/WAV to let GPT-6.3 Astra listen and choreograph the 3D architecture.',
  statusError: false,
  recording: false,
  uploadedFileName: null,
};

let mediaRecorder = null;
let recordedChunks = [];

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

// Check backend health
fetch('/api/health')
  .then((r) => r.json())
  .then((d) => {
    state.hasServerKey = Boolean(d.hasServerKey);
    renderDrawerApiStatus();
  })
  .catch(() => {});

// Build HUD DOM once
hudRoot.innerHTML = `
  <div class="top-bar">
    <div class="hud-panel brand-card">
      <div class="brand-row">
        <span class="brand-title">ASTRA // EDIFICE</span>
        <span class="astra-badge">GPT-6.3 ASTRA</span>
      </div>
      <div class="live-cue">
        <div class="live-cue-head">
          <span class="cue-dot"></span>
          <span id="live-cue-title">0:00 · FOUNDATION PULSE</span>
        </div>
        <div class="live-cue-note" id="live-cue-note">
          Sub-bass extrudes outer brutalist piers while warm amber light-wells ignite.
        </div>
      </div>
    </div>

    <div class="top-controls">
      <div class="hud-panel pill-group" id="world-pills">
        <button class="btn active" data-world="metropolis">Metropolis</button>
        <button class="btn" data-world="pavilion">Pavilion</button>
        <button class="btn" data-world="citadel">Citadel</button>
      </div>
      <div class="hud-panel pill-group">
        <button class="btn active" id="btn-autocam">Auto-Cam</button>
        <button class="btn" id="btn-record">Record Clip</button>
        <button class="btn btn-accent" id="btn-director">Astra Director</button>
      </div>
    </div>
  </div>

  <div class="start-overlay" id="start-overlay">
    <button class="start-cta" id="start-cta">
      <div class="start-cta-title">▶ IGNITE LIVING ARCHITECTURE</div>
      <div class="start-cta-sub">Plays Solstice (124 BPM) · Drag to orbit · Drop any MP3/WAV</div>
    </button>
  </div>

  <div class="hud-panel director-drawer" id="director-drawer">
    <div class="drawer-title">
      <span>Astra 6.3 Director</span>
      <button class="btn active" id="btn-autodirect" style="padding:4px 9px;font-size:11px;">Auto-Direct: ON</button>
    </div>
    <div class="drawer-summary" id="drawer-summary"></div>
    <div class="cue-list" id="cue-list"></div>
    <div class="api-box">
      <button class="btn btn-accent" id="btn-run-astra" style="justify-content:center;width:100%;">
        ✦ Analyze Uploaded Audio with GPT-6.3 Astra
      </button>
      <input
        type="password"
        id="api-key-input"
        class="api-input"
        placeholder="OpenAI API key (optional if server env set)"
        autocomplete="off"
      />
      <div class="status-msg" id="astra-status"></div>
    </div>
  </div>

  <div class="hud-panel bottom-dock">
    <div class="timeline-wrap">
      <span class="time-label" id="time-cur">0:00</span>
      <div class="timeline-track" id="timeline-track">
        <div class="timeline-rail">
          <div class="timeline-fill" id="timeline-fill"></div>
        </div>
        <div id="cue-markers"></div>
      </div>
      <span class="time-label" id="time-dur">1:02</span>
    </div>

    <div class="dock-row">
      <div class="transport">
        <button class="play-btn" id="btn-play" title="Play / Pause (Space)">▶</button>
        <div class="track-pills" id="track-pills">
          ${DEMO_TRACKS.map(
            (t, idx) =>
              `<button class="btn ${idx === 0 ? 'active' : ''}" data-track="${t.id}">${t.title}</button>`
          ).join('')}
          <button class="btn" id="btn-upload">Upload Audio</button>
          <button class="btn" id="btn-mic">Live Mic</button>
          <input type="file" id="file-input" accept="audio/*" style="display:none;" />
        </div>
      </div>

      <div class="telemetry">
        <div class="meter">
          <span class="meter-label">SUB · PIERS</span>
          <div class="meter-bar"><div class="meter-fill" id="m-sub"></div></div>
        </div>
        <div class="meter">
          <span class="meter-label">BASS · RISE</span>
          <div class="meter-bar"><div class="meter-fill" id="m-bass"></div></div>
        </div>
        <div class="meter">
          <span class="meter-label">MID · VAULT</span>
          <div class="meter-bar"><div class="meter-fill" id="m-mid"></div></div>
        </div>
        <div class="meter">
          <span class="meter-label">HIGH · GLASS</span>
          <div class="meter-bar"><div class="meter-fill" id="m-high"></div></div>
        </div>

        <div class="swatches" id="palette-swatches">
          ${Object.values(PALETTES)
            .map(
              (p, i) =>
                `<button class="swatch ${i === 0 ? 'active' : ''}" data-palette="${p.id}" title="${p.name}" style="background:linear-gradient(135deg, ${p.primary}, ${p.secondary})"></button>`
            )
            .join('')}
        </div>
      </div>
    </div>
  </div>
`;

// Drop hint & hide-HUD subtle hint outside hudRoot
const dropHint = document.createElement('div');
dropHint.className = 'drop-hint';
dropHint.textContent = 'DROP MP3 / WAV TO SCULPT 3D ARCHITECTURE';
document.body.appendChild(dropHint);

const hudHint = document.createElement('div');
hudHint.className = 'hud-hint';
hudHint.textContent = 'H: Toggle HUD · Space: Play/Pause · Drag: Orbit';
document.body.appendChild(hudHint);

// DOM refs
const els = {
  startOverlay: document.getElementById('start-overlay'),
  startCta: document.getElementById('start-cta'),
  btnPlay: document.getElementById('btn-play'),
  worldPills: document.getElementById('world-pills'),
  trackPills: document.getElementById('track-pills'),
  btnUpload: document.getElementById('btn-upload'),
  btnMic: document.getElementById('btn-mic'),
  fileInput: document.getElementById('file-input'),
  btnAutoCam: document.getElementById('btn-autocam'),
  btnRecord: document.getElementById('btn-record'),
  btnDirector: document.getElementById('btn-director'),
  drawer: document.getElementById('director-drawer'),
  btnAutoDirect: document.getElementById('btn-autodirect'),
  drawerSummary: document.getElementById('drawer-summary'),
  cueList: document.getElementById('cue-list'),
  cueMarkers: document.getElementById('cue-markers'),
  liveCueTitle: document.getElementById('live-cue-title'),
  liveCueNote: document.getElementById('live-cue-note'),
  timelineTrack: document.getElementById('timeline-track'),
  timelineFill: document.getElementById('timeline-fill'),
  timeCur: document.getElementById('time-cur'),
  timeDur: document.getElementById('time-dur'),
  swatches: document.getElementById('palette-swatches'),
  btnRunAstra: document.getElementById('btn-run-astra'),
  apiKeyInput: document.getElementById('api-key-input'),
  astraStatus: document.getElementById('astra-status'),
  mSub: document.getElementById('m-sub'),
  mBass: document.getElementById('m-bass'),
  mMid: document.getElementById('m-mid'),
  mHigh: document.getElementById('m-high'),
};

function renderScoreUI() {
  const score = state.activeScore;
  els.drawerSummary.textContent = score.summary || '';
  els.cueList.innerHTML = score.cues
    .map(
      (c, i) => `
      <div class="cue-item ${i === state.activeCueIdx ? 'active' : ''}" data-cue-idx="${i}">
        <div class="cue-item-top">
          <span>${c.label}</span>
          <span>${fmtTime(c.time)}</span>
        </div>
        <div class="cue-item-meta">${c.world} · ${PALETTES[c.palette]?.name || c.palette}</div>
        <div class="cue-item-note">${c.note}</div>
      </div>`
    )
    .join('');

  const dur = Math.max(1, audio.duration || 62);
  els.cueMarkers.innerHTML = score.cues
    .map((c, i) => {
      const pct = Math.min(99, Math.max(1, (c.time / dur) * 100));
      return `<div class="cue-marker" data-cue-idx="${i}" title="${fmtTime(c.time)} · ${c.label}" style="left:${pct}%"></div>`;
    })
    .join('');
}

function renderDrawerApiStatus() {
  els.astraStatus.textContent = state.statusText;
  els.astraStatus.className = state.statusError ? 'status-msg error' : 'status-msg';
  if (state.hasServerKey) {
    els.apiKeyInput.placeholder = 'Server OPENAI_API_KEY ready (optional override)';
  }
}

function setActiveWorldUI(world) {
  els.worldPills.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.world === world);
  });
}

function setActivePaletteUI(paletteId) {
  els.swatches.querySelectorAll('.swatch').forEach((s) => {
    s.classList.toggle('active', s.dataset.palette === paletteId);
  });
}

function applyCue(cue, idx) {
  state.activeCueIdx = idx;
  els.liveCueTitle.textContent = `${fmtTime(cue.time)} · ${cue.label}`;
  els.liveCueNote.textContent = cue.note;

  if (state.autoDirect) {
    scene.setWorld(cue.world);
    scene.setPalette(cue.palette);
    scene.setIntensity(cue.intensity || 0.9);
    scene.setCameraPreset(cue.cameraPreset || 'heroOrbit');
    setActiveWorldUI(cue.world);
    setActivePaletteUI(cue.palette);
  }

  els.cueList.querySelectorAll('.cue-item').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.cueIdx) === idx);
  });
}

function syncPlayButton() {
  els.btnPlay.textContent = audio.isPlaying ? '❚❚' : '▶';
}

function startExperience() {
  if (!state.started) {
    state.started = true;
    els.startOverlay.classList.add('hidden');
  }
  audio.play();
  syncPlayButton();
}

// Event bindings
els.startCta.addEventListener('click', startExperience);

els.btnPlay.addEventListener('click', () => {
  if (!state.started) {
    startExperience();
    return;
  }
  audio.togglePlay();
  syncPlayButton();
});

els.worldPills.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-world]');
  if (!btn) return;
  const world = btn.dataset.world;
  scene.setWorld(world);
  setActiveWorldUI(world);
});

els.swatches.addEventListener('click', (e) => {
  const sw = e.target.closest('.swatch');
  if (!sw) return;
  scene.setPalette(sw.dataset.palette);
  setActivePaletteUI(sw.dataset.palette);
});

els.btnAutoCam.addEventListener('click', () => {
  const next = !scene.autoCamera;
  scene.setAutoCamera(next);
  els.btnAutoCam.classList.toggle('active', next);
});

els.btnDirector.addEventListener('click', () => {
  state.drawerOpen = !state.drawerOpen;
  els.drawer.classList.toggle('open', state.drawerOpen);
  els.btnDirector.classList.toggle('active', state.drawerOpen);
});

els.btnAutoDirect.addEventListener('click', () => {
  state.autoDirect = !state.autoDirect;
  els.btnAutoDirect.textContent = `Auto-Direct: ${state.autoDirect ? 'ON' : 'OFF'}`;
  els.btnAutoDirect.classList.toggle('active', state.autoDirect);
});

// Track selection
els.trackPills.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-track]');
  if (!btn) return;
  const trackId = btn.dataset.track;
  const track = DEMO_TRACKS.find((t) => t.id === trackId);
  if (!track) return;

  state.started = true;
  els.startOverlay.classList.add('hidden');
  audio.selectDemoTrack(trackId, true);
  state.activeScore = track.score;
  state.activeCueIdx = -1;
  renderScoreUI();
  syncPlayButton();

  els.trackPills.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
});

// Upload audio
els.btnUpload.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (file) await handleUploadedFile(file);
  els.fileInput.value = '';
});

async function handleUploadedFile(file) {
  try {
    state.started = true;
    els.startOverlay.classList.add('hidden');
    const info = await audio.loadFile(file);
    state.uploadedFileName = info.name;
    syncPlayButton();

    els.trackPills.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    els.btnUpload.classList.add('active');
    els.btnUpload.textContent = info.name.length > 16 ? info.name.slice(0, 14) + '…' : info.name;

    // Default placeholder score until Astra analyzes it
    state.activeScore = {
      title: info.name,
      summary:
        'Loaded custom audio. Click "Analyze Uploaded Audio with GPT-6.3 Astra" to generate a custom timestamped 3D choreography.',
      cues: [
        {
          time: 0,
          label: 'Live Audio Active',
          world: scene.worldMode,
          palette: scene.targetPalette.id,
          intensity: 0.95,
          cameraPreset: 'spiralRise',
          note: `Real-time FFT sculpting ${info.name}. Ready for GPT-6.3 Astra direction.`,
        },
      ],
    };
    state.activeCueIdx = -1;
    renderScoreUI();
    state.statusText = `Loaded "${info.name}" (${fmtTime(info.duration)}). Ready for GPT-6.3 Astra.`;
    state.statusError = false;
    renderDrawerApiStatus();
  } catch (err) {
    state.statusText = `Could not load audio file: ${err.message}`;
    state.statusError = true;
    renderDrawerApiStatus();
  }
}

// Live Mic
els.btnMic.addEventListener('click', async () => {
  try {
    state.started = true;
    els.startOverlay.classList.add('hidden');
    await audio.startMic();
    syncPlayButton();
    els.trackPills.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    els.btnMic.classList.add('active');
    els.liveCueTitle.textContent = 'LIVE · MICROPHONE INPUT';
    els.liveCueNote.textContent = 'Architecture is reacting directly to your room sound in real time.';
  } catch (err) {
    state.statusText = `Microphone access denied: ${err.message}`;
    state.statusError = true;
    renderDrawerApiStatus();
  }
});

// Seek bar & cue jumping
els.timelineTrack.addEventListener('click', (e) => {
  const marker = e.target.closest('.cue-marker');
  if (marker) {
    const idx = Number(marker.dataset.cueIdx);
    const cue = state.activeScore.cues[idx];
    if (cue) {
      audio.seek(cue.time);
      applyCue(cue, idx);
    }
    return;
  }
  const rect = els.timelineTrack.getBoundingClientRect();
  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  audio.seek(pct * audio.duration);
});

els.cueList.addEventListener('click', (e) => {
  const item = e.target.closest('.cue-item');
  if (!item) return;
  const idx = Number(item.dataset.cueIdx);
  const cue = state.activeScore.cues[idx];
  if (cue) {
    audio.seek(cue.time);
    applyCue(cue, idx);
  }
});

// GPT-6.3 Astra Audio Analysis
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

els.btnRunAstra.addEventListener('click', async () => {
  if (state.analyzing) return;
  if (!audio.currentFile) {
    state.statusText = 'Upload or drag-and-drop an MP3/WAV file first to run GPT-6.3 Astra on it.';
    state.statusError = true;
    renderDrawerApiStatus();
    return;
  }

  state.analyzing = true;
  state.statusError = false;
  state.statusText = 'Sending audio to GPT-6.3 Astra… listening for drops, chords & transitions.';
  els.btnRunAstra.textContent = '✦ Astra 6.3 is listening…';
  renderDrawerApiStatus();

  try {
    const audioDataUrl = await fileToDataUrl(audio.currentFile);
    const resp = await fetch('/api/astra-direct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioDataUrl,
        fileName: audio.currentFile.name,
        duration: audio.duration,
        apiKey: els.apiKeyInput.value.trim() || undefined,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Astra request failed');
    }

    state.activeScore = data.score;
    state.activeCueIdx = -1;
    state.autoDirect = true;
    els.btnAutoDirect.textContent = 'Auto-Direct: ON';
    els.btnAutoDirect.classList.add('active');
    renderScoreUI();
    state.statusText = `GPT-6.3 Astra choreographed ${data.score.cues.length} architectural cues!`;
    state.statusError = false;
  } catch (err) {
    state.statusText = err.message;
    state.statusError = true;
  } finally {
    state.analyzing = false;
    els.btnRunAstra.textContent = '✦ Analyze Uploaded Audio with GPT-6.3 Astra';
    renderDrawerApiStatus();
  }
});

// Built-in WebM Video + Audio Clip Recorder
els.btnRecord.addEventListener('click', () => {
  if (state.recording && mediaRecorder) {
    mediaRecorder.stop();
    return;
  }
  try {
    const canvasStream = scene.getCanvas().captureStream(60);
    const audioStream = audio.getRecordAudioStream();
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    mediaRecorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 8_000_000 });
    recordedChunks = [];
    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      state.recording = false;
      els.btnRecord.classList.remove('btn-recording');
      els.btnRecord.innerHTML = 'Record Clip';
      const blob = new Blob(recordedChunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `astra-edifice-${Date.now()}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    mediaRecorder.start();
    state.recording = true;
    els.btnRecord.classList.add('btn-recording');
    els.btnRecord.innerHTML = '<span class="rec-dot"></span> Stop & Save';
  } catch (err) {
    state.statusText = `Recording unavailable: ${err.message}`;
    state.statusError = true;
    renderDrawerApiStatus();
  }
});

// Drag-and-drop anywhere
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropHint.classList.add('visible');
});
window.addEventListener('dragleave', (e) => {
  if (e.relatedTarget === null) dropHint.classList.remove('visible');
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropHint.classList.remove('visible');
  const file = e.dataTransfer?.files?.[0];
  if (file && file.type.startsWith('audio/')) {
    await handleUploadedFile(file);
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyH') {
    state.hudHidden = !state.hudHidden;
    hudRoot.classList.toggle('hud-hidden', state.hudHidden);
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!state.started) startExperience();
    else {
      audio.togglePlay();
      syncPlayButton();
    }
  } else if (e.key === '1') {
    scene.setWorld('metropolis');
    setActiveWorldUI('metropolis');
  } else if (e.key === '2') {
    scene.setWorld('pavilion');
    setActiveWorldUI('pavilion');
  } else if (e.key === '3') {
    scene.setWorld('citadel');
    setActiveWorldUI('citadel');
  }
});

// Initial UI render
renderScoreUI();
renderDrawerApiStatus();

// Main animation loop
let lastTs = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTs) * 0.001);
  lastTs = now;

  const features = audio.update();
  scene.update(dt, features);

  // Update timeline & active Astra cue
  const t = audio.currentTime;
  const dur = Math.max(1, audio.duration || 62);
  els.timeCur.textContent = fmtTime(t);
  els.timeDur.textContent = fmtTime(dur);
  els.timelineFill.style.width = `${Math.min(100, (t / dur) * 100)}%`;

  // Update telemetry bars
  els.mSub.style.width = `${Math.min(100, Math.round(features.sub * 100))}%`;
  els.mBass.style.width = `${Math.min(100, Math.round(features.bass * 100))}%`;
  els.mMid.style.width = `${Math.min(100, Math.round(features.mid * 100))}%`;
  els.mHigh.style.width = `${Math.min(100, Math.round(features.high * 100))}%`;

  // Check active cue in Astra score
  const cues = state.activeScore?.cues || [];
  let cueIdx = 0;
  for (let i = cues.length - 1; i >= 0; i--) {
    if (t >= cues[i].time) {
      cueIdx = i;
      break;
    }
  }
  if (cueIdx !== state.activeCueIdx && cues[cueIdx]) {
    applyCue(cues[cueIdx], cueIdx);
  }
}

requestAnimationFrame(animate);
