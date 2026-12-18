import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const SCENES = [
  {
    id: 'tokyo',
    label: 'Tokyo',
    title: 'Littlest Tokyo',
    credit: 'Glen Fox — Artist-modeled architectural streetscape',
    url: './scenes/littlest_tokyo.glb',
    targetSize: 18,
    orbitPos: [18.5, 9.8, 21.5],
    orbitTarget: [0, 5.6, 0],
    walkPos: [4.8, 2.1, 8.2],
    walkYaw: 0.45,
    walkPitch: 0.12,
    exposure: 1.04,
    bgDay: 0xe6e8eb,
    bgDusk: 0x181c24,
  },
  {
    id: 'bath',
    label: 'Bathhouse',
    title: 'Daylight Bathhouse Interior',
    credit: 'Artist-modeled architectural interior',
    url: './scenes/bath_day.glb',
    targetSize: 16,
    orbitPos: [0.2, 2.1, 1.8],
    orbitTarget: [0, 1.2, -2.5],
    walkPos: [0.2, 1.75, 1.6],
    walkYaw: 0.0,
    walkPitch: -0.06,
    exposure: 1.1,
    bgDay: 0xe6e2da,
    bgDusk: 0x1e2128,
  },
  {
    id: 'pool',
    label: 'Pool',
    title: 'Courtyard Pool',
    credit: 'Artist-modeled architectural pool study',
    url: './scenes/pool.glb',
    targetSize: 16,
    orbitPos: [11.5, 7.2, 13.5],
    orbitTarget: [0, 0.8, 0],
    walkPos: [3.2, 1.7, 4.6],
    walkYaw: 0.55,
    walkPitch: -0.14,
    exposure: 1.05,
    bgDay: 0xe5e3dd,
    bgDusk: 0x1c2028,
  },
];

