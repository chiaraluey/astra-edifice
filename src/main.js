import './styles.css';
import { ArchitectureScene } from './architectureScene.js';
import { AudioEngine } from './audioEngine.js';
import {
  ARCHITECTURAL_STUDIES,
  MATERIALS,
  SOUNDSCAPES,
  interpretBriefLocally,
} from './astraScores.js';

const canvasRoot = document.getElementById('canvas-root');
const hudRoot = document.getElementById('hud-root');

const scene = new ArchitectureScene(canvasRoot);
const audio = new AudioEngine();

const state = {
  studioOpen: false,
  hudHidden: false,
  hasServerKey: false,
  busy: false,
  status: 'Ready. Describe a building or attach audio — uses GPT-6.3 Astra with instant local fallback.',
  statusError: false,
  activeCues: SOUNDSCAPES[0].cues,
  activeCueIdx: -1,
};

fetch('/api/health')
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d) {
      state.hasServerKey = Boolean(d.hasServerKey);
      syncStatus();
    }
  })
  .catch(() => {});

hudRoot.innerHTML = `
  <div class="top-header">
    <div class="sheet title-block">
      <div class="title-kicker">
        <span>EDIFICE // ASTRA 6.3</span>
        <span id="kicker-mat">ROMAN TRAVERTINE</span>
      </div>
      <div class="title-heading" id="study-title">Study 01 — Reflecting Water Pavilion</div>
      <div class="title-note" id="study-note">
        A low cantilevered travertine roof floats above a shallow reflecting basin; vertical bronze louvers rotate to slice raking afternoon light.
      </div>
      <div class="telemetry-strip">
        <span>SUN <strong id="tel-time">15:36</strong></span>
        <span>ALT <strong id="tel-alt">42°</strong></span>
        <span>SPAN <strong id="tel-span">6.7m</strong></span>
        <span>SCALE <strong>1:200</strong></span>
      </div>
    </div>

    <div class="top-nav">
      <div class="sheet seg-group" id="study-tabs">
        ${ARCHITECTURAL_STUDIES.map(
          (s, i) =>
            `<button class="seg-btn ${i === 0 ? 'active' : ''}" data-study="${s.id}">${s.label}</button>`
        ).join('')}
      </div>
      <div class="sheet seg-group" id="cam-tabs">
        <button class="seg-btn active" data-cam="orbit">Perspective</button>
        <button class="seg-btn" data-cam="elevation">Elevation</button>
        <button class="seg-btn" data-cam="axon">Axon</button>
        <button class="seg-btn" data-cam="auto">Auto</button>
      </div>
      <div class="sheet seg-group">
        <button class="seg-btn" id="btn-studio">Studio</button>
      </div>
    </div>
  </div>

  <aside class="sheet studio-sheet collapsed" id="studio-sheet">
    <div class="section">
      <div class="section-label">
        <span>GPT-6.3 Astra Brief</span>
        <span>v1/responses</span>
      </div>
      <textarea
        id="brief-input"
        class="brief-input"
        placeholder="e.g. Twisting concrete belvedere tower at golden hour, or Zumthor quartzite bathhouse at dusk…"
      ></textarea>
      <input
        type="password"
        id="api-key-input"
        class="key-input"
        placeholder="OpenAI API key (optional — live gpt-6.3-astra)"
        autocomplete="off"
      />
      <button class="action-btn" id="btn-astra-design">Design with GPT-6.3 Astra</button>
      <div class="status-line" id="status-line"></div>
    </div>

    <div class="section">
      <div class="section-label">
        <span>Architectural Diagram</span>
        <button class="seg-btn" id="btn-assemble" style="padding:2px 6px;border:1px solid var(--rule);">Assemble</button>
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>EXPLODED AXON</span><strong id="val-explode">0%</strong></div>
        <input type="range" id="sl-explode" min="0" max="1" step="0.01" value="0" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>SECTION CUT</span><strong id="val-section">OFF</strong></div>
        <input type="range" id="sl-section" min="0" max="1" step="0.01" value="0" />
      </div>
    </div>

    <div class="section">
      <div class="section-label"><span>Materiality</span></div>
      <div class="mat-list" id="mat-list">
        ${Object.values(MATERIALS)
          .map(
            (m, idx) => `
          <button class="mat-btn ${idx === 0 ? 'active' : ''}" data-mat="${m.id}">
            <span class="mat-chip" style="background:${m.primaryStone}"></span>
            <span>${m.name.split(' ')[1] || m.name}</span>
          </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="section">
      <div class="section-label"><span>Daylight & Tectonics</span></div>
      <div class="slider-row">
        <div class="slider-head"><span>SOLAR TIME</span><strong id="val-sun">15:36</strong></div>
        <input type="range" id="sl-sun" min="6.5" max="18.8" step="0.1" value="15.6" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>CANTILEVER SPAN</span><strong id="val-cant">6.7m</strong></div>
        <input type="range" id="sl-cant" min="0.72" max="1.38" step="0.02" value="1.05" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>LOUVER / TWIST</span><strong id="val-louver">24°</strong></div>
        <input type="range" id="sl-louver" min="0" max="80" step="1" value="24" />
      </div>
    </div>

    <div class="section">
      <div class="section-label">
        <span>Acoustic Kinetics</span>
        <span id="audio-label">IDLE</span>
      </div>
      <div class="row-inline">
        <button class="action-btn secondary" id="btn-sound">Play Piano</button>
        <button class="action-btn secondary" id="btn-upload">Attach Audio</button>
        <input type="file" id="file-input" accept="audio/*" style="display:none;" />
      </div>
      <button class="action-btn secondary" id="btn-astra-audio" style="display:none;">
        Choreograph Audio with Astra 6.3
      </button>
    </div>
  </aside>

  <div class="sheet scale-bar">
    <span class="scale-rule"></span>
    <span>10m</span>
    <span>·</span>
    <span>DRAG: ORBIT · E: EXPLODE · H: HIDE UI</span>
  </div>
