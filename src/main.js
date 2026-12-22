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
  drawerOpen: false,
  hudHidden: false,
  hasServerKey: false,
  serverKeyFailed: false,
  busy: false,
  status: '',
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
  <header class="gallery-top">
    <div class="wordmark">
      <h1>Edifice</h1>
      <p id="study-title">FORT-01 — Reinforced Command Bunker</p>
      <div id="study-meta" style="margin-top:3px;font-size:11.5px;color:rgba(23,22,20,0.62);letter-spacing:0.01em;"></div>
    </div>
    <div style="display:flex;align-items:center;gap:18px;pointer-events:auto;">
      <span id="interact-hint" style="font-size:11.5px;color:#6b675e;letter-spacing:0.01em;"></span>
      <button class="controls-trigger active" id="btn-spec">Spec Sheet</button>
      <button class="controls-trigger" id="btn-walk">Walk Inside</button>
      <button class="controls-trigger" id="btn-controls">Controls</button>
    </div>
  </header>

  <aside class="research-panel" id="research-panel">
    <div class="rp-code" id="rp-code">FORT-01 // C3I-BUNKER</div>
    <div class="rp-class" id="rp-class">Hardened Command &amp; Control</div>
    <dl class="rp-grid">
      <dt>Concrete</dt><dd id="rp-concrete">C50/60 Fiber-Reinforced</dd>
      <dt>Section</dt><dd id="rp-wall">1.85 m sloped + 2.4 m roof</dd>
      <dt>Blast Load</dt><dd id="rp-blast">350 kPa peak overpressure</dd>
      <dt>Footprint</dt><dd id="rp-footprint">22.4 m × 14.8 m</dd>
      <dt>Elevation</dt><dd id="rp-elev">6.4 m above grade</dd>
    </dl>
    <div class="rp-sub">Interior Zones</div>
    <ul class="rp-zones" id="rp-zones"></ul>
    <div class="rp-sub">Engineering Notes</div>
    <p class="rp-notes" id="rp-notes"></p>
    <div class="rp-tools">
      <button class="rp-btn" id="rp-btn-section">Section Cut</button>
      <button class="rp-btn" id="rp-btn-explode">Explode Layers</button>
    </div>
  </aside>

  <div class="walk-hud hidden" id="walk-hud">
    <span>WASD / Arrows to walk · Drag to look · Click blast doors &amp; shutters</span>
    <button id="btn-floor-down">Floor ↓</button>
    <button id="btn-floor-up">Floor ↑</button>
    <button id="btn-exit-walk">Exit</button>
  </div>

  <div class="bottom-dock">
    <form class="prompt-bar" id="prompt-form">
      <input
        type="text"
        id="quick-prompt"
        placeholder="Describe a military structure — e.g. underground command bunker with helipad & radar, coastal naval drydock…"
        autocomplete="off"
      />
      <button type="submit" id="btn-quick-build">Build</button>
    </form>
    <nav class="study-bar" id="study-tabs">
      ${ARCHITECTURAL_STUDIES.map(
        (s, i) =>
          `<button class="study-link ${i === 0 ? 'active' : ''}" data-study="${s.id}">${s.label}</button>`
      ).join('')}
    </nav>
  </div>

  <aside class="drawer collapsed" id="drawer">
    <div class="drawer-group">
      <div class="group-head"><span>Material</span></div>
      <div class="pill-row" id="mat-list">
        ${Object.values(MATERIALS)
          .map(
            (m, idx) =>
              `<button class="pill ${idx === 0 ? 'active' : ''}" data-mat="${m.id}">${m.name.split(' ')[1] || m.name}</button>`
          )
          .join('')}
      </div>
    </div>

    <div class="drawer-group">
      <div class="group-head"><span>Camera</span></div>
      <div class="pill-row four" id="cam-tabs">
        <button class="pill active" data-cam="orbit">Eye</button>
        <button class="pill" data-cam="elevation">Front</button>
        <button class="pill" data-cam="axon">Axon</button>
        <button class="pill" data-cam="auto">Orbit</button>
      </div>
    </div>

    <div class="drawer-group">
      <div class="group-head"><span>Light &amp; Form</span></div>
      <div class="slider-item">
        <div class="slider-top"><span>Time of day</span><span id="val-sun">15:36</span></div>
        <input type="range" id="sl-sun" min="6.5" max="18.8" step="0.1" value="15.6" />
      </div>
      <div class="slider-item">
        <div class="slider-top"><span>Cantilever</span><span id="val-cant">6.7m</span></div>
        <input type="range" id="sl-cant" min="0.72" max="1.38" step="0.02" value="1.05" />
      </div>
      <div class="slider-item">
        <div class="slider-top"><span>Louvers</span><span id="val-louver">24°</span></div>
        <input type="range" id="sl-louver" min="0" max="80" step="1" value="24" />
      </div>
    </div>

    <div class="drawer-group">
      <div class="group-head">
        <span>Section &amp; Layers</span>
        <button class="ghost-btn" id="btn-assemble" style="padding:2px 8px;">Replay</button>
      </div>
      <div class="slider-item">
        <div class="slider-top"><span>Explode</span><span id="val-explode">0%</span></div>
        <input type="range" id="sl-explode" min="0" max="1" step="0.01" value="0" />
      </div>
      <div class="slider-item">
        <div class="slider-top"><span>Section cut</span><span id="val-section">Off</span></div>
        <input type="range" id="sl-section" min="0" max="1" step="0.01" value="0" />
      </div>
    </div>

    <div class="drawer-group">
      <div class="group-head"><span>Brief (GPT-6.3 Astra)</span></div>
      <textarea
        id="brief-input"
        class="brief-box"
        placeholder="Describe a space, e.g. dark quartzite bathhouse at dusk…"
      ></textarea>
      <input
        type="password"
        id="api-key-input"
        class="key-box"
        placeholder="OpenAI API key (optional)"
        autocomplete="off"
      />
      <button class="primary-btn" id="btn-astra-design">Generate study</button>
      <div class="status-note" id="status-line"></div>
    </div>

    <div class="drawer-group">
      <div class="group-head"><span>Sound</span></div>
      <div class="row-2">
        <button class="ghost-btn" id="btn-sound">Play piano</button>
        <button class="ghost-btn" id="btn-upload">Attach audio</button>
        <input type="file" id="file-input" accept="audio/*" style="display:none;" />
      </div>
      <button class="ghost-btn" id="btn-astra-audio" style="display:none;">
        Score audio with Astra
      </button>
    </div>
  </aside>