export class ArchitectureScene {
  constructor(container) {
    this.container = container;
    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6e2da);

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.08, 300);
    this.camera.position.set(4.2, 2.4, 5.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxDistance = 42;
    this.controls.minDistance = 0.6;
    this.controls.maxPolarAngle = Math.PI * 0.52;

    // Real Poly Haven photographic HDRIs (Day + Golden-Hour Dusk)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.hdrLoader = new RGBELoader();
    this.envMaps = { day: null, dusk: null };
    this.lightingMode = 'day';
    this._loadHDRIs();

    // Clean architectural sunlight + soft ambient fill
    this.sunLight = new THREE.DirectionalLight(0xfff5e6, 2.2);
    this.sunLight.position.set(12, 18, 10);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 60;
    const d = 16;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0xf6f3ee, 0x8b8278, 0.55);
    this.scene.add(this.hemiLight);

    // GLTF + local Draco loader
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.loadedScenes = {};
    this.activeSceneId = null;
    this.activeRoot = null;
    this.mixer = null;

    // First-person walk controls
    this.walkMode = false;
    this.walkYaw = 0;
    this.walkPitch = 0;
    this.walkKeys = {};
    this._dragging = false;
    this._lastPtr = { x: 0, y: 0 };
    this._initWalkControls();

    this.clock = new THREE.Clock();
    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);

    this._animate();
  }

  _loadHDRIs() {
    this.hdrLoader.load('./hdr/kloppenheim_06_puresky_1k.hdr', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.envMaps.day = this.pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      if (this.lightingMode === 'day') this._applyLighting('day');
    });
    this.hdrLoader.load('./hdr/qwantani_dusk_2_1k.hdr', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.envMaps.dusk = this.pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      if (this.lightingMode === 'dusk') this._applyLighting('dusk');
    });
  }

  setLightingMode(mode) {
    this.lightingMode = mode;
    this._applyLighting(mode);
  }

  _applyLighting(mode) {
    const meta = SCENES.find((s) => s.id === this.activeSceneId) || SCENES[0];
    const env = this.envMaps[mode];
    if (env) {
      this.scene.environment = env;
      this.scene.background = env;
      this.scene.backgroundBlurriness = 0.08;
    } else {
      this.scene.background = new THREE.Color(mode === 'dusk' ? meta.bgDusk : meta.bgDay);
    }
    if (mode === 'dusk') {
      this.sunLight.color.setHex(0xffb878);
      this.sunLight.intensity = 1.35;
      this.sunLight.position.set(-14, 7, 10);
      this.hemiLight.intensity = 0.35;
      this.renderer.toneMappingExposure = meta.exposure * 0.92;
    } else {
      this.sunLight.color.setHex(0xfff5e6);
      this.sunLight.intensity = 2.2;
      this.sunLight.position.set(12, 18, 10);
      this.hemiLight.intensity = 0.55;
      this.renderer.toneMappingExposure = meta.exposure;
    }
  }

  async loadScene(id, onStatus) {
    const meta = SCENES.find((s) => s.id === id) || SCENES[0];
    this.activeSceneId = meta.id;

    if (this.activeRoot) {
      this.scene.remove(this.activeRoot);
      this.activeRoot = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }

    if (!this.loadedScenes[meta.id]) {
      if (onStatus) onStatus('Loading 3D scene...');
      const gltf = await new Promise((resolve, reject) => {
        this.gltfLoader.load(meta.url, resolve, undefined, reject);
      });

      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z, 0.01);
      const scale = meta.targetSize / maxDim;

      const wrapper = new THREE.Group();
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      root.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      wrapper.add(root);

      this.loadedScenes[meta.id] = {
        wrapper,
        animations: gltf.animations || [],
      };
    }

    const entry = this.loadedScenes[meta.id];
    this.activeRoot = entry.wrapper;
    this.scene.add(this.activeRoot);

    if (entry.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(this.activeRoot);
      for (const clip of entry.animations) {
        this.mixer.clipAction(clip).play();
      }
    }

    this._applyLighting(this.lightingMode);

    if (this.walkMode) {
      this.enterWalkMode();
    } else {
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(...meta.orbitPos);
      this.controls.target.set(...meta.orbitTarget);
      this.controls.update();
    }

    if (onStatus) onStatus('');
    return meta;
  }

  _initWalkControls() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      this.walkKeys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.walkKeys[e.code] = false;
    });
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (!this.walkMode) return;
      this._dragging = true;
      this._lastPtr = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.walkMode || !this._dragging) return;
      const dx = e.clientX - this._lastPtr.x;
      const dy = e.clientY - this._lastPtr.y;
      this._lastPtr = { x: e.clientX, y: e.clientY };
      this.walkYaw -= dx * 0.004;
      this.walkPitch = Math.max(-1.1, Math.min(1.1, this.walkPitch - dy * 0.0035));
    });
    window.addEventListener('pointerup', () => {
      this._dragging = false;
    });
  }

  enterWalkMode() {
    const meta = SCENES.find((s) => s.id === this.activeSceneId) || SCENES[0];
    this.walkMode = true;
    this.controls.enabled = false;
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...meta.walkPos);
    this.walkYaw = meta.walkYaw;
    this.walkPitch = meta.walkPitch;
  }

  exitWalkMode() {
    const meta = SCENES.find((s) => s.id === this.activeSceneId) || SCENES[0];
    this.walkMode = false;
    this.controls.enabled = true;
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...meta.orbitPos);
    this.controls.target.set(...meta.orbitTarget);
    this.controls.update();
  }

  _handleResize() {
    this.width = this.container.clientWidth || window.innerWidth;
    this.height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.mixer) {
      this.mixer.update(dt);
    }

    if (this.walkMode) {
      const speed = 4.2 * dt;
      const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
      const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));

      if (this.walkKeys.KeyW || this.walkKeys.ArrowUp) this.camera.position.addScaledVector(forward, speed);
      if (this.walkKeys.KeyS || this.walkKeys.ArrowDown) this.camera.position.addScaledVector(forward, -speed);
      if (this.walkKeys.KeyA || this.walkKeys.ArrowLeft) this.camera.position.addScaledVector(right, -speed);
      if (this.walkKeys.KeyD || this.walkKeys.ArrowRight) this.camera.position.addScaledVector(right, speed);
      if (this.walkKeys.KeyE) this.camera.position.y += speed * 0.65;
      if (this.walkKeys.KeyQ) this.camera.position.y = Math.max(0.5, this.camera.position.y - speed * 0.65);

      const target = this.camera.position.clone().add(
        new THREE.Vector3(
          -Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
          Math.sin(this.walkPitch),
          -Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
        )
      );
      this.camera.lookAt(target);
    } else {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
  }
}
