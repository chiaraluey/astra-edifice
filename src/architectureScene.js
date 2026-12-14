import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { PALETTES } from './astraScores.js';

export class ArchitectureScene {
  constructor(container) {
    this.container = container;
    this.worldMode = 'metropolis'; // 'metropolis' | 'pavilion' | 'citadel'
    this.palette = PALETTES.obsidianGold;
    this.targetPalette = PALETTES.obsidianGold;
    this.intensity = 0.85;
    this.autoCamera = true;
    this.cameraPreset = 'lowSweep';
    this._userInteracting = false;

    this.time = 0;
    this.morphWeights = { metropolis: 1, pavilion: 0, citadel: 0 };

    this._initRenderer();
    this._initScene();
    this._initSkyAndPlaza();
    this._initMetropolis();
    this._initPavilion();
    this._initCitadel();
    this._initParticlesAndShockwaves();
    this._initPostProcessing();

    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
    this._primaryCol = new THREE.Color(this.palette.primary);
    this._secondaryCol = new THREE.Color(this.palette.secondary);
    this._accentCol = new THREE.Color(this.palette.accent);
    this._stoneCol = new THREE.Color(this.palette.stone);
    this._glassCol = new THREE.Color(this.palette.glass);
    this._fogCol = new THREE.Color(this.palette.fog);

    this._boundResize = () => this.resize();
    window.addEventListener('resize', this._boundResize);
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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.palette.fog, 0.0095);

