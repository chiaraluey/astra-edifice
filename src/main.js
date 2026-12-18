import './styles.css';
import { ArchitectureScene, SCENES } from './architectureScene.js';

const canvasRoot = document.getElementById('canvas-root');
const hudRoot = document.getElementById('hud-root');

const scene = new ArchitectureScene(canvasRoot);

hudRoot.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <span class="brand-name">Edifice</span>
      <nav class="scene-nav" aria-label="Scenes">
        ${SCENES.map(
          (s, i) =>
            `<button class="nav-link${i === 0 ? ' active' : ''}" data-scene="${s.id}">${s.label}</button>`
        ).join('')}
      </nav>
    </div>
    <div class="actions">
      <button class="nav-link" id="btn-walk">Walk</button>
      <button class="nav-link" id="btn-light">Dusk</button>
    </div>
  </header>

  <footer class="bottombar">
    <span class="caption" id="scene-caption"></span>
    <span class="hint" id="nav-hint">Drag to orbit · Scroll to zoom</span>
  </footer>
`;

const els = {
  navButtons: Array.from(document.querySelectorAll('[data-scene]')),
  btnWalk: document.getElementById('btn-walk'),
  btnLight: document.getElementById('btn-light'),
  caption: document.getElementById('scene-caption'),
  hint: document.getElementById('nav-hint'),
};

function updateWalkUI(active) {
  els.btnWalk.textContent = active ? 'Orbit' : 'Walk';
  els.btnWalk.classList.toggle('active', active);
  els.hint.textContent = active
    ? 'W/A/S/D or Arrows to walk · Q/E height · Drag to look · Esc to orbit'
    : 'Drag to orbit · Scroll to zoom';
}

async function selectScene(id) {
  els.navButtons.forEach((b) => b.classList.toggle('active', b.dataset.scene === id));
  const meta = await scene.loadScene(id, (status) => {
    if (status) els.caption.textContent = status;
  });
  els.caption.textContent = `${meta.title} — ${meta.credit}`;
}

els.navButtons.forEach((btn) => {
  btn.addEventListener('click', () => selectScene(btn.dataset.scene));
});

els.btnWalk.addEventListener('click', () => {
  if (scene.walkMode) {
    scene.exitWalkMode();
    updateWalkUI(false);
  } else {
    scene.enterWalkMode();
    updateWalkUI(true);
  }
});

els.btnLight.addEventListener('click', () => {
  const next = scene.lightingMode === 'day' ? 'dusk' : 'day';
  scene.setLightingMode(next);
  els.btnLight.textContent = next === 'day' ? 'Dusk' : 'Day';
  document.body.classList.toggle('is-dusk', next === 'dusk');
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && scene.walkMode) {
    scene.exitWalkMode();
    updateWalkUI(false);
  }
});

selectScene('tokyo');
