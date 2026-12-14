import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_SPEC, MATERIALS } from './astraScores.js';

// Procedural tactile architectural concrete / travertine texture
function createArchitecturalTexture(kind = 'travertine') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle mineral noise
  const img = ctx.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * (kind === 'concrete' ? 18 : 14);
    const v = Math.max(0, Math.min(255, 240 + n));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  if (kind === 'concrete') {
    // Board-formed horizontal formwork seams & subtle tie-rod holes
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let y = 32; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Travertine / stone ashlar course lines
    ctx.strokeStyle = 'rgba(0,0,0,0.065)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 512; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (y / 48) % 2 === 0 ? 0 : 64;
      for (let x = offset; x < 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 48);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export class ArchitectureScene {
  constructor(container) {
    this.container = container;
    this.spec = { ...DEFAULT_SPEC };
    this.targetSpec = { ...DEFAULT_SPEC };
    this.materialPalette = MATERIALS[this.spec.material];
    this.cameraMode = 'orbit'; // 'orbit' | 'elevation' | 'axon' | 'auto'
    this._userInteracting = false;
    this.time = 0;

    this._initRenderer();
    this._initScene();
    this._initMaterials();
    this._initSitePlinth();
    this._buildAllTypologies();

    this._tmpColor = new THREE.Color();
    this._boundResize = () => this.resize();
    window.addEventListener('resize', this._boundResize);

    this.applySpec(DEFAULT_SPEC, true);
  }

  getCanvas() {
    return this.renderer.domElement;
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(this.materialPalette.fog, 75, 210);

    // Subtle studio IBL for realistic glass & water reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      36, // Architectural lens (longer focal length = cleaner vertical lines, less distortion!)
      window.innerWidth / window.innerHeight,
      0.5,
      360
    );
    this.camera.position.set(40, 21, 44);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 120;
    this.controls.target.set(0, 4.2, 0);

    this.controls.addEventListener('start', () => {
      this._userInteracting = true;
    });
    this.controls.addEventListener('end', () => {
      this._userInteracting = false;
    });

    // Sky gradient dome (architectural daylight sky)
    this.skyUniforms = {
      uTop: { value: new THREE.Color(this.materialPalette.skyTop) },
      uHorizon: { value: new THREE.Color(this.materialPalette.skyHorizon) },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        varying vec3 vWorld;
        void main() {
          vec3 dir = normalize(vWorld);
          float h = clamp(dir.y * 1.8, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), skyMat));

    // Daylight Rig: Hemisphere + Shadow-casting Sun + Warm Interior Gallery Light
    this.hemiLight = new THREE.HemisphereLight(
      this.materialPalette.hemiSky,
      this.materialPalette.hemiGround,
      0.85
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(this.materialPalette.sunColor, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Subtle cool sky fill opposite the sun
    this.fillLight = new THREE.DirectionalLight('#cad9ea', 0.45);
    this.fillLight.position.set(-30, 18, -25);
    this.scene.add(this.fillLight);

    // Warm recessed architectural interior light (spills onto courtyard/pool at dusk)
    this.interiorLight = new THREE.PointLight(this.materialPalette.interiorGlow, 18, 42, 1.6);
    this.interiorLight.position.set(0, 4.8, 0);
    this.scene.add(this.interiorLight);
  }

  _initMaterials() {
    this.stoneTex = createArchitecturalTexture('travertine');
    this.concreteTex = createArchitecturalTexture('concrete');

    this.primaryStoneMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.primaryStone,
      map: this.stoneTex,
      roughness: 0.84,
      metalness: 0.04,
    });

    this.secondaryStoneMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.secondaryStone,
      map: this.stoneTex,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.accentMetalMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.accentMetal,
      roughness: 0.42,
      metalness: 0.55,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: this.materialPalette.glassTint,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.45,
      ior: 1.5,
      depthWrite: false,
    });

    this.warmInteriorMat = new THREE.MeshStandardMaterial({
      color: '#f5ead6',
      emissive: this.materialPalette.interiorGlow,
      emissiveIntensity: 0.45,
      roughness: 0.9,
      metalness: 0.0,
    });

    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: this.materialPalette.water,
      roughness: 0.06,
      metalness: 0.35,
      reflectivity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });

    this.groundMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.ground,
      roughness: 0.96,
      metalness: 0.0,
    });
  }

  _addBox(parent, w, h, d, x, y, z, mat, cast = true, receive = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  _initSitePlinth() {
    // Infinite calm studio ground plane receiving shadows
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle architectural site grid (hairline drafting lines on ground)
    const grid = new THREE.GridHelper(120, 30, 0x8a857d, 0x8a857d);
    grid.position.y = 0.01;
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    this.scene.add(grid);
    this.siteGrid = grid;

    // Monumental stepped architectural plinth (site model base)
    this.plinthGroup = new THREE.Group();
    this._addBox(this.plinthGroup, 42, 0.5, 32, 0, 0.25, 0, this.secondaryStoneMat, true, true);
    this._addBox(this.plinthGroup, 38, 0.45, 28, 0, 0.72, 0, this.primaryStoneMat, true, true);
    this.scene.add(this.plinthGroup);
  }

  _buildAllTypologies() {
    this.pavilionGroup = this._buildWaterPavilion();
    this.galleryGroup = this._buildCantileverGallery();
    this.cloisterGroup = this._buildCourtyardCloister();

    this.scene.add(this.pavilionGroup, this.galleryGroup, this.cloisterGroup);
  }

  // ==================== STUDY 1: WATER PAVILION (ANDO / MIES) ====================
  _buildWaterPavilion() {
    const g = new THREE.Group();

    // Sunken reflecting pool along front half of plinth
    const basin = this._addBox(g, 34.5, 0.14, 12.2, 0, 0.96, 6.4, this.waterMat, false, true);
    this.pavilionWater = basin;
    // Crisp pool coping curb
    this._addBox(g, 35.0, 0.22, 0.35, 0, 1.0, 12.6, this.primaryStoneMat);
    this._addBox(g, 35.0, 0.22, 0.35, 0, 1.0, 0.2, this.primaryStoneMat);

    // Stepping stones across the reflecting pool
    for (let i = 0; i < 5; i++) {
      this._addBox(g, 2.2, 0.18, 1.3, -9.5 + i * 2.5, 1.01, 6.8, this.primaryStoneMat);
    }

    // Elevated gallery deck (rear half)
    this._addBox(g, 34, 0.6, 13.5, 0, 1.25, -6.2, this.primaryStoneMat);

    // Sculptural grand entry steps leading up from pool terrace
    for (let s = 0; s < 4; s++) {
      this._addBox(g, 9.5, 0.16, 0.65, -7.5, 1.02 + s * 0.15, 0.5 - s * 0.58, this.primaryStoneMat);
    }

    // Monolithic feature wall (Tadao Ando style screen wall with vertical light slit)
    this._addBox(g, 11.5, 7.0, 0.65, -10.8, 5.0, -11.4, this.primaryStoneMat);
    this._addBox(g, 11.5, 7.0, 0.65, 10.8, 5.0, -11.4, this.primaryStoneMat);
    // Warm recessed inner gallery wall
    this._addBox(g, 10.5, 6.2, 0.35, 0, 4.65, -11.6, this.warmInteriorMat, false, true);

    // Glazed gallery enclosure + slender dark bronze mullions
    this._addBox(g, 24.5, 6.4, 0.12, 0, 4.75, -0.6, this.glassMat, false, false);
    this._addBox(g, 0.12, 6.4, 10.8, -12.2, 4.75, -6.0, this.glassMat, false, false);
    this._addBox(g, 0.12, 6.4, 10.8, 12.2, 4.75, -6.0, this.glassMat, false, false);

    // Rhythmic Perimeter Colonnade Piers
    this.pavilionPiers = [];
    const pierCount = 10;
    for (let i = 0; i < pierCount; i++) {
      const x = -15.5 + (i / (pierCount - 1)) * 31.0;
      const pFront = this._addBox(g, 0.52, 7.2, 0.52, x, 4.8, 1.6, this.primaryStoneMat);
      const pBack = this._addBox(g, 0.52, 7.2, 0.52, x, 4.8, -11.8, this.secondaryStoneMat);
      this.pavilionPiers.push(pFront, pBack);
    }

    // 32 Kinetic Brise-Soleil Architectural Louvers along south glazed facade
    this.pavilionLouvers = [];
    const louverGeo = new THREE.BoxGeometry(0.11, 6.3, 0.85);
    const louverCount = 32;
    for (let i = 0; i < louverCount; i++) {
      const x = -13.6 + (i / (louverCount - 1)) * 27.2;
      const blade = new THREE.Mesh(louverGeo, this.accentMetalMat);
      blade.position.set(x, 4.75, 0.45);
      blade.castShadow = true;
      blade.receiveShadow = true;
      g.add(blade);
      this.pavilionLouvers.push(blade);
    }

    // Coffered Cantilevered Roof Slab with Carved Rectangular Light Oculus
    this.pavilionRoof = new THREE.Group();
    this.pavilionRoof.position.y = 8.45;
    // Left, right, front, back roof segments forming a real open-sky light oculus over the pool/terrace
    this._addBox(this.pavilionRoof, 13.5, 0.72, 18.5, -12.5, 0, -2.2, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 13.5, 0.72, 18.5, 12.5, 0, -2.2, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 12.0, 0.72, 5.2, 0, 0, -8.85, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 12.0, 0.72, 5.2, 0, 0, 4.45, this.primaryStoneMat);
    // Crisp bronze fascia trim around oculus opening
    this._addBox(this.pavilionRoof, 11.8, 0.16, 0.16, 0, -0.34, -6.2, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 11.8, 0.16, 0.16, 0, -0.34, 1.8, this.accentMetalMat);
    // Thin sculptural roof canopy fin
    this._addBox(this.pavilionRoof, 39.2, 0.14, 18.8, 0, 0.42, -2.2, this.secondaryStoneMat);
    g.add(this.pavilionRoof);

    return g;
  }

  // ==================== STUDY 2: CANTILEVERED GALLERY ====================
  _buildCantileverGallery() {
    const g = new THREE.Group();

    // Reflecting edge pool on right
    this._addBox(g, 14, 0.14, 24, 10.5, 0.96, 0, this.waterMat, false, true);

    // Level 1: Ground exhibition hall (anchored left-center)
    this._addBox(g, 19, 4.6, 12, -5.5, 3.25, -2.5, this.primaryStoneMat);
    this._addBox(g, 15, 3.6, 0.14, -5.5, 3.2, 3.6, this.glassMat, false, false);
    this._addBox(g, 14.5, 3.5, 0.3, -5.5, 3.2, -7.8, this.warmInteriorMat, false, true);

    // Level 2: Dramatically cantilevered upper gallery projecting +11m over the water!
    this.galleryCantilever = new THREE.Group();
    this.galleryCantilever.position.set(3.5, 7.6, 1.2);
    // Hollow structural concrete box (floor, ceiling, rear wall, end framing)
    this._addBox(this.galleryCantilever, 29, 0.65, 10.5, 0, -2.0, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 29, 0.75, 10.5, 0, 2.25, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 29, 4.1, 0.6, 0, 0.1, -4.95, this.secondaryStoneMat);
    this._addBox(this.galleryCantilever, 0.65, 4.1, 10.5, -14.2, 0.1, 0, this.primaryStoneMat);
    // Warm recessed interior gallery backdrop
    this._addBox(this.galleryCantilever, 26, 3.6, 0.25, 0, 0.1, -4.4, this.warmInteriorMat, false, true);
    // Full-length frameless glass wall
    this._addBox(this.galleryCantilever, 27.5, 3.7, 0.12, 0.5, 0.1, 4.8, this.glassMat, false, false);

    // 28 Kinetic vertical louvers along the cantilevered span
    this.galleryLouvers = [];
    const lGeo = new THREE.BoxGeometry(0.12, 3.75, 0.72);
    for (let i = 0; i < 28; i++) {
      const x = -12.5 + (i / 27) * 25.5;
      const b = new THREE.Mesh(lGeo, this.accentMetalMat);
      b.position.set(x, 0.1, 5.15);
      b.castShadow = true;
      b.receiveShadow = true;
      this.galleryCantilever.add(b);
      this.galleryLouvers.push(b);
    }
    g.add(this.galleryCantilever);

    // Level 3: Rooftop skylight clerestory pavilion
    this.galleryCrown = new THREE.Group();
    this.galleryCrown.position.set(-4.5, 11.5, -1.5);
    this._addBox(this.galleryCrown, 14, 2.4, 7.5, 0, 0, 0, this.secondaryStoneMat);
    this._addBox(this.galleryCrown, 15.2, 0.35, 8.6, 0, 1.35, 0, this.primaryStoneMat);
    g.add(this.galleryCrown);

    // Monumental exterior sculptural staircase climbing from plinth to level 2
    for (let i = 0; i < 16; i++) {
      this._addBox(
        g,
        3.2,
        0.24,
        0.72,
        -12.5 + i * 0.55,
        1.15 + i * 0.28,
        6.8,
        this.primaryStoneMat
      );
    }

    // Structural V-pier supporting the cantilevered beam
    this._addBox(g, 0.9, 5.6, 0.9, 2.5, 3.4, 4.8, this.secondaryStoneMat);
    this._addBox(g, 0.9, 5.6, 0.9, 2.5, 3.4, -3.5, this.secondaryStoneMat);

    return g;
  }

  // ==================== STUDY 3: COURTYARD CLOISTER (ZUMTHOR / SCARPA) ====================
  _buildCourtyardCloister() {
    const g = new THREE.Group();

    // Central sunken dark reflecting court
    this._addBox(g, 16.5, 0.14, 14.5, 0, 0.96, 0, this.waterMat, false, true);
    // Quiet floating stone sanctuary platform in the middle of the water
    this._addBox(g, 5.2, 0.32, 5.2, 0, 1.12, 0, this.primaryStoneMat);
    // Minimalist sculptural monolith bench/altar
    this._addBox(g, 2.6, 0.72, 0.75, 0, 1.62, 0, this.accentMetalMat);

    // Four-sided monumental peristyle cloister arcade
    const w = 13.0;
    const d = 10.5;
    const pierH = 6.8;

    // Outer solid cloister perimeter walls with recessed warm clerestory glow
    this._addBox(g, 31, pierH, 0.7, 0, 4.35, -d - 2.6, this.primaryStoneMat);
    this._addBox(g, 0.7, pierH, 26.2, -w - 2.6, 4.35, 0, this.primaryStoneMat);
    this._addBox(g, 0.7, pierH, 26.2, w + 2.6, 4.35, 0, this.primaryStoneMat);
    // Warm recessed inner cloister wall
    this._addBox(g, 27, 4.8, 0.25, 0, 3.9, -d - 2.1, this.warmInteriorMat, false, true);

    // Rhythmic stone arcade piers around all 4 sides of the water court
    for (let i = 0; i < 9; i++) {
      const x = -11.2 + (i / 8) * 22.4;
      this._addBox(g, 0.65, pierH, 0.65, x, 4.35, -d + 1.2, this.primaryStoneMat);
      this._addBox(g, 0.65, pierH, 0.65, x, 4.35, d - 1.2, this.primaryStoneMat);
    }
    for (let j = 1; j < 6; j++) {
      const z = -d + 1.2 + (j / 6) * (2 * d - 2.4);
      this._addBox(g, 0.65, pierH, 0.65, -11.2, 4.35, z, this.primaryStoneMat);
      this._addBox(g, 0.65, pierH, 0.65, 11.2, 4.35, z, this.primaryStoneMat);
    }

    // Continuous cloister roof ring framing open sky above the water court
    this.cloisterRoof = new THREE.Group();
    this.cloisterRoof.position.y = 8.05;
    this._addBox(this.cloisterRoof, 32.4, 0.8, 4.4, 0, 0, -d - 0.8, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 32.4, 0.8, 4.4, 0, 0, d + 0.8, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 4.4, 0.8, 22.0, -w - 0.8, 0, 0, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 4.4, 0.8, 22.0, w + 0.8, 0, 0, this.primaryStoneMat);

    // 18 Kinetic overhead skylight louvers spanning the courtyard opening
    this.cloisterLouvers = [];
    const skyLouverGeo = new THREE.BoxGeometry(0.16, 0.72, 18.0);
    for (let i = 0; i < 18; i++) {
      const x = -10.2 + (i / 17) * 20.4;
      const blade = new THREE.Mesh(skyLouverGeo, this.accentMetalMat);
      blade.position.set(x, 0.05, 0);
      blade.castShadow = true;
      blade.receiveShadow = true;
      this.cloisterRoof.add(blade);
      this.cloisterLouvers.push(blade);
    }
    g.add(this.cloisterRoof);

    return g;
  }

  // ==================== PUBLIC CONTROLS ====================
  applySpec(partialSpec, immediate = false) {
    this.targetSpec = { ...this.targetSpec, ...partialSpec };
    if (partialSpec.material && MATERIALS[partialSpec.material]) {
      this.materialPalette = MATERIALS[partialSpec.material];
      const tex = partialSpec.material === 'concrete' ? this.concreteTex : this.stoneTex;
      this.primaryStoneMat.map = tex;
      this.secondaryStoneMat.map = tex;
      this.primaryStoneMat.needsUpdate = true;
      this.secondaryStoneMat.needsUpdate = true;
    }
    if (immediate) {
      this.spec = { ...this.targetSpec };
      this._syncColors(1.0);
    }
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    if (mode === 'elevation') {
      this.camera.position.set(0, 7.2, 48);
      this.controls.target.set(0, 5.2, 0);
    } else if (mode === 'axon') {
      this.camera.position.set(42, 34, 42);
      this.controls.target.set(0, 4.0, 0);
    } else if (mode === 'orbit') {
      this.camera.position.set(40, 20, 44);
      this.controls.target.set(0, 4.5, 0);
    }
  }

  getSunTelemetry() {
    const h = this.spec.sunHour;
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const norm = Math.max(0, Math.min(1, (h - 6) / 14));
    const altDeg = Math.round(Math.sin(norm * Math.PI) * 62 + 6);
    return {
      timeStr: `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`,
      altDeg,
      azDeg: Math.round(this.spec.sunAzimuth),
      cantileverM: (this.spec.roofCantilever * 6.4).toFixed(1),
    };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _syncColors(rate) {
    const m = this.materialPalette;
    this.skyUniforms.uTop.value.lerp(this._tmpColor.set(m.skyTop), rate);
    this.skyUniforms.uHorizon.value.lerp(this._tmpColor.set(m.skyHorizon), rate);
    this.scene.fog.color.lerp(this._tmpColor.set(m.fog), rate);
    this.groundMat.color.lerp(this._tmpColor.set(m.ground), rate);
    this.primaryStoneMat.color.lerp(this._tmpColor.set(m.primaryStone), rate);
    this.secondaryStoneMat.color.lerp(this._tmpColor.set(m.secondaryStone), rate);
    this.accentMetalMat.color.lerp(this._tmpColor.set(m.accentMetal), rate);
    this.glassMat.color.lerp(this._tmpColor.set(m.glassTint), rate);
    this.waterMat.color.lerp(this._tmpColor.set(m.water), rate);
    this.warmInteriorMat.emissive.lerp(this._tmpColor.set(m.interiorGlow), rate);
    this.interiorLight.color.lerp(this._tmpColor.set(m.interiorGlow), rate);
    this.hemiLight.color.lerp(this._tmpColor.set(m.hemiSky), rate);
    this.hemiLight.groundColor.lerp(this._tmpColor.set(m.hemiGround), rate);
    this.sunLight.color.lerp(this._tmpColor.set(m.sunColor), rate);
  }

  // ==================== FRAME UPDATE ====================
  update(dt, audio) {
    this.time += dt;
    const { sub = 0, bass = 0, mid = 0, high = 0 } = audio || {};

    // Smoothly interpolate numeric spec parameters
    const rate = Math.min(1, dt * 3.2);
    this.spec.typology = this.targetSpec.typology;
    this.spec.material = this.targetSpec.material;
    ['sunHour', 'sunAzimuth', 'roofCantilever', 'elevationHeight', 'louverAngle', 'louverWave', 'oculusScale', 'interiorLight'].forEach(
      (k) => {
        this.spec[k] += (this.targetSpec[k] - this.spec[k]) * rate;
      }
    );

    this._syncColors(Math.min(1, dt * 2.8));

    // Toggle active typology cleanly
    this.pavilionGroup.visible = this.spec.typology === 'pavilion';
    this.galleryGroup.visible = this.spec.typology === 'gallery';
    this.cloisterGroup.visible = this.spec.typology === 'cloister';

    // Real solar position from sunHour (6..20) + subtle harmonic azimuth drift
    const normDay = Math.max(0.02, Math.min(0.98, (this.spec.sunHour - 6) / 14));
    const altRad = (Math.sin(normDay * Math.PI) * 58 + 7) * (Math.PI / 180);
    const azRad = ((this.spec.sunAzimuth + mid * 8) * Math.PI) / 180 + (normDay - 0.5) * 1.4;
    const dist = 68;
    this.sunLight.position.set(
      Math.cos(altRad) * Math.sin(azRad) * dist,
      Math.sin(altRad) * dist,
      Math.cos(altRad) * Math.cos(azRad) * dist
    );

    // Golden-hour sun warmth & intensity shift
    const duskFactor = 1 - Math.sin(normDay * Math.PI);
    const isDarkMat = this.materialPalette.uiTheme === 'dark';
    this.sunLight.intensity = (isDarkMat ? 1.55 : 2.35) * (0.55 + 0.5 * Math.sin(normDay * Math.PI));
    this.hemiLight.intensity = isDarkMat ? 0.55 : 0.85 - duskFactor * 0.25;

    // Warm interior architectural gallery glow (stronger at dusk + subtle high-frequency shimmer)
    const glowLevel = this.spec.interiorLight + duskFactor * 0.55 + high * 0.45;
    this.warmInteriorMat.emissiveIntensity = 0.2 + glowLevel * 0.95;
    this.interiorLight.intensity = 10 + glowLevel * 38;

    // Subtle physical architectural motion (louvers + structural roof cantilever breath)
    const baseLouverRad = (this.spec.louverAngle * Math.PI) / 180;
    const waveAmp = this.spec.louverWave * (0.28 + mid * 0.85);
    const roofBreath = (sub * 0.45 + bass * 0.25) * 0.65;

    if (this.pavilionGroup.visible) {
      this.pavilionRoof.position.y = 8.45 * this.spec.elevationHeight + roofBreath;
      this.pavilionRoof.scale.set(this.spec.roofCantilever, 1, 0.9 + this.spec.oculusScale * 0.12);
      this.pavilionLouvers.forEach((blade, i) => {
        const phase = Math.sin(this.time * 0.95 + i * 0.24);
        blade.rotation.y = baseLouverRad + phase * waveAmp;
      });
    }

    if (this.galleryGroup.visible) {
      this.galleryCantilever.position.x = 3.5 + (this.spec.roofCantilever - 1.0) * 5.0 + bass * 0.55;
      this.galleryCantilever.position.y = 7.6 * this.spec.elevationHeight + roofBreath * 0.7;
      this.galleryCrown.position.y = 11.5 * this.spec.elevationHeight + roofBreath * 0.9;
      this.galleryLouvers.forEach((blade, i) => {
        const phase = Math.sin(this.time * 0.85 + i * 0.26);
        blade.rotation.y = baseLouverRad + phase * waveAmp;
      });
    }

    if (this.cloisterGroup.visible) {
      this.cloisterRoof.position.y = 8.05 * this.spec.elevationHeight + roofBreath * 0.5;
      this.cloisterLouvers.forEach((blade, i) => {
        const phase = Math.sin(this.time * 0.75 + i * 0.3);
        blade.rotation.z = baseLouverRad * 0.85 + phase * waveAmp;
      });
    }

    // Slow dignified architectural camera orbit when in 'auto' mode
    if (this.cameraMode === 'auto' && !this._userInteracting) {
      const a = this.time * 0.11;
      const r = 48;
      this.camera.position.lerp(
        new THREE.Vector3(Math.cos(a) * r, 16.5 + Math.sin(this.time * 0.2) * 3.5, Math.sin(a) * r),
        Math.min(1, dt * 1.4)
      );
      this.controls.target.lerp(new THREE.Vector3(0, 4.8, 0), Math.min(1, dt * 1.4));
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