    // Procedural architectural studio environment for crisp metallic & glass reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.5,
      400
    );
    this.camera.position.set(42, 20, 48);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 115;
    this.controls.target.set(0, 10, 0);

    this.controls.addEventListener('start', () => {
      this._userInteracting = true;
    });
    this.controls.addEventListener('end', () => {
      this._userInteracting = false;
    });

    // Architectural lighting rig
    this.hemiLight = new THREE.HemisphereLight('#b8d4ff', '#16111c', 0.65);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#fff4e0', 1.6);
    this.dirLight.position.set(35, 60, 28);
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight('#60a5fa', 0.9);
    this.rimLight.position.set(-40, 25, -35);
    this.scene.add(this.rimLight);

    this.primaryLight = new THREE.PointLight(this.palette.primary, 45, 95, 1.4);
    this.primaryLight.position.set(0, 14, 0);
    this.scene.add(this.primaryLight);

    this.secondaryLight = new THREE.PointLight(this.palette.secondary, 35, 90, 1.4);
    this.secondaryLight.position.set(20, 22, -20);
    this.scene.add(this.secondaryLight);
  }

  _initSkyAndPlaza() {
    // Custom GLSL atmospheric sky dome
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(this.palette.bgTop) },
      uBottomColor: { value: new THREE.Color(this.palette.bgBottom) },
      uGlowColor: { value: new THREE.Color(this.palette.primary) },
      uPulse: { value: 0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        uniform vec3 uGlowColor;
        uniform float uPulse;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.4 + 0.15, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uTopColor, pow(h, 0.72));
          float horizonBand = exp(-abs(dir.y - 0.03) * 9.5);
          col += uGlowColor * horizonBand * (0.14 + uPulse * 0.22);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 24), skyMat);
    this.scene.add(skyDome);

    // Reflective obsidian water plaza
    const waterGeo = new THREE.CircleGeometry(140, 72);
    this.waterMat = new THREE.MeshStandardMaterial({
      color: this.palette.water,
      metalness: 0.9,
      roughness: 0.14,
    });
    const water = new THREE.Mesh(waterGeo, this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.05;
    this.scene.add(water);

    // Subtle radial architectural plaza lines
    const gridGroup = new THREE.Group();
    this.plazaRingMat = new THREE.MeshBasicMaterial({
      color: this.palette.primary,
      transparent: true,
      opacity: 0.18,
    });
    [9, 18, 28, 40, 56].forEach((r) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.06, r + 0.06, 96),
        this.plazaRingMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      gridGroup.add(ring);
    });
    this.scene.add(gridGroup);
  }

  // ==================== WORLD 1: METROPOLIS (CATHEDRAL OF GLASS) ====================
  _initMetropolis() {
    this.metropolisGroup = new THREE.Group();
    this.scene.add(this.metropolisGroup);

    // Build radial architectural district layout (with 4 cardinal avenues)
    this.towerSpecs = [];
    const rings = [
      { radius: 8.5, count: 16, baseH: 8.5, maxH: 22, w: 1.45, binOffset: 2 },
      { radius: 13.5, count: 28, baseH: 6.0, maxH: 18, w: 1.55, binOffset: 8 },
      { radius: 19.5, count: 40, baseH: 4.2, maxH: 14.5, w: 1.75, binOffset: 16 },
      { radius: 26.5, count: 52, baseH: 2.8, maxH: 11.5, w: 2.0, binOffset: 26 },
      { radius: 34.5, count: 64, baseH: 1.8, maxH: 8.5, w: 2.25, binOffset: 38 },
    ];

    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const angle = (i / ring.count) * Math.PI * 2 + rIdx * 0.14;
        // Leave clean architectural avenues along N/S/E/W axes
        const axisDist = Math.min(
          Math.abs(Math.sin(angle * 2)),
          Math.abs(Math.cos(angle * 2 - Math.PI / 2))
        );
        if (rIdx >= 1 && axisDist < 0.075) continue;

        const jitterR = ring.radius + (Math.sin(i * 12.9898 + rIdx) * 0.5) * 1.4;
        const x = Math.cos(angle) * jitterR;
        const z = Math.sin(angle) * jitterR;
        const seed = Math.abs(Math.sin(i * 78.233 + rIdx * 19.1));
        this.towerSpecs.push({
          x,
          z,
          angle,
          radius: jitterR,
          ringIdx: rIdx,
          baseH: ring.baseH * (0.7 + seed * 0.6),
          maxH: ring.maxH * (0.75 + seed * 0.55),
          w: ring.w * (0.72 + seed * 0.48),
          d: ring.w * (0.72 + (1 - seed) * 0.48),
          bin: (ring.binOffset + (i % 14)) % 60,
          phase: seed * Math.PI * 2,
          currentH: ring.baseH,
        });
      }
    });

    const count = this.towerSpecs.length;
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    boxGeo.translate(0, 0.5, 0); // pivot at ground

    // Procedural architectural facade window-grid texture
    const facCanvas = document.createElement('canvas');
    facCanvas.width = 64;
    facCanvas.height = 256;
    const fctx = facCanvas.getContext('2d');
    fctx.fillStyle = '#0c0f18';
    fctx.fillRect(0, 0, 64, 256);
    for (let y = 6; y < 252; y += 10) {
      fctx.fillStyle = y % 20 === 6 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.09)';
      fctx.fillRect(6, y, 52, 2);
    }
    const facadeTex = new THREE.CanvasTexture(facCanvas);
    facadeTex.wrapS = THREE.RepeatWrapping;
    facadeTex.wrapT = THREE.RepeatWrapping;

    this.towerStoneMat = new THREE.MeshStandardMaterial({
      color: '#252c3d',
      emissive: this.palette.primary,
      emissiveMap: facadeTex,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.28,
    });
    this.towerMesh = new THREE.InstancedMesh(boxGeo, this.towerStoneMat, count);
    this.metropolisGroup.add(this.towerMesh);

    // Emissive architectural crown caps & glass vertical ribs
    const capGeo = new THREE.BoxGeometry(1.03, 0.14, 1.03);
    this.towerCapMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: this.palette.primary,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.3,
    });
    this.towerCapMesh = new THREE.InstancedMesh(capGeo, this.towerCapMat, count);
    this.metropolisGroup.add(this.towerCapMesh);

    // Central Cathedral Spire (tiered glass + glowing core + crown fins)
    this.spireGroup = new THREE.Group();
    const coreMat = new THREE.MeshStandardMaterial({
      color: this.palette.glass,
      emissive: this.palette.primary,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.85,
      metalness: 0.5,
      roughness: 0.12,
    });
    this.spireCoreMat = coreMat;
    this.spireCore = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.8, 22, 8), coreMat);
    this.spireCore.position.y = 11;
    this.spireGroup.add(this.spireCore);

    // 8 telescoping architectural fins around the spire
    this.spireFins = [];
    const finGeo = new THREE.BoxGeometry(0.45, 16, 2.2);
    finGeo.translate(0, 8, 0);
    this.spireFinMat = new THREE.MeshStandardMaterial({
      color: this.palette.stone,
      metalness: 0.85,
      roughness: 0.18,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, this.spireFinMat);
      fin.position.set(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1);
      fin.rotation.y = -a;
      this.spireGroup.add(fin);
      this.spireFins.push(fin);
    }
    this.metropolisGroup.add(this.spireGroup);

    // 16 Cantilevered Glass Skybridges
    this.skybridges = [];
    this.bridgeMat = new THREE.MeshStandardMaterial({
      color: '#3b516b',
      emissive: this.palette.secondary,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.82,
      metalness: 0.85,
      roughness: 0.14,
    });
    const bridgeGeo = new THREE.BoxGeometry(7.2, 0.18, 0.52);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      const bridge = new THREE.Mesh(bridgeGeo, this.bridgeMat);
      const baseY = 3.2 + (i % 4) * 2.1;
      bridge.userData = { angle: a, baseY, baseR: 10.5 + (i % 2) * 4.5, ext: 0 };
      bridge.position.set(Math.cos(a) * bridge.userData.baseR, baseY, Math.sin(a) * bridge.userData.baseR);
      bridge.rotation.y = -a;
      this.metropolisGroup.add(bridge);
      this.skybridges.push(bridge);
    }
  }

  // ==================== WORLD 2: KINETIC PARAMETRIC PAVILION ====================
  _initPavilion() {
    this.pavilionGroup = new THREE.Group();
    this.pavilionGroup.visible = false;
    this.scene.add(this.pavilionGroup);

    // 36 Sweeping Calatrava-style Parametric Arches
    this.pavilionRibs = [];
    this.ribMat = new THREE.MeshStandardMaterial({
      color: '#dce6f2',
      emissive: this.palette.primary,
      emissiveIntensity: 0.38,
      metalness: 0.72,
      roughness: 0.22,
    });
    this.ribEdgeMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: this.palette.secondary,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });

    // Build a graceful curved rib using TubeGeometry along a quadratic Bezier
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(24, 0, 0),
      new THREE.Vector3(21, 9, 1.5),
      new THREE.Vector3(14, 19, 3.0),
      new THREE.Vector3(6.5, 24.5, 1.2),
      new THREE.Vector3(3.8, 22.5, 0),
    ]);
    const ribGeo = new THREE.TubeGeometry(curve, 28, 0.28, 6, false);
    const spineGeo = new THREE.TubeGeometry(curve, 28, 0.08, 4, false);

    const ribCount = 36;
    for (let i = 0; i < ribCount; i++) {
      const holder = new THREE.Group();
      const baseAngle = (i / ribCount) * Math.PI * 2;
      holder.rotation.y = baseAngle;

      const rib = new THREE.Mesh(ribGeo, this.ribMat);
      const spine = new THREE.Mesh(spineGeo, this.ribEdgeMat);
      spine.position.y = 0.26;
      holder.add(rib);
      holder.add(spine);

      holder.userData = { baseAngle, idx: i };
      this.pavilionGroup.add(holder);
      this.pavilionRibs.push(holder);
    }

    // Floating Central Oculus Rings
    this.oculusGroup = new THREE.Group();
    this.oculusGroup.position.y = 22.5;
    this.oculusMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: this.palette.primary,
      emissiveIntensity: 2.1,
      metalness: 0.4,
      roughness: 0.15,
    });
    const oculusOuter = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.24, 16, 64), this.oculusMat);
    oculusOuter.rotation.x = Math.PI / 2;
    const oculusInner = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 12, 48), this.ribEdgeMat);
    oculusInner.rotation.x = Math.PI / 2;
    this.oculusGroup.add(oculusOuter, oculusInner);
    this.pavilionGroup.add(this.oculusGroup);

    // Volumetric Central Light Shaft (soft vertical fade shader)
    this.lightShaftUniforms = {
      uColor: { value: new THREE.Color(this.palette.primary) },
      uOpacity: { value: 0.24 },
    };
    this.lightShaftMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.lightShaftUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
          gl_FragColor = vec4(uColor, fade * uOpacity);
        }
      `,
    });
    this.lightShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 5.8, 23, 32, 1, true),
      this.lightShaftMat
    );
    this.lightShaft.position.y = 11.5;
    this.pavilionGroup.add(this.lightShaft);

    // Concentric Amphitheater Terraces
    this.terraces = [];
    this.terraceMat = new THREE.MeshStandardMaterial({
      color: this.palette.stone,
      metalness: 0.65,
      roughness: 0.32,
    });
    for (let i = 0; i < 6; i++) {
      const r = 6 + i * 3.4;
      const step = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r + 0.5, 0.6, 48),
        this.terraceMat
      );
      step.position.y = 0.3 + (5 - i) * 0.22;
      this.pavilionGroup.add(step);
      this.terraces.push(step);
    }
  }

  // ==================== WORLD 3: ORBITAL MONOLITH CITADEL ====================
  _initCitadel() {
    this.citadelGroup = new THREE.Group();
    this.citadelGroup.visible = false;
    this.scene.add(this.citadelGroup);

    // Segmented Levitating Obelisk (12 stacked slabs with glowing seams)
    this.obeliskSlabs = [];
    this.obeliskCoreMat = new THREE.MeshStandardMaterial({
      color: this.palette.stone,
      metalness: 0.85,
      roughness: 0.2,
    });
    this.obeliskSeamMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: this.palette.primary,
      emissiveIntensity: 2.3,
      roughness: 0.15,
    });

    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const radius = 3.2 * (1 - t * 0.72);
      const h = 1.65;
      const slabGroup = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius, h, 4), this.obeliskCoreMat);
      const seam = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, 0.18, 4), this.obeliskSeamMat);
      seam.position.y = -h * 0.52;
      slabGroup.add(slab, seam);
      slabGroup.userData = { baseY: 4.5 + i * 1.85, idx: i };
      slabGroup.position.y = slabGroup.userData.baseY;
      this.citadelGroup.add(slabGroup);
      this.obeliskSlabs.push(slabGroup);
    }

    // 4 Concentric Counter-Rotating Architectural Halo Rings
    this.citadelRings = [];
    this.haloRingMat = new THREE.MeshStandardMaterial({
      color: '#2a3345',
      emissive: this.palette.secondary,
      emissiveIntensity: 0.42,
      metalness: 0.88,
      roughness: 0.18,
    });
    const ringRadii = [9.5, 14.5, 20, 25.5];
    ringRadii.forEach((r, idx) => {
      const g = new THREE.Group();
      g.position.y = 14;
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.22 + idx * 0.03, 10, 72),
        this.haloRingMat
      );
      g.add(torus);

      // Architectural buttress nodes around each halo
      const nodeCount = 8 + idx * 4;
      const nodeGeo = new THREE.BoxGeometry(0.9, 1.8, 0.9);
      for (let n = 0; n < nodeCount; n++) {
        const a = (n / nodeCount) * Math.PI * 2;
        const node = new THREE.Mesh(nodeGeo, n % 2 === 0 ? this.obeliskCoreMat : this.obeliskSeamMat);
        node.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        node.rotation.z = a;
        g.add(node);
      }

      g.userData = { speed: (idx % 2 === 0 ? 1 : -1) * (0.28 - idx * 0.04), idx };
      this.citadelGroup.add(g);
      this.citadelRings.push(g);
    });

    // 64 Orbiting Monolith Shard Columns
    const shardCount = 64;
    const shardGeo = new THREE.BoxGeometry(0.9, 5.5, 0.9);
    this.shardMesh = new THREE.InstancedMesh(shardGeo, this.obeliskCoreMat, shardCount);
    this.shardSpecs = [];
    for (let i = 0; i < shardCount; i++) {
      const tier = i % 2;
      this.shardSpecs.push({
        angle: (i / shardCount) * Math.PI * 2,
        radius: tier === 0 ? 18 : 31,
        baseY: tier === 0 ? 8 : 17,
        speed: (tier === 0 ? 0.22 : -0.14),
        bin: i % 60,
        scaleY: 0.6 + (i % 5) * 0.25,
      });
    }
    this.citadelGroup.add(this.shardMesh);
  }

  // ==================== PARTICLES & WATER SHOCKWAVES ====================
  _initParticlesAndShockwaves() {
    const pCount = 850;
    const pos = new Float32Array(pCount * 3);
    this.particleSpeeds = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) {
      const r = 4 + Math.random() * 52;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 44;
      pos[i * 3 + 2] = Math.sin(a) * r;
      this.particleSpeeds[i] = 0.6 + Math.random() * 1.8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: this.palette.accent,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particles = new THREE.Points(pGeo, this.particleMat);
    this.scene.add(this.particles);

    // 4 pooled shockwave rings on the water surface
    this.shockwaves = [];
    this._nextWave = 0;
    this._lastWaveTrigger = 0;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: this.palette.primary,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 72), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      mesh.userData = { age: 99, maxAge: 1.5 };
      this.scene.add(mesh);
      this.shockwaves.push(mesh);
    }
  }

  _initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.62,
      0.42,
      0.66
    );
    this.composer.addPass(this.bloomPass);
  }

  // ==================== PUBLIC CONTROLS ====================
  setWorld(mode) {
    if (['metropolis', 'pavilion', 'citadel'].includes(mode)) {
      this.worldMode = mode;
    }
  }

  setPalette(paletteId) {
    if (PALETTES[paletteId]) {
      this.targetPalette = PALETTES[paletteId];
    }
  }

  setIntensity(val) {
    this.intensity = Math.max(0.25, Math.min(1.6, val));
  }

  setCameraPreset(preset) {
    this.cameraPreset = preset;
  }

  setAutoCamera(enabled) {
    this.autoCamera = enabled;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  // ==================== FRAME UPDATE ====================
  update(dt, audio) {
    this.time += dt;
    const { sub, bass, mid, high, energy, beatImpulse, snareImpulse, spectrum } = audio;
    const gain = this.intensity;

    // 1. Smoothly lerp palette colors
    const lerpRate = Math.min(1, dt * 2.5);
    this._primaryCol.lerp(this._tmpColor.set(this.targetPalette.primary), lerpRate);
    this._secondaryCol.lerp(this._tmpColor.set(this.targetPalette.secondary), lerpRate);
    this._accentCol.lerp(this._tmpColor.set(this.targetPalette.accent), lerpRate);
    this._stoneCol.lerp(this._tmpColor.set(this.targetPalette.stone), lerpRate);
    this._glassCol.lerp(this._tmpColor.set(this.targetPalette.glass), lerpRate);
    this._fogCol.lerp(this._tmpColor.set(this.targetPalette.fog), lerpRate);

    this.scene.fog.color.copy(this._fogCol);
    this.skyUniforms.uTopColor.value.lerp(this._tmpColor.set(this.targetPalette.bgTop), lerpRate);
    this.skyUniforms.uBottomColor.value.lerp(this._tmpColor.set(this.targetPalette.bgBottom), lerpRate);
    this.skyUniforms.uGlowColor.value.copy(this._primaryCol);
    this.skyUniforms.uPulse.value = bass * 0.7 + beatImpulse * 0.5;

    this.waterMat.color.lerp(this._tmpColor.set(this.targetPalette.water), lerpRate);
    this.plazaRingMat.color.copy(this._primaryCol);
    this.plazaRingMat.opacity = 0.14 + beatImpulse * 0.25;

    // Dynamic lights
    this.primaryLight.color.copy(this._primaryCol);
    this.primaryLight.intensity = 34 + (sub * 55 + beatImpulse * 65) * gain;
    this.secondaryLight.color.copy(this._secondaryCol);
    this.secondaryLight.intensity = 28 + (mid * 45 + snareImpulse * 45) * gain;
    this.secondaryLight.position.set(
      Math.cos(this.time * 0.45) * 26,
      18 + mid * 10,
      Math.sin(this.time * 0.45) * 26
    );

    // Bloom breathes subtly with drops
    this.bloomPass.strength = 0.52 + (energy * 0.32 + beatImpulse * 0.22) * gain;

    // 2. Smoothly cross-fade architectural worlds
    ['metropolis', 'pavilion', 'citadel'].forEach((m) => {
      const target = this.worldMode === m ? 1 : 0;
      this.morphWeights[m] += (target - this.morphWeights[m]) * Math.min(1, dt * 3.2);
    });

    this._updateWorldVisibility(this.metropolisGroup, this.morphWeights.metropolis);
    this._updateWorldVisibility(this.pavilionGroup, this.morphWeights.pavilion);
    this._updateWorldVisibility(this.citadelGroup, this.morphWeights.citadel);

    // 3. Update active worlds
    if (this.metropolisGroup.visible) {
      this._updateMetropolis(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain);
    }
    if (this.pavilionGroup.visible) {
      this._updatePavilion(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain);
    }
    if (this.citadelGroup.visible) {
      this._updateCitadel(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain);
    }

    // 4. Particles & Shockwaves
    this._updateParticlesAndShockwaves(dt, sub, high, beatImpulse, gain);

    // 5. Camera choreography
    this._updateCamera(dt, beatImpulse, energy);
    this.controls.update();

    this.composer.render();
  }

  _updateWorldVisibility(group, w) {
    if (w < 0.01) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const ease = w * w * (3 - 2 * w);
    group.scale.setScalar(0.35 + ease * 0.65);
    group.position.y = (1 - ease) * -14;
  }

  _updateMetropolis(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain) {
    this.towerStoneMat.color.copy(this._stoneCol).multiplyScalar(1.85);
    this.towerStoneMat.emissive.copy(this._primaryCol);
    this.towerStoneMat.emissiveIntensity = 0.35 + (mid * 0.7 + beatImpulse * 0.5) * gain;
    this.towerCapMat.emissive.copy(this._primaryCol);
    this.towerCapMat.emissiveIntensity = 1.0 + (high * 1.8 + beatImpulse * 1.2) * gain;

    this.spireCoreMat.color.copy(this._glassCol);
    this.spireCoreMat.emissive.copy(this._primaryCol);
    this.spireCoreMat.emissiveIntensity = 1.1 + (bass * 1.6 + beatImpulse * 1.4) * gain;
    this.spireFinMat.color.copy(this._stoneCol);

    const spireScaleY = 0.85 + (sub * 0.55 + beatImpulse * 0.25) * gain;
    this.spireCore.scale.set(1 + beatImpulse * 0.08, spireScaleY, 1 + beatImpulse * 0.08);
    this.spireCore.position.y = 11 * spireScaleY;
    this.spireGroup.rotation.y += dt * (0.14 + mid * 0.35);

    this.spireFins.forEach((fin, i) => {
      const finH = 0.75 + (spectrum[(i * 4) % 60] * 0.85 + sub * 0.35) * gain;
      fin.scale.y = finH;
    });

    // Instanced towers wave outward from center
    for (let i = 0; i < this.towerSpecs.length; i++) {
      const s = this.towerSpecs[i];
      const specVal = spectrum[s.bin] || 0;
      const radialWave = Math.sin(this.time * 2.6 - s.radius * 0.22 + s.phase) * 0.5 + 0.5;
      const targetH =
        s.baseH +
        (specVal * s.maxH * 0.95 +
          bass * (5 - s.ringIdx) * 1.35 +
          radialWave * mid * 3.5 +
          beatImpulse * (s.ringIdx < 2 ? 4.0 : 1.5)) *
          gain;
      s.currentH += (targetH - s.currentH) * Math.min(1, dt * 11);

      this._dummy.position.set(s.x, 0, s.z);
      this._dummy.rotation.set(0, -s.angle, 0);
      this._dummy.scale.set(s.w, Math.max(0.4, s.currentH), s.d);
      this._dummy.updateMatrix();
      this.towerMesh.setMatrixAt(i, this._dummy.matrix);

      // Glowing architectural crown cap
      this._dummy.position.set(s.x, Math.max(0.4, s.currentH) + 0.1, s.z);
      this._dummy.scale.set(s.w, 1 + high * 1.4, s.d);
      this._dummy.updateMatrix();
      this.towerCapMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.towerMesh.instanceMatrix.needsUpdate = true;
    this.towerCapMesh.instanceMatrix.needsUpdate = true;

    // Cantilevered glass skybridges snap & glow on snares
    this.bridgeMat.color.copy(this._glassCol);
    this.bridgeMat.emissive.copy(this._secondaryCol);
    this.bridgeMat.emissiveIntensity = 0.8 + (high * 1.8 + snareImpulse * 2.5) * gain;
    this.skybridges.forEach((b, i) => {
      const u = b.userData;
      const targetExt = snareImpulse * 3.8 + mid * 2.0;
      u.ext += (targetExt - u.ext) * Math.min(1, dt * 9);
      const r = u.baseR + u.ext * (i % 2 === 0 ? 1 : -0.6);
      const y = u.baseY + Math.sin(this.time * 1.8 + i) * 0.8 + bass * 3.5 * gain;
      b.position.set(Math.cos(u.angle) * r, y, Math.sin(u.angle) * r);
      b.scale.x = 0.85 + snareImpulse * 0.45;
    });
  }

  _updatePavilion(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain) {
    this.ribMat.emissive.copy(this._primaryCol);
    this.ribMat.emissiveIntensity = 0.25 + (mid * 0.75 + beatImpulse * 0.5) * gain;
    this.ribEdgeMat.emissive.copy(this._secondaryCol);
    this.ribEdgeMat.emissiveIntensity = 1.2 + (high * 2.6 + snareImpulse * 1.8) * gain;
    this.oculusMat.emissive.copy(this._primaryCol);
    this.oculusMat.emissiveIntensity = 1.5 + (bass * 2.2 + beatImpulse * 1.8) * gain;
    this.lightShaftUniforms.uColor.value.copy(this._primaryCol);
    this.lightShaftUniforms.uOpacity.value = 0.18 + (bass * 0.22 + beatImpulse * 0.18) * gain;
    this.terraceMat.color.copy(this._stoneCol);

    // Twist and breathe the 36 parametric ribs
    const twistAmount = (mid * 0.45 + Math.sin(this.time * 0.7) * 0.18) * gain;
    this.pavilionGroup.rotation.y += dt * (0.1 + mid * 0.28);

    this.pavilionRibs.forEach((holder, i) => {
      const spec = spectrum[(i * 2) % 60] || 0;
      const wave = Math.sin(this.time * 3.0 + i * 0.35);
      holder.rotation.y = holder.userData.baseAngle + twistAmount;
      const openScale = 0.88 + (spec * 0.35 + bass * 0.22 + beatImpulse * 0.14) * gain;
      const hScale = 0.85 + (mid * 0.42 + wave * 0.08 + beatImpulse * 0.15) * gain;
      holder.scale.set(openScale, hScale, openScale);
    });

    this.oculusGroup.position.y = 21.5 + (mid * 4.5 + beatImpulse * 2.2) * gain;
    this.oculusGroup.rotation.y -= dt * (0.6 + high * 1.5);
    const ocScale = 0.9 + (bass * 0.4 + beatImpulse * 0.25) * gain;
    this.oculusGroup.scale.setScalar(ocScale);

    this.lightShaft.scale.set(1 + bass * 0.65 * gain, 1 + mid * 0.3, 1 + bass * 0.65 * gain);

    this.terraces.forEach((step, idx) => {
      const heave = Math.sin(this.time * 2.5 - idx * 0.6) * 0.25 + sub * (6 - idx) * 0.22 * gain;
      step.position.y = 0.3 + (5 - idx) * 0.24 + Math.max(0, heave);
    });
  }

  _updateCitadel(dt, sub, bass, mid, high, beatImpulse, snareImpulse, spectrum, gain) {
    this.obeliskCoreMat.color.copy(this._stoneCol);
    this.obeliskSeamMat.emissive.copy(this._primaryCol);
    this.obeliskSeamMat.emissiveIntensity = 1.6 + (bass * 2.5 + beatImpulse * 2.2) * gain;
    this.haloRingMat.color.copy(this._stoneCol);
    this.haloRingMat.emissive.copy(this._secondaryCol);
    this.haloRingMat.emissiveIntensity = 0.4 + (high * 1.8 + snareImpulse * 1.6) * gain;

    // Fracture & levitate obelisk slabs on bass
    this.obeliskSlabs.forEach((slab, i) => {
      const sep = (sub * 0.75 + beatImpulse * 0.55) * gain * i * 0.38;
      const hover = Math.sin(this.time * 1.8 + i * 0.4) * 0.28;
      slab.position.y = slab.userData.baseY + sep + hover;
      slab.rotation.y = this.time * (0.25 + (i % 2 === 0 ? 0.12 : -0.12)) + snareImpulse * 0.35 * (i % 2 ? 1 : -1);
      const pulse = 1 + (spectrum[(i * 4) % 60] * 0.22 + beatImpulse * 0.12) * gain;
      slab.scale.set(pulse, 1, pulse);
    });

    // Gimbal counter-rotating architectural rings
    this.citadelRings.forEach((ring, idx) => {
      const sp = ring.userData.speed * (1 + (mid * 2.2 + beatImpulse * 1.4) * gain);
      ring.rotation.z += dt * sp;
      ring.rotation.x = Math.sin(this.time * 0.55 + idx * 1.2) * (0.55 + mid * 0.35);
      ring.rotation.y = Math.cos(this.time * 0.42 + idx * 0.9) * (0.55 + bass * 0.3);
      const rScale = 1 + (bass * 0.12 + beatImpulse * 0.08) * gain;
      ring.scale.setScalar(rScale);
    });

    // Orbiting monolith shard columns
    for (let i = 0; i < this.shardSpecs.length; i++) {
      const s = this.shardSpecs[i];
      s.angle += dt * s.speed * (1 + (mid * 1.5 + beatImpulse * 1.2) * gain);
      const spec = spectrum[s.bin] || 0;
      const r = s.radius + (bass * 4.5 + beatImpulse * 3.0) * gain;
      const y = s.baseY + Math.sin(this.time * 2.0 + i * 0.5) * 2.2 + spec * 7.5 * gain;

      this._dummy.position.set(Math.cos(s.angle) * r, y, Math.sin(s.angle) * r);
      this._dummy.rotation.set(0.18 * snareImpulse, -s.angle, 0.22 * mid);
      this._dummy.scale.set(1, s.scaleY * (0.8 + spec * 1.3 * gain), 1);
      this._dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  _updateParticlesAndShockwaves(dt, sub, high, beatImpulse, gain) {
    this.particleMat.color.copy(this._accentCol);
    this.particleMat.opacity = 0.45 + high * 0.45;
    const pos = this.particles.geometry.attributes.position;
    const speedBoost = 1 + (sub * 2.5 + beatImpulse * 3.2) * gain;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + dt * this.particleSpeeds[i] * speedBoost;
      if (y > 46) y = 0.5;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    this.particles.rotation.y += dt * 0.04;

    // Trigger shockwave on strong kick hit
    if (beatImpulse > 0.85 && this.time - this._lastWaveTrigger > 0.32) {
      const w = this.shockwaves[this._nextWave];
      w.userData.age = 0;
      w.material.color.copy(this._primaryCol);
      this._nextWave = (this._nextWave + 1) % this.shockwaves.length;
      this._lastWaveTrigger = this.time;
    }

    this.shockwaves.forEach((w) => {
      if (w.userData.age < w.userData.maxAge) {
        w.userData.age += dt;
        const p = w.userData.age / w.userData.maxAge;
        const radius = 4 + p * 52;
        w.scale.setScalar(radius);
        w.material.opacity = (1 - p) * (1 - p) * 0.55;
      } else {
        w.material.opacity = 0;
      }
    });
  }

  _updateCamera(dt, beatImpulse, energy) {
    if (!this.autoCamera || this._userInteracting) return;

    const t = this.time;
    let targetPos = new THREE.Vector3(34, 18, 42);
    let lookAt = new THREE.Vector3(0, 10, 0);

    if (this.cameraPreset === 'lowSweep') {
      const a = t * 0.16;
      const r = 49 - beatImpulse * 2.2;
      targetPos.set(Math.cos(a) * r, 13.5 + Math.sin(t * 0.35) * 4.0, Math.sin(a) * r);
      lookAt.set(0, 11.5, 0);
    } else if (this.cameraPreset === 'spiralRise') {
      const a = t * 0.24;
      const r = 42 + Math.sin(t * 0.3) * 8 - beatImpulse * 2.0;
      targetPos.set(Math.cos(a) * r, 18 + Math.sin(t * 0.4) * 9, Math.sin(a) * r);
      lookAt.set(0, 12, 0);
    } else if (this.cameraPreset === 'oculusDive') {
      const a = t * 0.2;
      const r = 30 + Math.cos(t * 0.35) * 7;
      targetPos.set(Math.cos(a) * r, 25 + Math.sin(t * 0.45) * 6, Math.sin(a) * r);
      lookAt.set(0, 13, 0);
    } else {
      // heroOrbit
      const a = t * 0.28;
      const r = 54 - energy * 6 - beatImpulse * 2.5;
      targetPos.set(Math.cos(a) * r, 22 + Math.sin(t * 0.5) * 7, Math.sin(a) * r);
      lookAt.set(0, 12, 0);
    }

    const smooth = Math.min(1, dt * 1.8);
    this.camera.position.lerp(targetPos, smooth);
    this.controls.target.lerp(lookAt, smooth);
  }
}