`;

const els = {
  studyTitle: document.getElementById('study-title'),
  studyNote: document.getElementById('study-note'),
  kickerMat: document.getElementById('kicker-mat'),
  telTime: document.getElementById('tel-time'),
  telAlt: document.getElementById('tel-alt'),
  telSpan: document.getElementById('tel-span'),
  studyTabs: document.getElementById('study-tabs'),
  camTabs: document.getElementById('cam-tabs'),
  btnStudio: document.getElementById('btn-studio'),
  studioSheet: document.getElementById('studio-sheet'),
  briefInput: document.getElementById('brief-input'),
  apiKeyInput: document.getElementById('api-key-input'),
  btnAstraDesign: document.getElementById('btn-astra-design'),
  statusLine: document.getElementById('status-line'),
  btnAssemble: document.getElementById('btn-assemble'),
  slExplode: document.getElementById('sl-explode'),
  slSection: document.getElementById('sl-section'),
  valExplode: document.getElementById('val-explode'),
  valSection: document.getElementById('val-section'),
  matList: document.getElementById('mat-list'),
  slSun: document.getElementById('sl-sun'),
  slCant: document.getElementById('sl-cant'),
  slLouver: document.getElementById('sl-louver'),
  valSun: document.getElementById('val-sun'),
  valCant: document.getElementById('val-cant'),
  valLouver: document.getElementById('val-louver'),
  audioLabel: document.getElementById('audio-label'),
  btnSound: document.getElementById('btn-sound'),
  btnUpload: document.getElementById('btn-upload'),
  fileInput: document.getElementById('file-input'),
  btnAstraAudio: document.getElementById('btn-astra-audio'),
};

function syncStatus() {
  els.statusLine.textContent = state.status;
  els.statusLine.className = state.statusError ? 'status-line error' : 'status-line';
  if (state.hasServerKey) {
    els.apiKeyInput.placeholder = 'Server OPENAI_API_KEY configured (optional override)';
  }
}

function applySpecToUI(spec) {
  scene.applySpec(spec);
  const mat = MATERIALS[spec.material] || MATERIALS.travertine;
  document.body.classList.toggle('theme-dark', mat.uiTheme === 'dark');

  els.studyTitle.textContent = spec.title || 'Architectural Study';
  els.studyNote.textContent = spec.architectNote || '';
  els.kickerMat.textContent = mat.name.toUpperCase();

  els.slSun.value = spec.sunHour;
  els.slCant.value = spec.roofCantilever;
  els.slLouver.value = spec.louverAngle;

  els.studyTabs.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.study === spec.typology);
  });
  els.matList.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mat === spec.material);
  });
}

// Study tabs
els.studyTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-study]');
  if (!btn) return;
  const study = ARCHITECTURAL_STUDIES.find((s) => s.id === btn.dataset.study);
  if (study) applySpecToUI(study.spec);
});

// Camera tabs
els.camTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-cam]');
  if (!btn) return;
  scene.setCameraMode(btn.dataset.cam);
  els.camTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
});

// Studio toggle
els.btnStudio.addEventListener('click', () => {
  state.studioOpen = !state.studioOpen;
  els.studioSheet.classList.toggle('collapsed', !state.studioOpen);
  els.btnStudio.classList.toggle('active', state.studioOpen);
});

// Diagram controls: Explode, Section Cut, Assemble replay
els.btnAssemble.addEventListener('click', () => {
  els.slExplode.value = 0;
  scene.setExplode(0);
  scene.triggerAssembly();
});

els.slExplode.addEventListener('input', () => {
  scene.setExplode(Number(els.slExplode.value));
});

els.slSection.addEventListener('input', () => {
  scene.setSectionCut(Number(els.slSection.value));
});

// Material selection
els.matList.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mat]');
  if (!btn) return;
  const matId = btn.dataset.mat;
  const mat = MATERIALS[matId];
  scene.applySpec({ material: matId });
  document.body.classList.toggle('theme-dark', mat.uiTheme === 'dark');
  els.kickerMat.textContent = mat.name.toUpperCase();
  els.matList.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
});

// Daylight & tectonics sliders
els.slSun.addEventListener('input', () => {
  scene.applySpec({ sunHour: Number(els.slSun.value) });
});
els.slCant.addEventListener('input', () => {
  scene.applySpec({ roofCantilever: Number(els.slCant.value) });
});
els.slLouver.addEventListener('input', () => {
  scene.applySpec({ louverAngle: Number(els.slLouver.value) });
});

// GPT-6.3 Astra Design from Brief (with seamless local parametric fallback)
els.btnAstraDesign.addEventListener('click', async () => {
  if (state.busy) return;
  const brief = els.briefInput.value.trim();
  if (!brief) {
    state.status = 'Enter an architectural brief (e.g. "twisting concrete tower at dusk").';
    state.statusError = true;
    syncStatus();
    return;
  }

  state.busy = true;
  state.statusError = false;
  state.status = 'Consulting GPT-6.3 Astra…';
  els.btnAstraDesign.textContent = 'Designing…';
  syncStatus();

  try {
    const resp = await fetch('/api/astra-design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brief,
        apiKey: els.apiKeyInput.value.trim() || undefined,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Astra unavailable');
    applySpecToUI(data.spec);
    scene.triggerAssembly();
    state.status = `Designed live by ${data.model}.`;
    state.statusError = false;
  } catch (err) {
    // Instant local parametric interpreter so the studio always responds
    const localSpec = interpretBriefLocally(brief);
    applySpecToUI(localSpec);
    scene.triggerAssembly();
    state.status = `Built via local interpreter (${err.message}).`;
    state.statusError = false;
  } finally {
    state.busy = false;
    els.btnAstraDesign.textContent = 'Design with GPT-6.3 Astra';
    syncStatus();
  }
});

// Acoustic Soundscape & File Upload
els.btnSound.addEventListener('click', () => {
  if (audio.isPlaying && audio.mode === 'demo') {
    audio.pause();
    els.btnSound.textContent = 'Play Piano';
    els.audioLabel.textContent = 'IDLE';
  } else {
    audio.selectSoundscape('stillness', true);
    state.activeCues = SOUNDSCAPES[0].cues;
    state.activeCueIdx = -1;
    els.btnSound.textContent = 'Pause Sound';
    els.audioLabel.textContent = 'STILLNESS';
  }
});

els.btnUpload.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const info = await audio.loadFile(file);
    els.btnSound.textContent = 'Play Piano';
    els.audioLabel.textContent = info.name.slice(0, 14).toUpperCase();
    els.btnAstraAudio.style.display = 'block';
    state.status = `Attached "${info.name}". Click "Choreograph Audio with Astra 6.3" to direct daylight & louvers.`;
    state.statusError = false;
    syncStatus();
  } catch (err) {
    state.status = `Audio error: ${err.message}`;
    state.statusError = true;
    syncStatus();
  }
  els.fileInput.value = '';
});

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read audio file.'));
    reader.readAsDataURL(file);
  });
}

els.btnAstraAudio.addEventListener('click', async () => {
  if (state.busy || !audio.currentFile) return;
  state.busy = true;
  state.statusError = false;
  state.status = 'GPT-6.3 Astra is listening to your recording…';
  els.btnAstraAudio.textContent = 'Listening…';
  syncStatus();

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
    if (!resp.ok) throw new Error(data.error || 'Astra audio analysis failed.');
    applySpecToUI(data.spec);
    state.activeCues = data.cues || [];
    state.activeCueIdx = -1;
    state.status = `GPT-6.3 Astra scored ${state.activeCues.length} spatial daylight cues.`;
    state.statusError = false;
  } catch (err) {
    state.status = err.message;
    state.statusError = true;
  } finally {
    state.busy = false;
    els.btnAstraAudio.textContent = 'Choreograph Audio with Astra 6.3';
    syncStatus();
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyH') {
    state.hudHidden = !state.hudHidden;
    hudRoot.classList.toggle('hud-hidden', state.hudHidden);
  } else if (e.code === 'KeyE') {
    const next = scene.targetExplode > 0.5 ? 0 : 0.85;
    els.slExplode.value = next;
    scene.setExplode(next);
  }
});

applySpecToUI(ARCHITECTURAL_STUDIES[0].spec);
syncStatus();

let lastTs = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTs) * 0.001);
  lastTs = now;

  const features = audio.update();
  scene.update(dt, features);

  const tel = scene.getSunTelemetry();
  els.telTime.textContent = tel.timeStr;
  els.telAlt.textContent = `${tel.altDeg}°`;
  els.telSpan.textContent = `${tel.cantileverM}m`;
  els.valSun.textContent = tel.timeStr;
  els.valCant.textContent = `${tel.cantileverM}m`;
  els.valLouver.textContent = `${Math.round(scene.spec.louverAngle)}°`;
  els.valExplode.textContent = `${Math.round(scene.explodeAmount * 100)}%`;
  els.valSection.textContent =
    scene.sectionCut < 0.02 ? 'OFF' : `${Math.round(scene.sectionCut * 100)}%`;

  if (audio.isPlaying && state.activeCues.length > 0) {
    let idx = 0;
    for (let i = state.activeCues.length - 1; i >= 0; i--) {
      if (audio.currentTime >= state.activeCues[i].time) {
        idx = i;
        break;
      }
    }
    if (idx !== state.activeCueIdx) {
      state.activeCueIdx = idx;
      const c = state.activeCues[idx];
      scene.applySpec({
        sunHour: c.sunHour,
        louverAngle: c.louverAngle,
        louverWave: c.louverWave,
      });
      els.studyNote.textContent = c.note;
    }
  }
}

requestAnimationFrame(animate);
