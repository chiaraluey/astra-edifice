import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_SPEC, MATERIALS } from './astraScores.js';

function createArchitecturalTexture(kind = 'travertine') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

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
    ctx.strokeStyle = 'rgba(0,0,0,0.085)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let y = 32; y < 512; y += 128) {
      for (let x = 64; x < 512; x += 128) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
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

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export class ArchitectureScene {
  constructor(container) {
    this.container = container;
    this.spec = { ...DEFAULT_SPEC };
    this.targetSpec = { ...DEFAULT_SPEC };
    this.materialPalette = MATERIALS[this.spec.material];
    this.cameraMode = 'orbit';
    this._userInteracting = false;
    this.time = 0;

    // Interactive architectural diagram controls
    this.explodeAmount = 0;
    this.targetExplode = 0;
    this.sectionCut = 0; // 0 = uncut, 1 = sliced deeply along X
    this.targetSection = 0;
    this.assemblyTime = 1.0; // 0 -> 1 animated construction replay
    this._assembling = false;
    this.layeredParts = []; // { obj, baseY, layer, study }

    this._initRenderer();
    this._initScene();
    this._initMaterials();
    this._initSitePlinth();
    this._initSectionGuide();
    this._buildAllTypologies();

    this._tmpColor = new THREE.Color();
    this._boundResize = () => this.resize();
    window.addEventListener('resize', this._boundResize);

    this.applySpec(DEFAULT_SPEC, true);
    this.triggerAssembly();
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
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(this.materialPalette.fog, 78, 220);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.5,
      360
    );
    this.camera.position.set(42, 22, 46);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 135;
    this.controls.target.set(0, 5.2, 0);

    this.controls.addEventListener('start', () => {
      this._userInteracting = true;
    });
    this.controls.addEventListener('end', () => {
      this._userInteracting = false;
    });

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
    this.sunLight.shadow.camera.far = 170;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#cad9ea', 0.45);
    this.fillLight.position.set(-30, 18, -25);
    this.scene.add(this.fillLight);

    this.interiorLight = new THREE.PointLight(this.materialPalette.interiorGlow, 18, 46, 1.6);
    this.interiorLight.position.set(0, 5.2, 0);
    this.scene.add(this.interiorLight);

    // Real-time architectural section-cut clipping plane
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 28);
  }

  _initMaterials() {
    this.stoneTex = createArchitecturalTexture('travertine');
    this.concreteTex = createArchitecturalTexture('concrete');
    const planes = [this.clipPlane];

    this.primaryStoneMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.primaryStone,
      map: this.stoneTex,
      roughness: 0.84,
      metalness: 0.04,
      clippingPlanes: planes,
      side: THREE.DoubleSide,
    });

    this.secondaryStoneMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.secondaryStone,
      map: this.stoneTex,
      roughness: 0.88,
      metalness: 0.05,
      clippingPlanes: planes,
      side: THREE.DoubleSide,
    });

    this.accentMetalMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.accentMetal,
      roughness: 0.42,
      metalness: 0.55,
      clippingPlanes: planes,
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
      clippingPlanes: planes,
    });

    this.warmInteriorMat = new THREE.MeshStandardMaterial({
      color: '#f5ead6',
      emissive: this.materialPalette.interiorGlow,
      emissiveIntensity: 0.45,
      roughness: 0.9,
      metalness: 0.0,
      clippingPlanes: planes,
    });

    // Custom GLSL animated reflecting pool water shader (subtle concentric ripples + sky Fresnel)
    this.waterUniforms = {
      uTime: { value: 0 },
      uRippleAmp: { value: 0.35 },
      uClipX: { value: 28.0 },
      uDeep: { value: new THREE.Color(this.materialPalette.waterDeep) },
      uShallow: { value: new THREE.Color(this.materialPalette.waterShallow) },
      uSunColor: { value: new THREE.Color(this.materialPalette.sunColor) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.5) },
    };
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uRippleAmp;
        uniform float uClipX;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          if (vWorld.x > uClipX) discard;
          vec2 p = vWorld.xz * 0.42;
          float d1 = length(p - vec2(1.5, 1.0));
          float d2 = length(p + vec2(3.2, -1.8));
          float w = sin(d1 * 3.8 - uTime * 2.1) * 0.5 + sin(d2 * 4.6 - uTime * 1.6) * 0.5;
          float ripple = w * 0.035 * uRippleAmp;
          vec3 n = normalize(vec3(ripple, 1.0, ripple * 0.8));
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
          vec3 col = mix(uDeep, uShallow, 0.35 + fresnel * 0.65);
          vec3 halfV = normalize(normalize(uSunDir) + viewDir);
          float spec = pow(max(dot(n, halfV), 0.0), 96.0);
          col += uSunColor * spec * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    // Soft daylight volumetric sunbeam shader
    this.sunbeamUniforms = {
      uColor: { value: new THREE.Color(this.materialPalette.sunColor) },
      uOpacity: { value: 0.1 },
    };
    this.sunbeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.sunbeamUniforms,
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
          float edgeX = sin(vUv.x * 3.14159265);
          float fadeY = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
          gl_FragColor = vec4(uColor, edgeX * fadeY * uOpacity);
        }
      `,
    });

    this.groundMat = new THREE.MeshStandardMaterial({
      color: this.materialPalette.ground,
      roughness: 0.96,
      metalness: 0.0,
    });
  }

  _registerLayer(obj, layer, study) {
    this.layeredParts.push({
      obj,
      baseY: obj.position.y,
      layer,
      study,
    });
    return obj;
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
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(130, 32, 0x8a857d, 0x8a857d);
    grid.position.y = 0.01;
    grid.material.opacity = 0.12;
    grid.material.transparent = true;
    this.scene.add(grid);

    this.plinthGroup = new THREE.Group();
    this._addBox(this.plinthGroup, 42, 0.5, 32, 0, 0.25, 0, this.secondaryStoneMat, true, true);
    this._addBox(this.plinthGroup, 38, 0.45, 28, 0, 0.72, 0, this.primaryStoneMat, true, true);
    this.scene.add(this.plinthGroup);
  }

  _initSectionGuide() {
    // Crisp architectural hairline wireframe marking the live section cut plane
    const frameGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(34, 24));
    const frameMat = new THREE.LineBasicMaterial({
      color: 0xc2410c,
      transparent: true,
      opacity: 0.7,
    });
    this.sectionGuide = new THREE.LineSegments(frameGeo, frameMat);
    this.sectionGuide.rotation.y = Math.PI / 2;
    this.sectionGuide.position.set(28, 12, 0);
    this.sectionGuide.visible = false;
    this.scene.add(this.sectionGuide);
  }

  _buildAllTypologies() {
    this.pavilionGroup = this._buildWaterPavilion();
    this.galleryGroup = this._buildCantileverGallery();
    this.cloisterGroup = this._buildCourtyardCloister();
    this.belvedereGroup = this._buildHelicalBelvedere();

    this.scene.add(
      this.pavilionGroup,
      this.galleryGroup,
      this.cloisterGroup,
      this.belvedereGroup
    );
  }

  // ==================== STUDY 1: WATER PAVILION ====================
  _buildWaterPavilion() {
    const g = new THREE.Group();

    // Layer 0: Basin & elevated deck
    const baseLayer = new THREE.Group();
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(34.5, 12.2), this.waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 1.03, 6.4);
    baseLayer.add(waterMesh);
    this._addBox(baseLayer, 35.0, 0.22, 0.35, 0, 1.0, 12.6, this.primaryStoneMat);
    this._addBox(baseLayer, 35.0, 0.22, 0.35, 0, 1.0, 0.2, this.primaryStoneMat);
    for (let i = 0; i < 5; i++) {
      this._addBox(baseLayer, 2.2, 0.18, 1.3, -9.5 + i * 2.5, 1.02, 6.8, this.primaryStoneMat);
    }
    this._addBox(baseLayer, 34, 0.6, 13.5, 0, 1.25, -6.2, this.primaryStoneMat);
    for (let s = 0; s < 4; s++) {
      this._addBox(baseLayer, 9.5, 0.16, 0.65, -7.5, 1.02 + s * 0.15, 0.5 - s * 0.58, this.primaryStoneMat);
    }
    g.add(this._registerLayer(baseLayer, 0, 'pavilion'));

    // Layer 1: Colonnade piers & monolithic feature walls
    const structLayer = new THREE.Group();
    this._addBox(structLayer, 11.5, 7.0, 0.65, -10.8, 5.0, -11.4, this.primaryStoneMat);
    this._addBox(structLayer, 11.5, 7.0, 0.65, 10.8, 5.0, -11.4, this.primaryStoneMat);
    this._addBox(structLayer, 10.5, 6.2, 0.35, 0, 4.65, -11.6, this.warmInteriorMat, false, true);
    for (let i = 0; i < 10; i++) {
      const x = -15.5 + (i / 9) * 31.0;
      this._addBox(structLayer, 0.52, 7.2, 0.52, x, 4.8, 1.6, this.primaryStoneMat);
      this._addBox(structLayer, 0.52, 7.2, 0.52, x, 4.8, -11.8, this.secondaryStoneMat);
    }
    g.add(this._registerLayer(structLayer, 1, 'pavilion'));

    // Layer 2: Glazed enclosure & 32 kinetic louvers
    const skinLayer = new THREE.Group();
    this._addBox(skinLayer, 24.5, 6.4, 0.12, 0, 4.75, -0.6, this.glassMat, false, false);
    this._addBox(skinLayer, 0.12, 6.4, 10.8, -12.2, 4.75, -6.0, this.glassMat, false, false);
    this._addBox(skinLayer, 0.12, 6.4, 10.8, 12.2, 4.75, -6.0, this.glassMat, false, false);

    this.pavilionLouvers = [];
    const louverGeo = new THREE.BoxGeometry(0.11, 6.3, 0.85);
    for (let i = 0; i < 32; i++) {
      const x = -13.6 + (i / 31) * 27.2;
      const blade = new THREE.Mesh(louverGeo, this.accentMetalMat);
      blade.position.set(x, 4.75, 0.45);
      blade.castShadow = true;
      blade.receiveShadow = true;
      skinLayer.add(blade);
      this.pavilionLouvers.push(blade);
    }
    g.add(this._registerLayer(skinLayer, 2, 'pavilion'));

    // Soft daylight sunbeam through oculus
    this.pavilionSunbeam = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 11), this.sunbeamMat);
    this.pavilionSunbeam.position.set(0, 4.6, -2.0);
    g.add(this.pavilionSunbeam);

    // Layer 3: Coffered Cantilevered Roof Slab with Oculus
    this.pavilionRoof = new THREE.Group();
    this.pavilionRoof.position.y = 8.45;
    this._addBox(this.pavilionRoof, 13.5, 0.72, 18.5, -12.5, 0, -2.2, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 13.5, 0.72, 18.5, 12.5, 0, -2.2, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 12.0, 0.72, 5.2, 0, 0, -8.85, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 12.0, 0.72, 5.2, 0, 0, 4.45, this.primaryStoneMat);
    this._addBox(this.pavilionRoof, 11.8, 0.16, 0.16, 0, -0.34, -6.2, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 11.8, 0.16, 0.16, 0, -0.34, 1.8, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 39.2, 0.14, 18.8, 0, 0.42, -2.2, this.secondaryStoneMat);
    g.add(this._registerLayer(this.pavilionRoof, 3, 'pavilion'));

    return g;
  }

  // ==================== STUDY 2: CANTILEVERED GALLERY ====================
  _buildCantileverGallery() {
    const g = new THREE.Group();

    // Layer 0: Pool + Ground Hall + Exterior Stair
    const baseLayer = new THREE.Group();
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), this.waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(10.5, 1.03, 0);
    baseLayer.add(waterMesh);
    this._addBox(baseLayer, 19, 4.6, 12, -5.5, 3.25, -2.5, this.primaryStoneMat);
    this._addBox(baseLayer, 15, 3.6, 0.14, -5.5, 3.2, 3.6, this.glassMat, false, false);
    this._addBox(baseLayer, 14.5, 3.5, 0.3, -5.5, 3.2, -7.8, this.warmInteriorMat, false, true);
    this._addBox(baseLayer, 0.9, 5.6, 0.9, 2.5, 3.4, 4.8, this.secondaryStoneMat);
    this._addBox(baseLayer, 0.9, 5.6, 0.9, 2.5, 3.4, -3.5, this.secondaryStoneMat);
    g.add(this._registerLayer(baseLayer, 0, 'gallery'));

    // Layer 1: Monolithic Exterior Stair
    const stairLayer = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      this._addBox(stairLayer, 3.2, 0.24, 0.72, -12.5 + i * 0.55, 1.15 + i * 0.28, 6.8, this.primaryStoneMat);
    }
    g.add(this._registerLayer(stairLayer, 1, 'gallery'));

    // Layer 2: Dramatically Cantilevered Upper Gallery
    this.galleryCantilever = new THREE.Group();
    this.galleryCantilever.position.set(3.5, 7.6, 1.2);
    this._addBox(this.galleryCantilever, 29, 0.65, 10.5, 0, -2.0, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 29, 0.75, 10.5, 0, 2.25, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 29, 4.1, 0.6, 0, 0.1, -4.95, this.secondaryStoneMat);
    this._addBox(this.galleryCantilever, 0.65, 4.1, 10.5, -14.2, 0.1, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 26, 3.6, 0.25, 0, 0.1, -4.4, this.warmInteriorMat, false, true);
    this._addBox(this.galleryCantilever, 27.5, 3.7, 0.12, 0.5, 0.1, 4.8, this.glassMat, false, false);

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
    g.add(this._registerLayer(this.galleryCantilever, 2, 'gallery'));

    // Layer 3: Rooftop Skylight Clerestory
    this.galleryCrown = new THREE.Group();
    this.galleryCrown.position.set(-4.5, 11.5, -1.5);
    this._addBox(this.galleryCrown, 14, 2.4, 7.5, 0, 0, 0, this.secondaryStoneMat);
    this._addBox(this.galleryCrown, 15.2, 0.35, 8.6, 0, 1.35, 0, this.primaryStoneMat);
    g.add(this._registerLayer(this.galleryCrown, 3, 'gallery'));

    return g;
  }

  // ==================== STUDY 3: COURTYARD CLOISTER ====================
  _buildCourtyardCloister() {
    const g = new THREE.Group();
    const w = 13.0;
    const d = 10.5;
    const pierH = 6.8;

    // Layer 0: Water court + sanctuary island
    const waterLayer = new THREE.Group();
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 14.5), this.waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(0, 1.03, 0);
    waterLayer.add(waterMesh);
    this._addBox(waterLayer, 5.2, 0.32, 5.2, 0, 1.12, 0, this.primaryStoneMat);
    this._addBox(waterLayer, 2.6, 0.72, 0.75, 0, 1.62, 0, this.accentMetalMat);
    g.add(this._registerLayer(waterLayer, 0, 'cloister'));

    // Layer 1: Outer perimeter walls + peristyle piers
    const arcadeLayer = new THREE.Group();
    this._addBox(arcadeLayer, 31, pierH, 0.7, 0, 4.35, -d - 2.6, this.primaryStoneMat);
    this._addBox(arcadeLayer, 0.7, pierH, 26.2, -w - 2.6, 4.35, 0, this.primaryStoneMat);
    this._addBox(arcadeLayer, 0.7, pierH, 26.2, w + 2.6, 4.35, 0, this.primaryStoneMat);
    this._addBox(arcadeLayer, 27, 4.8, 0.25, 0, 3.9, -d - 2.1, this.warmInteriorMat, false, true);

    for (let i = 0; i < 9; i++) {
      const x = -11.2 + (i / 8) * 22.4;
      this._addBox(arcadeLayer, 0.65, pierH, 0.65, x, 4.35, -d + 1.2, this.primaryStoneMat);
      this._addBox(arcadeLayer, 0.65, pierH, 0.65, x, 4.35, d - 1.2, this.primaryStoneMat);
    }
    for (let j = 1; j < 6; j++) {
      const z = -d + 1.2 + (j / 6) * (2 * d - 2.4);
      this._addBox(arcadeLayer, 0.65, pierH, 0.65, -11.2, 4.35, z, this.primaryStoneMat);
      this._addBox(arcadeLayer, 0.65, pierH, 0.65, 11.2, 4.35, z, this.primaryStoneMat);
    }
    g.add(this._registerLayer(arcadeLayer, 1, 'cloister'));

    // Layer 2: Cloister Roof Ring
    this.cloisterRoof = new THREE.Group();
    this.cloisterRoof.position.y = 8.05;
    this._addBox(this.cloisterRoof, 32.4, 0.8, 4.4, 0, 0, -d - 0.8, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 32.4, 0.8, 4.4, 0, 0, d + 0.8, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 4.4, 0.8, 22.0, -w - 0.8, 0, 0, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 4.4, 0.8, 22.0, w + 0.8, 0, 0, this.primaryStoneMat);
    g.add(this._registerLayer(this.cloisterRoof, 2, 'cloister'));

    // Layer 3: 18 Kinetic Overhead Skylight Louvers
    const louverLayer = new THREE.Group();
    louverLayer.position.y = 8.1;
    this.cloisterLouvers = [];
    const skyLouverGeo = new THREE.BoxGeometry(0.16, 0.72, 18.0);
    for (let i = 0; i < 18; i++) {
      const x = -10.2 + (i / 17) * 20.4;
      const blade = new THREE.Mesh(skyLouverGeo, this.accentMetalMat);
      blade.position.set(x, 0, 0);
      blade.castShadow = true;
      blade.receiveShadow = true;
      louverLayer.add(blade);
      this.cloisterLouvers.push(blade);
    }
    g.add(this._registerLayer(louverLayer, 3, 'cloister'));

    return g;
  }

  // ==================== STUDY 4: HELICAL CONCRETE BELVEDERE ====================
  _buildHelicalBelvedere() {
    const g = new THREE.Group();

    // Circular reflecting basin around tower base
    const baseLayer = new THREE.Group();
    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(12.2, 64), this.waterMat);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 1.03;
    baseLayer.add(waterDisc);
    const curb = new THREE.Mesh(new THREE.RingGeometry(12.1, 12.6, 64), this.primaryStoneMat);
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 1.05;
    baseLayer.add(curb);
    // Warm structural core spine
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 14.6, 24), this.warmInteriorMat);
    core.position.y = 8.2;
    core.castShadow = true;
    baseLayer.add(core);
    g.add(this._registerLayer(baseLayer, 0, 'belvedere'));

    // 14 progressively rotated concrete floor plates + cantilevered decks
    this.belvedereFloors = [];
    const floorCount = 14;
    for (let i = 0; i < floorCount; i++) {
      const floorGroup = new THREE.Group();
      const baseY = 1.65 + i * 0.96;
      floorGroup.position.y = baseY;

      const taper = 1 - (i / floorCount) * 0.24;
      const w = 12.8 * taper;
      const d = 8.2 * taper;

      // Floor slab
      this._addBox(floorGroup, w, 0.26, d, 0, 0, 0, this.primaryStoneMat);
      // Recessed glazing
      this._addBox(floorGroup, w * 0.84, 0.72, d * 0.84, 0, 0.48, 0, this.glassMat, false, false);
      // Corner structural piers
      const px = w * 0.42;
      const pz = d * 0.42;
      this._addBox(floorGroup, 0.34, 0.76, 0.34, px, 0.48, pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, px, 0.48, -pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, -pz, this.secondaryStoneMat);

      // Bronze brise-soleil edge fins on each floor
      for (let f = -2; f <= 2; f++) {
        this._addBox(floorGroup, 0.08, 0.72, 0.36, (f / 2.5) * px, 0.48, pz + 0.1, this.accentMetalMat);
      }

      // Dramatic cantilevered viewing balcony on levels 4, 8, 12
      if (i === 4 || i === 8 || i === 12) {
        this._addBox(floorGroup, 5.2, 0.28, 3.6, w * 0.5 + 1.8, 0.04, 0, this.secondaryStoneMat);
      }

      floorGroup.userData = { idx: i, baseY };
      g.add(this._registerLayer(floorGroup, 1 + (i / floorCount) * 2.6, 'belvedere'));
      this.belvedereFloors.push(floorGroup);
    }

    return g;
  }

  // ==================== PUBLIC CONTROLS ====================
  applySpec(partialSpec, immediate = false) {
    const typologyChanged = partialSpec.typology && partialSpec.typology !== this.targetSpec.typology;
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
    } else if (typologyChanged) {
      this.triggerAssembly();
    }
  }

  triggerAssembly() {
    this.assemblyTime = 0;
    this._assembling = true;
  }

  setExplode(val) {
    this.targetExplode = Math.max(0, Math.min(1, val));
  }

  setSectionCut(val) {
    this.targetSection = Math.max(0, Math.min(1, val));
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    const isTower = this.spec.typology === 'belvedere';
    if (mode === 'elevation') {
      this.camera.position.set(0, isTower ? 12 : 7.2, isTower ? 56 : 48);
      this.controls.target.set(0, isTower ? 11 : 5.2, 0);
    } else if (mode === 'axon') {
      this.camera.position.set(46, 38, 46);
      this.controls.target.set(0, isTower ? 10 : 4.5, 0);
    } else if (mode === 'orbit') {
      this.camera.position.set(42, isTower ? 26 : 21, 46);
      this.controls.target.set(0, isTower ? 10 : 4.8, 0);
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
    this.waterUniforms.uDeep.value.lerp(this._tmpColor.set(m.waterDeep), rate);
    this.waterUniforms.uShallow.value.lerp(this._tmpColor.set(m.waterShallow), rate);
    this.waterUniforms.uSunColor.value.lerp(this._tmpColor.set(m.sunColor), rate);
    this.sunbeamUniforms.uColor.value.lerp(this._tmpColor.set(m.sunColor), rate);
    this.warmInteriorMat.emissive.lerp(this._tmpColor.set(m.interiorGlow), rate);
    this.interiorLight.color.lerp(this._tmpColor.set(m.interiorGlow), rate);
    this.hemiLight.color.lerp(this._tmpColor.set(m.hemiSky), rate);
    this.hemiLight.groundColor.lerp(this._tmpColor.set(m.hemiGround), rate);
    this.sunLight.color.lerp(this._tmpColor.set(m.sunColor), rate);
  }

  update(dt, audio) {
    this.time += dt;
    const { sub = 0, bass = 0, mid = 0, high = 0, energy = 0 } = audio || {};

    // Smooth spec interpolation
    const rate = Math.min(1, dt * 3.2);
    this.spec.typology = this.targetSpec.typology;
    this.spec.material = this.targetSpec.material;
    ['sunHour', 'sunAzimuth', 'roofCantilever', 'elevationHeight', 'louverAngle', 'louverWave', 'oculusScale', 'interiorLight'].forEach(
      (k) => {
        this.spec[k] += (this.targetSpec[k] - this.spec[k]) * rate;
      }
    );

    // Explode, section cut, and assembly progress
    this.explodeAmount += (this.targetExplode - this.explodeAmount) * Math.min(1, dt * 5.0);
    this.sectionCut += (this.targetSection - this.sectionCut) * Math.min(1, dt * 6.0);
    if (this._assembling) {
      this.assemblyTime = Math.min(1, this.assemblyTime + dt * 0.85);
      if (this.assemblyTime >= 1) this._assembling = false;
    }

    // Update live 3D section-cut clipping plane
    const cutX = 24 - this.sectionCut * 38; // +24 (uncut) down to -14 (deep section)
    this.clipPlane.constant = cutX;
    this.waterUniforms.uClipX.value = cutX;
    this.sectionGuide.visible = this.sectionCut > 0.02;
    this.sectionGuide.position.x = cutX;

    this._syncColors(Math.min(1, dt * 2.8));

    this.pavilionGroup.visible = this.spec.typology === 'pavilion';
    this.galleryGroup.visible = this.spec.typology === 'gallery';
    this.cloisterGroup.visible = this.spec.typology === 'cloister';
    this.belvedereGroup.visible = this.spec.typology === 'belvedere';

    // Real solar position
    const normDay = Math.max(0.02, Math.min(0.98, (this.spec.sunHour - 6) / 14));
    const altRad = (Math.sin(normDay * Math.PI) * 58 + 7) * (Math.PI / 180);
    const azRad = ((this.spec.sunAzimuth + mid * 8) * Math.PI) / 180 + (normDay - 0.5) * 1.4;
    const dist = 68;
    this.sunLight.position.set(
      Math.cos(altRad) * Math.sin(azRad) * dist,
      Math.sin(altRad) * dist,
      Math.cos(altRad) * Math.cos(azRad) * dist
    );

    // Update animated reflecting pool water shader
    this.waterUniforms.uTime.value = this.time;
    this.waterUniforms.uRippleAmp.value = 0.35 + energy * 1.8;
    this.waterUniforms.uSunDir.value.copy(this.sunLight.position).normalize();

    const duskFactor = 1 - Math.sin(normDay * Math.PI);
    const isDarkMat = this.materialPalette.uiTheme === 'dark';
    this.sunLight.intensity = (isDarkMat ? 1.55 : 2.35) * (0.55 + 0.5 * Math.sin(normDay * Math.PI));
    this.hemiLight.intensity = isDarkMat ? 0.55 : 0.85 - duskFactor * 0.25;

    const glowLevel = this.spec.interiorLight + duskFactor * 0.55 + high * 0.45;
    this.warmInteriorMat.emissiveIntensity = 0.2 + glowLevel * 0.95;
    this.interiorLight.intensity = 10 + glowLevel * 38;
    this.sunbeamUniforms.uOpacity.value = isDarkMat ? 0.04 : 0.08 + Math.sin(normDay * Math.PI) * 0.06;

    // Apply Exploded Axonometric + Piece-by-Piece Assembly offsets across active study layers
    const explodeLift = this.explodeAmount * 2.5;
    for (const part of this.layeredParts) {
      if (part.study !== this.spec.typology) continue;
      // Staggered assembly window per layer
      const start = Math.min(0.65, part.layer * 0.16);
      const localP = easeOutCubic((this.assemblyTime - start) / Math.max(0.2, 1 - start));
      const assembleDrop = (1 - localP) * (10 + part.layer * 3.5);
      part.obj.position.y = part.baseY + part.layer * explodeLift + assembleDrop;
    }

    // Physical architectural kinetics (louvers, roof span, helical twist)
    const baseLouverRad = (this.spec.louverAngle * Math.PI) / 180;
    const waveAmp = this.spec.louverWave * (0.28 + mid * 0.85);
    const roofBreath = (sub * 0.45 + bass * 0.25) * 0.6;

    if (this.pavilionGroup.visible) {
      this.pavilionRoof.position.y += (this.spec.elevationHeight - 1.0) * 6.0 + roofBreath;
      this.pavilionRoof.scale.set(this.spec.roofCantilever, 1, 0.9 + this.spec.oculusScale * 0.12);
      this.pavilionSunbeam.rotation.y = Math.atan2(this.sunLight.position.x, this.sunLight.position.z);
      this.pavilionSunbeam.rotation.z = -0.28 * (1 - Math.sin(normDay * Math.PI));
      this.pavilionLouvers.forEach((blade, i) => {
        blade.rotation.y = baseLouverRad + Math.sin(this.time * 0.95 + i * 0.24) * waveAmp;
      });
    }

    if (this.galleryGroup.visible) {
      this.galleryCantilever.position.x = 3.5 + (this.spec.roofCantilever - 1.0) * 5.0 + bass * 0.55;
      this.galleryCantilever.position.y += (this.spec.elevationHeight - 1.0) * 5.0 + roofBreath * 0.7;
      this.galleryCrown.position.y += (this.spec.elevationHeight - 1.0) * 7.0 + roofBreath * 0.9;
      this.galleryLouvers.forEach((blade, i) => {
        blade.rotation.y = baseLouverRad + Math.sin(this.time * 0.85 + i * 0.26) * waveAmp;
      });
    }

    if (this.cloisterGroup.visible) {
      this.cloisterRoof.position.y += (this.spec.elevationHeight - 1.0) * 5.0 + roofBreath * 0.5;
      this.cloisterLouvers.forEach((blade, i) => {
        blade.rotation.z = baseLouverRad * 0.85 + Math.sin(this.time * 0.75 + i * 0.3) * waveAmp;
      });
    }

    if (this.belvedereGroup.visible) {
      const twistPerFloor = 0.12 + (this.spec.louverAngle / 80) * 0.14 + mid * 0.06;
      this.belvedereFloors.forEach((fl, i) => {
        fl.rotation.y = i * twistPerFloor + Math.sin(this.time * 0.55 + i * 0.22) * 0.05 * this.spec.louverWave;
        fl.scale.set(this.spec.roofCantilever * 0.95, this.spec.elevationHeight, this.spec.roofCantilever * 0.95);
      });
    }

    if (this.cameraMode === 'auto' && !this._userInteracting) {
      const a = this.time * 0.12;
      const isTower = this.spec.typology === 'belvedere';
      const r = isTower ? 54 : 48;
      this.camera.position.lerp(
        new THREE.Vector3(
          Math.cos(a) * r,
          (isTower ? 22 : 16.5) + Math.sin(this.time * 0.2) * 4.0,
          Math.sin(a) * r
        ),
        Math.min(1, dt * 1.4)
      );
      this.controls.target.lerp(new THREE.Vector3(0, isTower ? 11 : 4.8, 0), Math.min(1, dt * 1.4));
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