`;

const interactHintEl = document.getElementById('interact-hint');
scene.onInteractHint = (text) => {
  if (interactHintEl) interactHintEl.textContent = text || '';
};

const els = {
  studyTitle: document.getElementById('study-title'),
  studyMeta: document.getElementById('study-meta'),
  promptForm: document.getElementById('prompt-form'),
  quickPrompt: document.getElementById('quick-prompt'),
  btnQuickBuild: document.getElementById('btn-quick-build'),
  studyTabs: document.getElementById('study-tabs'),
  camTabs: document.getElementById('cam-tabs'),
  btnWalk: document.getElementById('btn-walk'),
  walkHud: document.getElementById('walk-hud'),
  btnFloorUp: document.getElementById('btn-floor-up'),
  btnFloorDown: document.getElementById('btn-floor-down'),
  btnExitWalk: document.getElementById('btn-exit-walk'),
  btnControls: document.getElementById('btn-controls'),
  drawer: document.getElementById('drawer'),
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
  btnSound: document.getElementById('btn-sound'),
  btnUpload: document.getElementById('btn-upload'),
  fileInput: document.getElementById('file-input'),
  btnAstraAudio: document.getElementById('btn-astra-audio'),
};

function syncStatus() {
  els.statusLine.textContent = state.status;
  els.statusLine.className = state.statusError ? 'status-note error' : 'status-note';
}

function cleanTitle(raw) {
  return (raw || 'Architectural Study').replace(/^Study\s+\d+\s+[—-]\s+/i, '');
}

function applySpecToUI(spec) {
  scene.applySpec(spec);
  const mat = MATERIALS[spec.material] || MATERIALS.travertine;
  document.body.classList.toggle('theme-dark', mat.uiTheme === 'dark');

  els.studyTitle.textContent = cleanTitle(spec.title);
  els.studyMeta.textContent = spec.typology === 'custom' ? (spec.architectNote || '') : '';
  els.slSun.value = spec.sunHour;
  els.slCant.value = spec.roofCantilever;
  els.slLouver.value = spec.louverAngle;

  // Populate engineering research spec sheet
  const r = spec.research || DEFAULT_SPEC.research;
  const setText = (id, val) => { const n = document.getElementById(id); if (n) n.textContent = val || ''; };
  setText('rp-code', r.designation);
  setText('rp-class', r.classification);
  setText('rp-concrete', r.concreteGrade);
  setText('rp-wall', r.wallThickness);
  setText('rp-blast', r.blastRating);
  setText('rp-footprint', r.footprint);
  setText('rp-elev', r.elevation);
  setText('rp-notes', r.researchNotes);
  const zonesEl = document.getElementById('rp-zones');
  if (zonesEl) {
    zonesEl.innerHTML = (r.interiorZones || []).map((z) => `<li>${z}</li>`).join('');
  }

  els.studyTabs.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.study === spec.typology);
  });
  els.matList.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mat === spec.material);
  });
}

els.studyTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-study]');
  if (!btn) return;
  const study = ARCHITECTURAL_STUDIES.find((s) => s.id === btn.dataset.study);
  if (study) applySpecToUI(study.spec);
});

els.camTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-cam]');
  if (!btn) return;
  scene.setCameraMode(btn.dataset.cam);
  els.camTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
});

function setWalkUI(active) {
  els.walkHud.classList.toggle('hidden', !active);
  els.btnWalk.textContent = active ? 'Exit Walk' : 'Walk Inside';
  els.btnWalk.classList.toggle('active', active);
  const rp = document.getElementById('research-panel');
  if (rp && active) {
    rp.classList.add('collapsed');
    document.getElementById('btn-spec')?.classList.remove('active');
  }
}

els.btnWalk.addEventListener('click', () => {
  if (scene.walkMode) {
    scene.exitWalkMode();
    setWalkUI(false);
  } else {
    scene.enterWalkMode();
    setWalkUI(true);
  }
});

els.btnExitWalk.addEventListener('click', () => {
  scene.exitWalkMode();
  setWalkUI(false);
});
els.btnFloorUp.addEventListener('click', () => scene.stepWalkFloor(1));
els.btnFloorDown.addEventListener('click', () => scene.stepWalkFloor(-1));

els.btnControls.addEventListener('click', () => {
  state.drawerOpen = !state.drawerOpen;
  els.drawer.classList.toggle('collapsed', !state.drawerOpen);
  els.btnControls.classList.toggle('active', state.drawerOpen);
});

els.btnAssemble.addEventListener('click', () => {
  els.slExplode.value = 0;
  scene.setExplode(0);
  scene.triggerAssembly();
});

els.slExplode.addEventListener('input', () => scene.setExplode(Number(els.slExplode.value)));
els.slSection.addEventListener('input', () => scene.setSectionCut(Number(els.slSection.value)));

els.matList.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-mat]');
  if (!btn) return;
  const matId = btn.dataset.mat;
  const mat = MATERIALS[matId];
  scene.applySpec({ material: matId });
  document.body.classList.toggle('theme-dark', mat.uiTheme === 'dark');
  els.matList.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
});

els.slSun.addEventListener('input', () => scene.applySpec({ sunHour: Number(els.slSun.value) }));
els.slCant.addEventListener('input', () => scene.applySpec({ roofCantilever: Number(els.slCant.value) }));
els.slLouver.addEventListener('input', () => scene.applySpec({ louverAngle: Number(els.slLouver.value) }));

async function generateFromBrief(rawBrief) {
  if (state.busy) return;
  const brief = (rawBrief || '').trim();
  if (!brief) return;

  const userKey = els.apiKeyInput.value.trim();
  if (!userKey && (!state.hasServerKey || state.serverKeyFailed)) {
    applySpecToUI(interpretBriefLocally(brief));
    state.status = 'Built locally.';
    syncStatus();
    return;
  }

  state.busy = true;
  state.statusError = false;
  state.status = 'Designing…';
  els.btnQuickBuild.textContent = 'Building…';
  syncStatus();

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    const resp = await fetch('/api/astra-design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        brief,
        apiKey: userKey || undefined,
      }),
    });
    clearTimeout(timer);
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Astra unavailable');
    applySpecToUI(data.spec);
    state.status = `Generated with ${data.model}.`;
  } catch (err) {
    if (!userKey) state.serverKeyFailed = true;
    applySpecToUI(interpretBriefLocally(brief));
    state.status = 'Built locally.';
  } finally {
    state.busy = false;
    els.btnQuickBuild.textContent = 'Build';
    syncStatus();
  }
}

els.promptForm.addEventListener('submit', (e) => {
  e.preventDefault();
  generateFromBrief(els.quickPrompt.value);
});

els.btnAstraDesign.addEventListener('click', () => {
  generateFromBrief(els.briefInput.value);
});

els.btnSound.addEventListener('click', () => {
  if (audio.isPlaying && audio.mode === 'demo') {
    audio.pause();
    els.btnSound.textContent = 'Play piano';
  } else {
    audio.selectSoundscape('stillness', true);
    state.activeCues = SOUNDSCAPES[0].cues;
    state.activeCueIdx = -1;
    els.btnSound.textContent = 'Pause piano';
  }
});

els.btnUpload.addEventListener('click', () => els.fileInput.click());
els.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    await audio.loadFile(file);
    els.btnSound.textContent = 'Play piano';
    els.btnAstraAudio.style.display = 'block';
    state.status = `Loaded ${file.name}.`;
    state.statusError = false;
    syncStatus();
  } catch (err) {
    state.status = err.message;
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
  state.status = 'Listening…';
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
    if (!resp.ok) throw new Error(data.error || 'Astra audio failed.');
    applySpecToUI(data.spec);
    state.activeCues = data.cues || [];
    state.activeCueIdx = -1;
    state.status = `Scored ${state.activeCues.length} daylight cues.`;
    state.statusError = false;
  } catch (err) {
    state.status = err.message;
    state.statusError = true;
  } finally {
    state.busy = false;
    syncStatus();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape' && scene.walkMode) {
    scene.exitWalkMode();
    setWalkUI(false);
  } else if (e.code === 'KeyH') {
    state.hudHidden = !state.hudHidden;
    hudRoot.classList.toggle('hud-hidden', state.hudHidden);
  } else if (e.code === 'KeyE') {
    const next = scene.targetExplode > 0.5 ? 0 : 0.85;
    els.slExplode.value = next;
    scene.setExplode(next);
  }
});

// Research Spec Sheet toggle & quick Section / Explode tools
const researchPanel = document.getElementById('research-panel');
const btnSpec = document.getElementById('btn-spec');
const rpBtnSection = document.getElementById('rp-btn-section');
const rpBtnExplode = document.getElementById('rp-btn-explode');

if (btnSpec && researchPanel) {
  btnSpec.addEventListener('click', () => {
    const collapsed = researchPanel.classList.toggle('collapsed');
    btnSpec.classList.toggle('active', !collapsed);
  });
}
if (rpBtnSection) {
  rpBtnSection.addEventListener('click', () => {
    const next = scene.targetSection > 0.1 ? 0 : 0.48;
    els.slSection.value = next;
    scene.setSectionCut(next);
    rpBtnSection.classList.toggle('active', next > 0.1);
  });
}
if (rpBtnExplode) {
  rpBtnExplode.addEventListener('click', () => {
    const next = scene.targetExplode > 0.2 ? 0 : 0.82;
    els.slExplode.value = next;
    scene.setExplode(next);
    rpBtnExplode.classList.toggle('active', next > 0.2);
  });
}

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
  els.valSun.textContent = tel.timeStr;
  els.valCant.textContent = `${tel.cantileverM}m`;
  els.valLouver.textContent = `${Math.round(scene.spec.louverAngle)}°`;
  els.valExplode.textContent = `${Math.round(scene.explodeAmount * 100)}%`;
  els.valSection.textContent =
    scene.sectionCut < 0.02 ? 'Off' : `${Math.round(scene.sectionCut * 100)}%`;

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
    }
  }
}

requestAnimationFrame(animate);
