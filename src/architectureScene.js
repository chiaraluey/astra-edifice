import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Water } from 'three/addons/objects/Water.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DEFAULT_SPEC, MATERIALS } from './astraScores.js';
import {
  buildCommandBunker,
  buildRadarTower,
  buildHardenedHangar,
  buildCoastalCasemate,
  buildCustomMilitaryStructure,
} from './militaryStructures.js';

function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function loadPBRPack(loader, prefix, repeatX, repeatY, skipDiff = false) {
  const configure = (tex, isSRGB = false) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: skipDiff ? null : configure(loader.load(`./textures/${prefix}_diff.jpg`), true),
    normalMap: configure(loader.load(`./textures/${prefix}_nor.jpg`), false),
    roughnessMap: configure(loader.load(`./textures/${prefix}_rough.jpg`), false),
  };
}

export class ArchitectureScene {
  constructor(container) {
    this.container = container;
    this.spec = { ...DEFAULT_SPEC };
    this.targetSpec = { ...DEFAULT_SPEC };
    this.materialPalette = MATERIALS[this.spec.material];
    this.cameraMode = 'orbit';
    this.time = 0;

    this.explodeAmount = 0;
    this.targetExplode = 0;
    this.sectionCut = 0;
    this.targetSection = 0;
    this.assemblyTime = 1.0;
    this._assembling = false;
    this.layeredParts = [];

    // Native hardware-antialiased WebGLRenderer (fast, zero postprocessing/glass glitches)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd7dde3);
    this.scene.fog = new THREE.FogExp2(0xd5dce2, 0.0048);

    // Architectural 45mm eye-level photography lens
    this.camera = new THREE.PerspectiveCamera(
      29,
      container.clientWidth / container.clientHeight,
      0.2,
      400
    );
    this.camera.position.set(22, 5.2, 29);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 3.6, -1.2);
    this.controls.minDistance = 12;
    this.controls.maxDistance = 80;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.update();

    this.walkMode = false;
    this.walkFloor = 0;
    this.walkYaw = 0;
    this.walkPitch = -0.04;
    this.walkKeys = {};
    this.walkPhase = 0;
    this.targetWalkY = 2.65;
    this._draggingWalk = false;
    this._lastPointer = { x: 0, y: 0 };
    this._pointerDownPos = { x: 0, y: 0 };
    this.interactiveOpenables = [];
    this.walkColliders = [];
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this._hoveredOpenable = null;
    this.onInteractHint = null;
    this._initWalkControls();
    this._initInteractionControls();

    // Live 3D Section-Cut Clipping Plane
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 28);

    // Prioritize GLTF furniture models first so Walk Inside is immediately furnished
    this.gltfLoader = new GLTFLoader();
    this.modelTemplates = {};
    this.modelSlots = [];
    this._preloadGLTFModels();

    // Load Real Photographic Poly Haven HDRIs (Day first, Dusk after day finishes)
    this.hdrs = { day: null, dusk: null };
    this._activeHdr = null;
    this.rgbeLoader = new RGBELoader();
    this.rgbeLoader.load('./textures/sky_day.hdr', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.hdrs.day = tex;
      this._syncEnvironment();
      this.rgbeLoader.load('./textures/sky_dusk.hdr', (duskTex) => {
        duskTex.mapping = THREE.EquirectangularReflectionMapping;
        this.hdrs.dusk = duskTex;
        this._syncEnvironment();
      });
    });

    // Load Real CC0 1K PBR Texture Packs
    this.texLoader = new THREE.TextureLoader();
    this.pbrPacks = {
      travertine: loadPBRPack(this.texLoader, 'travertine', 2.8, 2.8),
      concrete: loadPBRPack(this.texLoader, 'concrete', 3.2, 3.2),
      quartzite: loadPBRPack(this.texLoader, 'quartzite', 3.8, 3.8),
      gravel: loadPBRPack(this.texLoader, 'gravel', 34, 34),
      parquet: loadPBRPack(this.texLoader, 'parquet', 4.5, 3.5),
      plaster: loadPBRPack(this.texLoader, 'plaster', 3.5, 2.5),
      marble: loadPBRPack(this.texLoader, 'marble', 2.2, 1.5),
      walnut: loadPBRPack(this.texLoader, 'walnut', 2.4, 1.8),
      rug: loadPBRPack(this.texLoader, 'rug', 6.0, 4.5, true),
    };
    this.waterNormals = this.texLoader.load('./textures/waternormals.jpg', (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    });

    this._buildLighting();
    this._buildMaterials();
    this._buildSiteContext();
    this._buildSectionGuide();

    this.radarDishes = [];
    this.bunkerGroup = buildCommandBunker(this);
    this.radarGroup = buildRadarTower(this);
    this.hangarGroup = buildHardenedHangar(this);
    this.casemateGroup = buildCoastalCasemate(this);
    this.pavilionGroup = this._buildWaterPavilion();
    this.galleryGroup = this._buildCantileverGallery();
    this.cloisterGroup = this._buildCourtyardCloister();
    this.belvedereGroup = this._buildHelicalBelvedere();
    this.customGroup = new THREE.Group();
    this.customGroup.visible = false;
    this.customLouvers = [];
    this.customFloors = [];
    this.customWaterMeshes = [];

    this.scene.add(this.bunkerGroup);
    this.scene.add(this.radarGroup);
    this.scene.add(this.hangarGroup);
    this.scene.add(this.casemateGroup);
    this.scene.add(this.pavilionGroup);
    this.scene.add(this.galleryGroup);
    this.scene.add(this.cloisterGroup);
    this.scene.add(this.belvedereGroup);
    this.scene.add(this.customGroup);

    this.applySpec(this.spec, true);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  _syncEnvironment() {
    const useDusk = this.materialPalette.uiTheme === 'dark' || this.spec.sunHour >= 16.8 || this.spec.sunHour <= 7.6;
    const key = useDusk ? 'dusk' : 'day';
    const tex = this.hdrs[key] || this.hdrs.day || this.hdrs.dusk;
    if (!tex || this._activeHdr === key) return;
    this._activeHdr = key;
    this.scene.background = tex;
    this.scene.backgroundBlurriness = 0.03;
    this.scene.backgroundIntensity = useDusk ? 0.92 : 1.0;
    this.scene.environment = tex;
    this.scene.environmentIntensity = useDusk ? 0.72 : 0.95;
  }

  _buildLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xe6eef7, 0x8a7f72, 0.52);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffeed6, 3.25);
    this.sunLight.position.set(34, 28, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 130;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Subtle cool sky fill opposite the sun so shadowed facades retain architectural depth
    this.fillLight = new THREE.DirectionalLight(0xcbd9ea, 0.48);
    this.fillLight.position.set(-28, 16, -18);
    this.scene.add(this.fillLight);

    // Warm recessed architectural gallery wash
    this.interiorLight = new THREE.PointLight(0xffd7a3, 24, 28, 1.4);
    this.interiorLight.position.set(0, 4.2, -3.5);
    this.scene.add(this.interiorLight);
  }

  _buildMaterials() {
    const planes = [this.clipPlane];
    const pack = this.pbrPacks.travertine;

    this.primaryStoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xf2ece2),
      map: pack.map,
      normalMap: pack.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pack.roughnessMap,
      roughness: 0.84,
      metalness: 0.03,
      envMapIntensity: 1.0,
      clippingPlanes: planes,
      clipShadows: true,
      side: THREE.DoubleSide,
    });

    this.secondaryStoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xd5cdc0),
      map: pack.map,
      normalMap: pack.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: pack.roughnessMap,
      roughness: 0.9,
      metalness: 0.04,
      envMapIntensity: 0.85,
      clippingPlanes: planes,
      clipShadows: true,
      side: THREE.DoubleSide,
    });

    this.accentMetalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x362e27),
      roughness: 0.3,
      metalness: 0.86,
      envMapIntensity: 1.5,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.darkFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1b1c1e),
      roughness: 0.38,
      metalness: 0.78,
      envMapIntensity: 1.25,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xdce8ef),
      roughness: 0.05,
      metalness: 0.08,
      transmission: 0.68,
      thickness: 0.25,
      ior: 1.52,
      reflectivity: 0.95,
      envMapIntensity: 1.9,
      transparent: true,
      opacity: 0.85,
      clippingPlanes: planes,
    });

    this.warmInteriorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xfff1d8),
      emissive: new THREE.Color(0xffbe6b),
      emissiveIntensity: 0.85,
      roughness: 0.65,
      metalness: 0.0,
      clippingPlanes: planes,
      side: THREE.DoubleSide,
    });

    this.woodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x886242),
      roughness: 0.68,
      metalness: 0.05,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.foliageMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x3f543d),
      roughness: 0.88,
      metalness: 0.0,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.ironMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x262422),
      roughness: 0.34,
      metalness: 0.86,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.terracottaMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xb46244),
      roughness: 0.82,
      metalness: 0.02,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.flowerMats = [
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0xd96b78), roughness: 0.72, clippingPlanes: planes }), // rose
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0xe8a848), roughness: 0.72, clippingPlanes: planes }), // marigold
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9a7ec4), roughness: 0.72, clippingPlanes: planes }), // lavender
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0xf6ead6), roughness: 0.72, clippingPlanes: planes }), // cream bloom
    ];

    // Interior furniture & finish materials (Real Poly Haven 1K PBR!)
    this.oakFloorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xe6d6c3),
      map: this.pbrPacks.parquet.map,
      normalMap: this.pbrPacks.parquet.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.pbrPacks.parquet.roughnessMap,
      roughness: 0.62,
      metalness: 0.04,
      clippingPlanes: planes,
    });
    this.plasterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xf6f2ea),
      map: this.pbrPacks.plaster.map,
      normalMap: this.pbrPacks.plaster.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: this.pbrPacks.plaster.roughnessMap,
      roughness: 0.9,
      metalness: 0.0,
      clippingPlanes: planes,
    });
    this.ceilingPlasterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xf8f6f2),
      normalMap: this.pbrPacks.plaster.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.94,
      metalness: 0.0,
      clippingPlanes: planes,
    });
    this.linenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xebe5da),
      roughness: 0.92,
      metalness: 0.0,
      clippingPlanes: planes,
    });
    this.walnutMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x8e6b52),
      map: this.pbrPacks.walnut.map,
      normalMap: this.pbrPacks.walnut.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: this.pbrPacks.walnut.roughnessMap,
      roughness: 0.58,
      metalness: 0.05,
      clippingPlanes: planes,
    });
    this.marbleMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xfaf8f5),
      map: this.pbrPacks.marble.map,
      normalMap: this.pbrPacks.marble.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: this.pbrPacks.marble.roughnessMap,
      roughness: 0.22,
      metalness: 0.04,
      clippingPlanes: planes,
    });
    this.rugMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x5a554d),
      normalMap: this.pbrPacks.rug.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: this.pbrPacks.rug.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      clippingPlanes: planes,
    });
    this.artMat = new THREE.MeshStandardMaterial({
      map: this._createGalleryArtTexture(),
      roughness: 0.84,
      metalness: 0.0,
      clippingPlanes: planes,
    });

    this.waterMeshes = [];
  }

  _createMirrorWater(geometry, yPos) {
    const water = new Water(geometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: this.waterNormals,
      sunDirection: new THREE.Vector3(0.6, 0.5, 0.4).normalize(),
      sunColor: 0xffe8c8,
      waterColor: 0x0d2836,
      distortionScale: 0.85,
      fog: true,
    });
    water.rotation.x = -Math.PI / 2;
    water.position.y = yPos;
    water.material.uniforms.size.value = 2.6;
    this.waterMeshes.push(water);
    return water;
  }

  _addCollider(study, minX, maxX, minZ, maxZ, floor = 0, openableRef = null) {
    this.walkColliders.push({ study, minX, maxX, minZ, maxZ, floor, openableRef });
  }

  _addOpenable(parent, opts) {
    const {
      study,
      kind = 'window',
      label = 'window',
      hingeX,
      hingeY,
      hingeZ,
      w,
      h,
      d = 0.08,
      leafOffsetX,
      openAngle = -1.25,
      isOpen = false,
      isGlass = true,
      frameMat = this.ironMat,
      leafMat = this.glassMat,
    } = opts;

    const pivot = new THREE.Group();
    pivot.position.set(hingeX, hingeY, hingeZ);
    const startAngle = isOpen ? openAngle : 0;
    pivot.rotation.y = startAngle;

    const openable = {
      study,
      kind,
      label,
      pivot,
      isOpen,
      openAngle,
      currentAngle: startAngle,
    };

    const tag = (mesh) => {
      mesh.userData.openable = openable;
      return mesh;
    };

    if (isGlass) {
      // Glazed casement window or glass pivot door with real perimeter frame & bronze handle
      tag(this._addBlock(pivot, w - 0.1, h - 0.1, Math.max(0.04, d * 0.5), leafOffsetX, h * 0.5, 0, leafMat, false, false));
      tag(this._addBlock(pivot, w, 0.07, d, leafOffsetX, h - 0.035, 0, frameMat));
      tag(this._addBlock(pivot, w, 0.07, d, leafOffsetX, 0.035, 0, frameMat));
      tag(this._addBlock(pivot, 0.07, h, d, leafOffsetX - w * 0.5 + 0.035, h * 0.5, 0, frameMat));
      tag(this._addBlock(pivot, 0.07, h, d, leafOffsetX + w * 0.5 - 0.035, h * 0.5, 0, frameMat));
      // Horizontal mullion bar
      tag(this._addBlock(pivot, w - 0.08, 0.045, d * 0.85, leafOffsetX, h * 0.52, 0, frameMat));
    } else {
      // Solid architectural timber door leaf with recessed panel frame
      tag(this._addBlock(pivot, w, h, d, leafOffsetX, h * 0.5, 0, leafMat));
    }

    // Brushed-bronze architectural handle on the latch edge (both sides so clickable inside & outside)
    const handleX = leafOffsetX + (leafOffsetX >= 0 ? w * 0.42 : -w * 0.42);
    const handleY = kind === 'door' ? Math.min(1.12, h * 0.42) : h * 0.48;
    tag(this._addBlock(pivot, 0.04, 0.24, d + 0.1, handleX, handleY, 0, this.accentMetalMat, false, false));

    parent.add(pivot);
    this.interactiveOpenables.push(openable);
    return openable;
  }

  _initInteractionControls() {
    const dom = this.renderer.domElement;
    const getHitOpenable = (clientX, clientY) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const activeStudy = this.spec.typology;
      const targets = [];
      for (const op of this.interactiveOpenables) {
        if (op.study === activeStudy && op.pivot.parent) {
          targets.push(op.pivot);
        }
      }
      if (!targets.length) return null;
      const hits = this.raycaster.intersectObjects(targets, true);
      for (const h of hits) {
        if (h.object?.userData?.openable) return h.object.userData.openable;
      }
      return null;
    };

    dom.addEventListener('pointerdown', (e) => {
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
      if (this._draggingWalk) return;
      const hit = getHitOpenable(e.clientX, e.clientY);
      if (hit !== this._hoveredOpenable) {
        this._hoveredOpenable = hit;
        dom.style.cursor = hit ? 'pointer' : '';
        if (this.onInteractHint) {
          this.onInteractHint(hit ? `Click to ${hit.isOpen ? 'close' : 'open'} ${hit.label}` : '');
        }
      }
    });

    dom.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
      if (dist > 6) return; // Dragged to orbit/look — do not toggle
      const hit = getHitOpenable(e.clientX, e.clientY);
      if (hit) {
        hit.isOpen = !hit.isOpen;
        if (this.onInteractHint) {
          this.onInteractHint(`Click to ${hit.isOpen ? 'close' : 'open'} ${hit.label}`);
        }
      }
    });
  }

  _buildSiteContext() {
    const gravel = this.pbrPacks.gravel;
    this.groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xbdb6aa),
      map: gravel.map,
      normalMap: gravel.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: gravel.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.65,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(220, 64), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Beveled stone site podium
    const podium = new THREE.Mesh(
      new RoundedBoxGeometry(44, 0.24, 36, 3, 0.04),
      this.secondaryStoneMat
    );
    podium.position.y = 0.1;
    podium.receiveShadow = true;
    this.scene.add(podium);
  }

  _buildSectionGuide() {
    const geo = new THREE.PlaneGeometry(34, 24);
    const edges = new THREE.EdgesGeometry(geo);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xc2492a,
      transparent: true,
      opacity: 0.8,
    });
    this.sectionGuide = new THREE.LineSegments(edges, lineMat);
    this.sectionGuide.rotation.y = Math.PI / 2;
    this.sectionGuide.position.set(24, 10, 0);
    this.sectionGuide.visible = false;
    this.scene.add(this.sectionGuide);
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

  // Beveled architectural block (catches real specular light on chamfered edges)
  _addBlock(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true) {
    const bevel = Math.min(0.045, w * 0.12, h * 0.18, d * 0.12);
    const geo = bevel > 0.012
      ? new RoundedBoxGeometry(w, h, d, 2, bevel)
      : new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  }

  // ==================== STUDY 01: WATER PAVILION ====================
  _buildWaterPavilion() {
    const g = new THREE.Group();

    // Layer 0: Stepped beveled plinth + dark basalt pool bed
    const plinth = new THREE.Group();
    this._addBlock(plinth, 32, 0.44, 22, 0, 0.42, 0, this.secondaryStoneMat);
    this._addBlock(plinth, 28, 0.5, 18.4, 0, 0.86, 0, this.primaryStoneMat);
    this._addBlock(plinth, 24.4, 0.12, 10.6, 0, 1.05, 2.9, this.darkFrameMat, false, true);
    for (let s = 0; s < 4; s++) {
      this._addBlock(plinth, 1.05, 0.22, 5.4, -15.4 + s * 0.65, 0.28 + s * 0.21, -4.6, this.primaryStoneMat);
    }
    g.add(this._registerLayer(plinth, 0, 'pavilion'));

    // Layer 0.45: Real planar-reflection Water + travertine stepping stones
    const basin = new THREE.Group();
    const water = this._createMirrorWater(new THREE.PlaneGeometry(24.2, 10.4), 1.12);
    water.position.set(0, 1.12, 2.9);
    basin.add(water);
    for (let i = 0; i < 6; i++) {
      this._addBlock(basin, 1.45, 0.16, 1.02, -5.0 + i * 2.0, 1.14, 2.9, this.primaryStoneMat);
    }
    g.add(this._registerLayer(basin, 0.45, 'pavilion'));

    // Layer 1: Raised sanctuary deck, shadow gap & sculptural monolith
    const terrace = new THREE.Group();
    this._addBlock(terrace, 22.8, 0.36, 7.8, 0, 1.3, -4.2, this.primaryStoneMat);
    this._addBlock(terrace, 22.4, 0.1, 7.4, 0, 1.1, -4.2, this.darkFrameMat);
    // Minimal bronze monolith sculpture reflecting in the pool
    this._addBlock(terrace, 0.85, 2.35, 0.85, 6.2, 2.65, -3.6, this.accentMetalMat);
    g.add(this._registerLayer(terrace, 1, 'pavilion'));

    // Layer 2: Sculptural curved sanctuary wall, colonnade, frameless glass & bronze louvers
    const structure = new THREE.Group();
    this._addBlock(structure, 20.6, 5.2, 0.56, 0, 4.0, -7.6, this.primaryStoneMat);
    this._addBlock(structure, 0.56, 5.2, 7.0, -10.3, 4.0, -4.4, this.primaryStoneMat);
    // Curved architectural feature wall (Tadao Ando style) on east wing
    const curveWall = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 5.1, 36, 1, true, Math.PI * 0.12, Math.PI * 0.42),
      this.primaryStoneMat
    );
    curveWall.position.set(7.2, 4.0, -4.2);
    curveWall.castShadow = true;
    curveWall.receiveShadow = true;
    structure.add(curveWall);

    // Furnished living room & kitchen inside (pavilion theme + real wall/island colliders)
    this._buildFurnishedInterior(structure, 16.6, 5.4, 1.48, -4.4, 0, 4.6, 'pavilion', 'pavilion');
    // 8 individually clickable hinged architectural glass casement windows & center pivot doors
    for (let b = -4; b < 4; b++) {
      const bayX = b * 2.25;
      const isCenterDoor = b === -1 || b === 0;
      const hingeLeft = b !== 0;
      const op = this._addOpenable(structure, {
        study: 'pavilion',
        kind: isCenterDoor ? 'door' : 'window',
        label: isCenterDoor ? 'glass patio door' : 'casement window',
        hingeX: hingeLeft ? bayX + 0.04 : bayX + 2.21,
        hingeY: 1.56,
        hingeZ: -1.6,
        w: 2.16,
        h: 4.7,
        d: 0.09,
        leafOffsetX: hingeLeft ? 1.08 : -1.08,
        openAngle: hingeLeft ? -1.35 : 1.35,
        isOpen: isCenterDoor,
        isGlass: true,
        frameMat: this.darkFrameMat,
        leafMat: this.glassMat,
      });
      this._addCollider('pavilion', bayX, bayX + 2.25, -1.78, -1.42, 0, op);
    }
    for (let m = -4; m <= 4; m++) {
      this._addBlock(structure, 0.07, 4.88, 0.16, m * 2.25, 3.9, -1.6, this.darkFrameMat);
    }
    this._addBlock(structure, 18.1, 0.1, 0.18, 0, 6.3, -1.6, this.darkFrameMat);
    this._addBlock(structure, 18.1, 0.1, 0.18, 0, 1.52, -1.6, this.darkFrameMat);

    // Rhythmic stone colonnade
    for (let i = 0; i < 8; i++) {
      const x = -9.6 + i * 2.74;
      this._addBlock(structure, 0.42, 5.25, 0.42, x, 4.04, -0.5, this.primaryStoneMat);
    }

    // 32 rotating bronze brise-soleil louvers
    this.pavilionLouvers = [];
    for (let i = 0; i < 32; i++) {
      const x = -9.3 + i * 0.6;
      const louver = this._addBlock(structure, 0.065, 4.85, 0.46, x, 4.0, -0.95, this.accentMetalMat);
      louver.userData.index = i;
      this.pavilionLouvers.push(louver);
    }
    g.add(this._registerLayer(structure, 2, 'pavilion'));

    // Layer 3: Cantilevered travertine roof with coffered soffit ribs, warm cove & oculus
    this.pavilionRoof = new THREE.Group();
    this.pavilionRoof.position.set(0, 6.76, -1.4);
    this._addBlock(this.pavilionRoof, 27.6, 0.58, 16.0, 0, 0, 0, this.primaryStoneMat);
    // Coffered underside soffit ribs (visible from low eye-level camera & reflected in water!)
    for (let r = -5; r <= 5; r++) {
      this._addBlock(this.pavilionRoof, 0.18, 0.24, 14.4, r * 2.4, -0.36, 0, this.secondaryStoneMat);
    }
    // Warm recessed ceiling light cove strip
    this._addBlock(this.pavilionRoof, 22.0, 0.08, 0.26, 0, -0.3, -2.8, this.warmInteriorMat, false, false);
    // Perimeter bronze drip trim
    this._addBlock(this.pavilionRoof, 27.8, 0.1, 0.12, 0, 0.24, 8.02, this.accentMetalMat);
    this._addBlock(this.pavilionRoof, 27.8, 0.1, 0.12, 0, 0.24, -8.02, this.accentMetalMat);
    this._addBlock(this.pavilionRoof, 0.12, 0.1, 16.1, -13.84, 0.24, 0, this.accentMetalMat);
    this._addBlock(this.pavilionRoof, 0.12, 0.1, 16.1, 13.84, 0.24, 0, this.accentMetalMat);

    this.pavilionOculus = new THREE.Group();
    const oculusRim = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.55, 48), this.accentMetalMat);
    oculusRim.rotation.x = -Math.PI / 2;
    oculusRim.position.set(2.4, 0.32, -2.0);
    this.pavilionOculus.add(oculusRim);
    const oculusGlass = new THREE.Mesh(new THREE.CircleGeometry(2.05, 48), this.glassMat);
    oculusGlass.rotation.x = -Math.PI / 2;
    oculusGlass.position.set(2.4, 0.3, -2.0);
    this.pavilionOculus.add(oculusGlass);
    this.pavilionRoof.add(this.pavilionOculus);
    g.add(this._registerLayer(this.pavilionRoof, 3.1, 'pavilion'));

    return g;
  }

  // ==================== STUDY 02: CANTILEVER GALLERY ====================
  _buildCantileverGallery() {
    const g = new THREE.Group();

    const base = new THREE.Group();
    this._addBlock(base, 31, 0.5, 22, 0, 0.42, 0, this.secondaryStoneMat);
    this._addBlock(base, 27, 0.46, 18, 0, 0.88, 0, this.primaryStoneMat);
    this._addBlock(base, 14.4, 0.1, 10.6, 5.2, 1.04, 2.2, this.darkFrameMat, false, true);
    const pool = this._createMirrorWater(new THREE.PlaneGeometry(14.2, 10.4), 1.12);
    pool.position.set(5.2, 1.12, 2.2);
    base.add(pool);
    g.add(this._registerLayer(base, 0, 'gallery'));

    const lower = new THREE.Group();
    this._addBlock(lower, 15.2, 4.4, 9.4, -3.2, 3.28, -2.2, this.primaryStoneMat);
    this._addBlock(lower, 13.0, 3.7, 0.1, -3.2, 3.18, 2.52, this.glassMat, false, false);
    for (let m = -3; m <= 3; m++) {
      this._addBlock(lower, 0.08, 3.75, 0.18, -3.2 + m * 2.1, 3.18, 2.52, this.darkFrameMat);
    }
    this._addBlock(lower, 12.2, 3.4, 0.16, -3.2, 3.18, 1.9, this.warmInteriorMat, false, false);
    this._addBlock(lower, 1.0, 4.5, 1.0, 7.6, 3.34, -1.6, this.secondaryStoneMat);
    this._addBlock(lower, 1.0, 4.5, 1.0, 7.6, 3.34, 2.6, this.secondaryStoneMat);

    for (let s = 0; s < 15; s++) {
      this._addBlock(lower, 2.6, 0.24, 0.56, -11.4, 1.24 + s * 0.3, 4.0 - s * 0.44, this.secondaryStoneMat);
    }
    g.add(this._registerLayer(lower, 1.1, 'gallery'));

    this.galleryCantilever = new THREE.Group();
    this.galleryCantilever.position.set(2.4, 7.48, 0.4);
    this._addBlock(this.galleryCantilever, 21.8, 0.6, 8.8, 0, -1.85, 0, this.primaryStoneMat);
    this._addBlock(this.galleryCantilever, 21.8, 0.6, 8.8, 0, 1.95, 0, this.primaryStoneMat);
    this._addBlock(this.galleryCantilever, 21.8, 3.4, 0.52, 0, 0.05, -4.15, this.primaryStoneMat);
    this._addBlock(this.galleryCantilever, 20.6, 3.2, 0.1, 0, 0.05, 4.2, this.glassMat, false, false);
    this._addBlock(this.galleryCantilever, 19.6, 2.8, 0.16, 0, 0.05, -3.55, this.warmInteriorMat, false, false);

    this.galleryLouvers = [];
    for (let i = 0; i < 24; i++) {
      const x = -9.4 + i * 0.82;
      const fin = this._addBlock(this.galleryCantilever, 0.08, 3.3, 0.5, x, 0.05, 4.35, this.accentMetalMat);
      fin.userData.index = i;
      this.galleryLouvers.push(fin);
    }
    g.add(this._registerLayer(this.galleryCantilever, 2.3, 'gallery'));

    this.galleryCrown = new THREE.Group();
    this.galleryCrown.position.set(-4.2, 11.12, -1.2);
    this._addBlock(this.galleryCrown, 11.6, 2.7, 6.2, 0, 0, 0, this.secondaryStoneMat);
    this._addBlock(this.galleryCrown, 9.6, 1.9, 0.1, 0, 0, 3.12, this.glassMat, false, false);
    g.add(this._registerLayer(this.galleryCrown, 3.4, 'gallery'));

    return g;
  }

  // ==================== STUDY 03: COURTYARD CLOISTER ====================
  _buildCourtyardCloister() {
    const g = new THREE.Group();

    const base = new THREE.Group();
    this._addBlock(base, 27, 0.7, 27, 0, 0.48, 0, this.secondaryStoneMat);
    this._addBlock(base, 14.6, 0.1, 14.6, 0, 0.8, 0, this.darkFrameMat, false, true);
    const pool = this._createMirrorWater(new THREE.PlaneGeometry(14.4, 14.4), 0.88);
    pool.position.set(0, 0.88, 0);
    base.add(pool);
    this._addBlock(base, 4.8, 0.32, 4.8, 0, 0.98, 0, this.primaryStoneMat);
    this._addBlock(base, 1.0, 1.75, 1.0, 0, 2.02, 0, this.accentMetalMat);
    this._addBlock(base, 1.6, 0.2, 4.8, 0, 0.96, 4.8, this.primaryStoneMat);
    g.add(this._registerLayer(base, 0, 'cloister'));

    const arcade = new THREE.Group();
    this._addBlock(arcade, 25, 4.8, 0.62, 0, 3.24, -12.2, this.primaryStoneMat);
    this._addBlock(arcade, 0.62, 4.8, 25, -12.2, 3.24, 0, this.primaryStoneMat);
    this._addBlock(arcade, 0.62, 4.8, 25, 12.2, 3.24, 0, this.primaryStoneMat);
    this._addBlock(arcade, 9.2, 4.8, 0.62, -7.8, 3.24, 12.2, this.primaryStoneMat);
    this._addBlock(arcade, 9.2, 4.8, 0.62, 7.8, 3.24, 12.2, this.primaryStoneMat);
    this._addBlock(arcade, 22, 3.6, 0.16, 0, 2.94, -11.75, this.warmInteriorMat, false, false);

    for (let i = -3; i <= 3; i++) {
      const p = i * 2.5;
      this._addBlock(arcade, 0.44, 4.85, 0.44, p, 3.24, -7.5, this.primaryStoneMat);
      this._addBlock(arcade, 0.44, 4.85, 0.44, p, 3.24, 7.5, this.primaryStoneMat);
      if (Math.abs(i) < 3) {
        this._addBlock(arcade, 0.44, 4.85, 0.44, -7.5, 3.24, p, this.primaryStoneMat);
        this._addBlock(arcade, 0.44, 4.85, 0.44, 7.5, 3.24, p, this.primaryStoneMat);
      }
    }
    g.add(this._registerLayer(arcade, 1.4, 'cloister'));

    this.cloisterRoof = new THREE.Group();
    this.cloisterRoof.position.y = 5.98;
    this._addBlock(this.cloisterRoof, 26.8, 0.62, 5.8, 0, 0, -10.5, this.primaryStoneMat);
    this._addBlock(this.cloisterRoof, 26.8, 0.62, 5.8, 0, 0, 10.5, this.primaryStoneMat);
    this._addBlock(this.cloisterRoof, 5.8, 0.62, 15.6, -10.5, 0, 0, this.primaryStoneMat);
    this._addBlock(this.cloisterRoof, 5.8, 0.62, 15.6, 10.5, 0, 0, this.primaryStoneMat);

    this.cloisterLouvers = [];
    for (let i = 0; i < 16; i++) {
      const z = -6.9 + i * 0.92;
      const beam = this._addBlock(this.cloisterRoof, 14.8, 0.1, 0.4, 0, 0.08, z, this.accentMetalMat);
      beam.userData.index = i;
      this.cloisterLouvers.push(beam);
    }
    g.add(this._registerLayer(this.cloisterRoof, 2.8, 'cloister'));

    return g;
  }

  // ==================== STUDY 04: SPIRAL BELVEDERE ====================
  _buildHelicalBelvedere() {
    const g = new THREE.Group();

    const baseLayer = new THREE.Group();
    this._addBlock(baseLayer, 28, 0.5, 28, 0, 0.42, 0, this.secondaryStoneMat);
    this._addBlock(baseLayer, 24.4, 0.42, 24.4, 0, 0.82, 0, this.primaryStoneMat);

    const waterDisc = this._createMirrorWater(new THREE.CircleGeometry(11.8, 64), 1.08);
    baseLayer.add(waterDisc);
    const curb = new THREE.Mesh(new THREE.RingGeometry(11.7, 12.25, 64), this.primaryStoneMat);
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 1.1;
    baseLayer.add(curb);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.4, 14.6, 28), this.warmInteriorMat);
    core.position.y = 8.2;
    core.castShadow = true;
    baseLayer.add(core);
    g.add(this._registerLayer(baseLayer, 0, 'belvedere'));

    this.belvedereFloors = [];
    const floorCount = 14;
    for (let i = 0; i < floorCount; i++) {
      const floorGroup = new THREE.Group();
      const baseY = 1.65 + i * 0.96;
      floorGroup.position.y = baseY;

      const taper = 1 - (i / floorCount) * 0.24;
      const w = 12.8 * taper;
      const d = 8.2 * taper;

      this._addBlock(floorGroup, w, 0.26, d, 0, 0, 0, this.primaryStoneMat);
      this._addBlock(floorGroup, w * 0.84, 0.72, d * 0.84, 0, 0.48, 0, this.glassMat, false, false);
      const px = w * 0.42;
      const pz = d * 0.42;
      this._addBlock(floorGroup, 0.34, 0.76, 0.34, px, 0.48, pz, this.secondaryStoneMat);
      this._addBlock(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, pz, this.secondaryStoneMat);
      this._addBlock(floorGroup, 0.34, 0.76, 0.34, px, 0.48, -pz, this.secondaryStoneMat);
      this._addBlock(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, -pz, this.secondaryStoneMat);

      for (let f = -2; f <= 2; f++) {
        this._addBlock(floorGroup, 0.075, 0.72, 0.34, (f / 2.5) * px, 0.48, pz + 0.1, this.accentMetalMat);
      }
      if (i === 4 || i === 8 || i === 12) {
        this._addBlock(floorGroup, 4.8, 0.24, 3.4, w * 0.5 + 1.6, 0.04, 0, this.secondaryStoneMat);
      }

      floorGroup.userData = { idx: i, baseY };
      g.add(this._registerLayer(floorGroup, 1 + (i / floorCount) * 2.5, 'belvedere'));
      this.belvedereFloors.push(floorGroup);
    }

    return g;
  }

  _createGalleryArtTexture() {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 480;
    const ctx = c.getContext('2d');
    // Warm museum linen ground
    ctx.fillStyle = '#ede7db';
    ctx.fillRect(0, 0, c.width, c.height);
    // Subtle linen weave grain
    ctx.fillStyle = 'rgba(90, 78, 62, 0.035)';
    for (let y = 0; y < c.height; y += 3) ctx.fillRect(0, y, c.width, 1);
    for (let x = 0; x < c.width; x += 4) ctx.fillRect(x, 0, 1, c.height);
    // Minimalist architectural pigment composition (raw umber, bone, warm charcoal)
    ctx.fillStyle = '#d4c9b8';
    ctx.fillRect(48, 44, 672, 392);
    ctx.fillStyle = '#2d2925';
    ctx.beginPath();
    ctx.arc(285, 255, 128, Math.PI, 0, false);
    ctx.lineTo(413, 390);
    ctx.lineTo(157, 390);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b6f56';
    ctx.fillRect(435, 112, 210, 278);
    ctx.fillStyle = '#ede7db';
    ctx.fillRect(475, 152, 130, 198);
    // Fine graphite horizon line
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 390);
    ctx.lineTo(688, 390);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _preloadGLTFModels() {
    // Lightweight sculpted furniture GLTF models (omitting 114k-vert plant scans for smooth 60fps)
    const ids = [
      'Sofa_01',
      'ArmChair_01',
      'coffee_table_round_01',
      'bar_chair_round_01',
      'ceramic_vase_01',
    ];
    for (const id of ids) {
      this.gltfLoader.load(
        `./models/${id}/${id}.gltf`,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          // Normalize bottom to y=0 and center x/z, preserve exact aspect ratio
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const wrapper = new THREE.Group();
          root.position.set(-center.x, -box.min.y, -center.z);
          root.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
              if (o.material) {
                o.material.clippingPlanes = [this.clipPlane];
              }
            }
          });
          wrapper.add(root);
          this.modelTemplates[id] = { scene: wrapper, height: Math.max(0.01, size.y) };
          // Populate any already-mounted slots waiting for this model
          for (const slot of this.modelSlots) {
            if (slot.id === id && !slot.filled && slot.anchor.parent) {
              this._fillModelSlot(slot);
            }
          }
        },
        undefined,
        (err) => console.error('GLTF load error:', id, err)
      );
    }
  }

  _fillModelSlot(slot) {
    const tpl = this.modelTemplates[slot.id];
    if (!tpl) return;
    const clone = tpl.scene.clone(true);
    const scale = slot.targetHeight / tpl.height;
    clone.scale.setScalar(scale);
    slot.anchor.add(clone);
    slot.filled = true;
  }

  _placeModel(parent, id, x, y, z, targetHeight, rotY = 0) {
    const anchor = new THREE.Group();
    anchor.position.set(x, y, z);
    anchor.rotation.y = rotY;
    parent.add(anchor);
    const slot = { id, anchor, targetHeight, filled: false };
    this.modelSlots.push(slot);
    if (this.modelTemplates[id]) {
      this._fillModelSlot(slot);
    }
    return anchor;
  }

  // ==================== WALKABLE FURNISHED INTERIOR BUILDER (DISTINCT PER BUILDING TYPE!) ====================
  _buildFurnishedInterior(parent, w, d, yFloor, zCenter, floorIndex = 0, floorH = 3.5, theme = 'pavilion', study = 'custom') {
    const isLoft = theme === 'apartment';
    const isHouse = theme === 'house';
    const isCastle = theme === 'castle';
    const isSanctuary = theme === 'sanctuary';

    // Distinct interior wall & floor materials per building theme
    const wallMat = isLoft
      ? this.secondaryStoneMat
      : isCastle
      ? this.primaryStoneMat
      : this.plasterMat;
    const floorMat = isCastle || isSanctuary ? this.primaryStoneMat : this.oakFloorMat;
    const backZ = zCenter - d * 0.5 + 0.34;

    // Register solid interior boundary colliders (back, left, right walls) so walk mode obeys physics
    this._addCollider(study, -w * 0.5, w * 0.5, backZ - 0.35, backZ + 0.18, floorIndex);
    this._addCollider(study, -w * 0.5 - 0.25, -(w * 0.5 - 0.42), zCenter - d * 0.5, zCenter + d * 0.5, floorIndex);
    this._addCollider(study, w * 0.5 - 0.42, w * 0.5 + 0.25, zCenter - d * 0.5, zCenter + d * 0.5, floorIndex);

    // Flooring + bright matte-white plaster ceiling cleanly below structural slab
    this._addBlock(parent, w - 0.6, 0.08, d - 0.6, 0, yFloor + 0.04, zCenter, floorMat, false, true);
    this._addBlock(parent, w - 0.72, 0.08, d - 0.72, 0, yFloor + floorH - 0.24, zCenter, this.ceilingPlasterMat, false, true);
    // Crisp interior wall linings + oak baseboard trim
    this._addBlock(parent, w - 0.84, floorH - 0.3, 0.1, 0, yFloor + floorH * 0.5, backZ, wallMat, false, true);
    this._addBlock(parent, 0.1, floorH - 0.3, d - 0.84, -(w * 0.5 - 0.34), yFloor + floorH * 0.5, zCenter, this.plasterMat, false, true);
    this._addBlock(parent, 0.1, floorH - 0.3, d - 0.84, w * 0.5 - 0.34, yFloor + floorH * 0.5, zCenter, this.plasterMat, false, true);
    this._addBlock(parent, w - 0.86, 0.13, 0.14, 0, yFloor + 0.12, backZ + 0.04, this.oakFloorMat, false, true);

    // Exposed architectural ceiling timber beams for Houses & Castles
    if (isHouse || isCastle) {
      const beamCount = Math.max(4, Math.round(w / 2.6));
      for (let b = 0; b < beamCount; b++) {
        const bx = -(w * 0.44) + (b / Math.max(1, beamCount - 1)) * (w * 0.88);
        this._addBlock(parent, 0.18, 0.22, d - 0.9, bx, yFloor + floorH - 0.36, zCenter, this.walnutMat);
      }
    }

    const halfW = (w - 1.6) * 0.5;
    const innerBackZ = zCenter - d * 0.5 + 0.95;

    if (floorIndex === 0) {
      const lx = -Math.min(3.1, halfW * 0.44);
      const lz = zCenter + 0.05;
      const kx = Math.min(3.1, halfW * 0.44);

      if (isSanctuary) {
        // ---------- SANCTUARY / CHAPEL / GALLERY INTERIOR ----------
        // Vertical acoustic walnut slat wall behind central marble pedestal
        const slats = 26;
        for (let i = 0; i < slats; i++) {
          const sx = -(w * 0.36) + (i / (slats - 1)) * (w * 0.72);
          this._addBlock(parent, 0.08, floorH - 0.65, 0.08, sx, yFloor + floorH * 0.48, backZ + 0.09, this.walnutMat);
        }
        // Central travertine altar / gallery plinth + ceramic vessel
        this._addBlock(parent, 1.8, 0.98, 0.85, 0, yFloor + 0.57, innerBackZ + 0.65, this.marbleMat);
        this._placeModel(parent, 'ceramic_vase_01', 0, yFloor + 1.06, innerBackZ + 0.65, 0.48, 0.4);
        this._addCollider(study, -1.0, 1.0, innerBackZ + 0.15, innerBackZ + 1.15, floorIndex);
        // Serene stone gallery benches left & right
        for (const bx of [-3.2, 3.2]) {
          this._addBlock(parent, 2.8, 0.46, 0.68, bx, yFloor + 0.31, lz + 0.5, this.primaryStoneMat);
          this._addCollider(study, bx - 1.45, bx + 1.45, lz + 0.12, lz + 0.88, floorIndex);
        }
      } else if (isCastle) {
        // ---------- GRAND HISTORIC CASTLE HALL ----------
        // Rich woven tapestry on the back stone wall
        this._addBlock(parent, 2.8, 2.2, 0.06, 0, yFloor + 2.35, backZ + 0.1, this.terracottaMat);
        this._addBlock(parent, 3.1, 0.08, 0.08, 0, yFloor + 3.48, backZ + 0.12, this.accentMetalMat);
        // Grand dark-walnut banquet table + brass candlesticks
        this._addBlock(parent, 5.2, 0.12, 1.45, kx * 0.65, yFloor + 0.86, lz + 0.2, this.walnutMat);
        this._addBlock(parent, 0.22, 0.78, 1.1, kx * 0.65 - 2.1, yFloor + 0.44, lz + 0.2, this.walnutMat);
        this._addBlock(parent, 0.22, 0.78, 1.1, kx * 0.65 + 2.1, yFloor + 0.44, lz + 0.2, this.walnutMat);
        this._addCollider(study, kx * 0.65 - 2.65, kx * 0.65 + 2.65, lz - 0.58, lz + 0.98, floorIndex);
        for (let c = -1; c <= 1; c++) {
          this._addBlock(parent, 0.07, 0.36, 0.07, kx * 0.65 + c * 1.4, yFloor + 1.1, lz + 0.2, this.accentMetalMat);
          const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), this.warmInteriorMat);
          flame.position.set(kx * 0.65 + c * 1.4, yFloor + 1.32, lz + 0.2);
          parent.add(flame);
        }
        // Stone hearth & lounge seating on left
        this._addBlock(parent, 2.2, 1.8, 0.78, lx, yFloor + 0.98, innerBackZ - 0.18, this.secondaryStoneMat);
        this._addBlock(parent, 1.2, 0.95, 0.45, lx, yFloor + 0.56, innerBackZ + 0.04, this.ironMat);
        const ember = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.25), this.warmInteriorMat);
        ember.position.set(lx, yFloor + 0.25, innerBackZ + 0.05);
        parent.add(ember);
        this._placeModel(parent, 'Sofa_01', lx, yFloor + 0.11, lz + 0.65, 0.94, Math.PI);
        this._placeModel(parent, 'ArmChair_01', lx - 2.0, yFloor + 0.11, lz + 0.1, 0.88, Math.PI * 0.4);
      } else {
        // ---------- LIVING ROOM (Tailored for Pavilion vs Residential House vs Loft Apartment!) ----------
        this._addBlock(parent, Math.min(4.8, halfW * 0.9), 0.03, Math.min(3.6, d * 0.56), lx, yFloor + 0.095, lz, this.rugMat, false, true);

        this._placeModel(parent, 'Sofa_01', lx, yFloor + 0.11, innerBackZ + 0.55, 0.94, 0);
        this._placeModel(parent, 'ArmChair_01', lx - 1.95, yFloor + 0.11, lz + 0.45, 0.88, Math.PI * 0.35);
        this._placeModel(parent, 'coffee_table_round_01', lx + 0.15, yFloor + 0.11, lz + 0.35, 0.46, 0);
        this._placeModel(parent, 'ceramic_vase_01', lx + 0.16, yFloor + 0.57, lz + 0.35, 0.34, 0);
        this._addCollider(study, lx - 1.35, lx + 1.35, innerBackZ + 0.05, innerBackZ + 1.05, floorIndex);

        if (isHouse) {
          // Residential House: Travertine hearth fireplace + glowing fire + mantle artwork
          this._addBlock(parent, 1.95, floorH - 0.38, 0.58, -0.35, yFloor + (floorH - 0.38) * 0.5 + 0.08, backZ + 0.3, this.primaryStoneMat);
          this._addBlock(parent, 1.15, 0.85, 0.4, -0.35, yFloor + 0.52, backZ + 0.45, this.ironMat);
          const fire = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.22), this.warmInteriorMat);
          fire.position.set(-0.35, yFloor + 0.24, backZ + 0.48);
          parent.add(fire);
          this._addBlock(parent, 2.15, 0.09, 0.68, -0.35, yFloor + 1.42, backZ + 0.34, this.walnutMat);
          this._placeModel(parent, 'ceramic_vase_01', -0.35, yFloor + 1.46, backZ + 0.38, 0.38, 0.6);
          this._addCollider(study, -1.4, 0.7, backZ, backZ + 0.72, floorIndex);
        } else if (isLoft) {
          // Modern Apartment Loft: Floor-to-ceiling black-steel architectural bookcase with colorful books!
          const bx = -0.45;
          this._addBlock(parent, 0.05, 2.6, 0.38, bx - 0.68, yFloor + 1.38, backZ + 0.26, this.ironMat);
          this._addBlock(parent, 0.05, 2.6, 0.38, bx + 0.68, yFloor + 1.38, backZ + 0.26, this.ironMat);
          for (let sh = 0; sh < 5; sh++) {
            const sy = yFloor + 0.48 + sh * 0.52;
            this._addBlock(parent, 1.4, 0.04, 0.38, bx, sy, backZ + 0.26, this.walnutMat);
            // Curated books & sculptural objects on each shelf
            for (let bk = 0; bk < 4; bk++) {
              const mat = this.flowerMats[(sh + bk) % this.flowerMats.length];
              this._addBlock(parent, 0.08, 0.24 + (bk % 2) * 0.06, 0.22, bx - 0.46 + bk * 0.14 + (sh % 2) * 0.3, sy + 0.15, backZ + 0.26, mat, false, false);
            }
          }
          this._addCollider(study, bx - 0.78, bx + 0.78, backZ, backZ + 0.52, floorIndex);
        } else {
          // Pavilion Gallery Lounge: Sculptural marble plinth + ceramic vessel
          this._addBlock(parent, 0.48, 0.92, 0.48, -0.45, yFloor + 0.54, innerBackZ + 0.15, this.marbleMat);
          this._placeModel(parent, 'ceramic_vase_01', -0.45, yFloor + 1.0, innerBackZ + 0.15, 0.42, 0.8);
          this._addCollider(study, -0.78, -0.12, innerBackZ - 0.18, innerBackZ + 0.48, floorIndex);
        }

        // Museum-framed architectural canvas + brushed-brass gallery picture light
        this._addBlock(parent, 2.26, 1.42, 0.06, lx, yFloor + 2.08, backZ + 0.09, this.walnutMat);
        this._addBlock(parent, 2.1, 1.26, 0.07, lx, yFloor + 2.08, backZ + 0.11, this.artMat, false, false);
        this._addBlock(parent, 0.95, 0.035, 0.04, lx, yFloor + 2.92, backZ + 0.24, this.accentMetalMat, false, false);
        this._addBlock(parent, 0.03, 0.03, 0.18, lx - 0.32, yFloor + 2.92, backZ + 0.16, this.accentMetalMat, false, false);
        this._addBlock(parent, 0.03, 0.03, 0.18, lx + 0.32, yFloor + 2.92, backZ + 0.16, this.accentMetalMat, false, false);

        // ---------- KITCHEN & DINING (Right Zone — Casts Real Shadows + Solid Colliders!) ----------
        const backCabW = Math.min(4.6, halfW * 0.9);
        const cabMat = isHouse ? this.oakFloorMat : this.walnutMat;
        this._addBlock(parent, backCabW + 0.06, 1.35, 0.05, kx, yFloor + 1.7, backZ + 0.08, this.marbleMat, false, true);
        this._addBlock(parent, backCabW, 0.1, 0.65, kx, yFloor + 0.13, innerBackZ - 0.05, this.darkFrameMat, false, true);
        this._addBlock(parent, backCabW, 0.82, 0.75, kx, yFloor + 0.59, innerBackZ, cabMat);
        this._addBlock(parent, backCabW + 0.1, 0.06, 0.82, kx, yFloor + 1.03, innerBackZ, this.marbleMat);
        this._addCollider(study, kx - backCabW * 0.5 - 0.08, kx + backCabW * 0.5 + 0.08, innerBackZ - 0.48, innerBackZ + 0.48, floorIndex);

        // Matte-black undermount sink + gooseneck faucet
        this._addBlock(parent, 0.78, 0.03, 0.48, kx, yFloor + 1.06, innerBackZ, this.ironMat);
        this._addBlock(parent, 0.035, 0.36, 0.035, kx, yFloor + 1.24, innerBackZ - 0.24, this.ironMat);
        this._addBlock(parent, 0.035, 0.035, 0.22, kx, yFloor + 1.4, innerBackZ - 0.14, this.ironMat);
        this._addBlock(parent, Math.min(3.8, halfW * 0.76), 0.05, 0.32, kx, yFloor + 1.92, backZ + 0.24, cabMat);
        this._addBlock(parent, Math.min(3.8, halfW * 0.76), 0.05, 0.32, kx, yFloor + 2.42, backZ + 0.24, cabMat);

        // Carrara marble waterfall kitchen island + fluted ribs + 3 GLTF barstools
        const iz = innerBackZ + 1.95;
        const islW = Math.min(3.6, halfW * 0.72);
        this._addBlock(parent, islW - 0.16, 0.1, 0.96, kx, yFloor + 0.13, iz, this.darkFrameMat, false, true);
        this._addBlock(parent, islW - 0.12, 0.82, 1.04, kx, yFloor + 0.59, iz, cabMat);
        this._addBlock(parent, islW + 0.04, 0.06, 1.22, kx, yFloor + 1.03, iz, this.marbleMat);
        this._addBlock(parent, 0.06, 0.96, 1.22, kx - islW * 0.5 - 0.01, yFloor + 0.56, iz, this.marbleMat);
        this._addBlock(parent, 0.06, 0.96, 1.22, kx + islW * 0.5 + 0.01, yFloor + 0.56, iz, this.marbleMat);
        this._addCollider(study, kx - islW * 0.5 - 0.1, kx + islW * 0.5 + 0.1, iz - 0.66, iz + 0.66, floorIndex);

        const fluteCount = 14;
        for (let f = 0; f < fluteCount; f++) {
          const fx = kx - (islW - 0.3) * 0.5 + (f / (fluteCount - 1)) * (islW - 0.3);
          this._addBlock(parent, 0.035, 0.8, 0.03, fx, yFloor + 0.59, iz + 0.53, cabMat, false, true);
        }
        for (let s = -1; s <= 1; s++) {
          const sx = kx + s * 1.05;
          this._placeModel(parent, 'bar_chair_round_01', sx, yFloor + 0.08, iz + 0.92, 0.76, 0);
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.08, 6), this.ironMat);
          cord.position.set(sx, yFloor + 2.86, iz);
          parent.add(cord);
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 14, 14),
            isLoft ? this.accentMetalMat : this.warmInteriorMat
          );
          bulb.position.set(sx, yFloor + 2.34, iz);
          parent.add(bulb);
        }
      }

      // Bright, daylight-balanced interior light
      const roomLight = new THREE.PointLight(isCastle ? 0xffdfb0 : 0xfff7eb, 26, 24, 1.3);
      roomLight.position.set(0, yFloor + 2.75, zCenter + 0.6);
      parent.add(roomLight);
      const artWash = new THREE.PointLight(0xfff2dc, 8, 8, 1.6);
      artWash.position.set(lx, yFloor + 2.65, backZ + 0.7);
      parent.add(artWash);
    } else {
      // ---------- UPPER FLOOR: BEDROOM & STUDIO ----------
      const bx = -halfW * 0.42;
      this._addBlock(parent, 2.35, 0.34, 2.5, bx, yFloor + 0.24, innerBackZ + 1.05, this.walnutMat);
      this._addBlock(parent, 2.15, 0.28, 2.3, bx, yFloor + 0.54, innerBackZ + 1.05, this.linenMat);
      this._addCollider(study, bx - 1.25, bx + 1.25, innerBackZ - 0.25, innerBackZ + 2.35, floorIndex);
      this._addBlock(parent, 2.5, 1.15, 0.16, bx, yFloor + 0.85, innerBackZ - 0.15, this.walnutMat);
      this._addBlock(parent, 0.72, 0.2, 0.42, bx - 0.52, yFloor + 0.78, innerBackZ + 0.25, this.terracottaMat);
      this._addBlock(parent, 0.72, 0.2, 0.42, bx + 0.52, yFloor + 0.78, innerBackZ + 0.25, this.terracottaMat);
      this._placeModel(parent, 'ArmChair_01', halfW * 0.42, yFloor + 0.08, innerBackZ + 1.1, 0.86, -0.5);
      this._placeModel(parent, 'potted_plant_01', halfW * 0.78, yFloor + 0.08, innerBackZ + 0.4, 1.4, 0.3);
      const upLight = new THREE.PointLight(0xfff1dc, 15, 20, 1.4);
      upLight.position.set(0, yFloor + 2.65, zCenter);
      parent.add(upLight);
    }
  }

  // ==================== GENERATIVE CUSTOM BLUEPRINT BUILDER ====================
  buildCustomStructure(bp) {
    // Clear previous custom structure & water meshes
    while (this.customGroup.children.length > 0) {
      const child = this.customGroup.children[0];
      this.customGroup.remove(child);
      child.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    this.waterMeshes = this.waterMeshes.filter((w) => !this.customWaterMeshes.includes(w));
    this.customWaterMeshes = [];
    this.layeredParts = this.layeredParts.filter((p) => p.study !== 'custom');
    this.interactiveOpenables = this.interactiveOpenables.filter((o) => o.study !== 'custom');
    this.walkColliders = this.walkColliders.filter((c) => c.study !== 'custom');
    this.customLouvers = [];
    this.customFloors = [];

    if (['bunker', 'radar', 'hangar', 'casemate'].includes(bp.form)) {
      buildCustomMilitaryStructure(this, bp);
      return;
    }

    const g = this.customGroup;
    const W = Math.max(10, Math.min(26, bp.width || 18));
    const D = Math.max(8, Math.min(22, bp.depth || 14));
    const stories = Math.max(1, Math.min(14, Math.round(bp.stories || 1)));
    const colCount = Math.max(2, Math.min(14, Math.round(bp.columnCount || 6)));

    // Layer 0: Base plinth + water style
    const base = new THREE.Group();
    this._addBlock(base, W + 10, 0.44, D + 10, 0, 0.42, 0, this.secondaryStoneMat);
    this._addBlock(base, W + 6, 0.46, D + 6, 0, 0.84, 0, this.primaryStoneMat);

    if (bp.waterStyle === 'circular') {
      const r = Math.max(W, D) * 0.56;
      const basin = new THREE.Mesh(new THREE.CircleGeometry(r, 64), this.darkFrameMat);
      basin.rotation.x = -Math.PI / 2;
      basin.position.y = 1.04;
      base.add(basin);
      const wMesh = this._createMirrorWater(new THREE.CircleGeometry(r, 64), 1.12);
      base.add(wMesh);
      this.customWaterMeshes.push(wMesh);
      const curb = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r + 0.55, 64), this.primaryStoneMat);
      curb.rotation.x = -Math.PI / 2;
      curb.position.y = 1.15;
      base.add(curb);
    } else if (bp.waterStyle === 'moat') {
      this._addBlock(base, W + 5.6, 0.12, D + 5.6, 0, 1.02, 0, this.darkFrameMat, false, true);
      const wMesh = this._createMirrorWater(new THREE.PlaneGeometry(W + 5.2, D + 5.2), 1.11);
      base.add(wMesh);
      this.customWaterMeshes.push(wMesh);
      this._addBlock(base, W * 0.86, 0.42, D * 0.86, 0, 1.14, 0, this.primaryStoneMat);
    } else if (bp.waterStyle !== 'none') {
      const pw = W + 2.4;
      const pd = D * 0.58;
      const pz = D * 0.36;
      // Recessed dark-stone pool basin + travertine coping rim for realistic water depth
      this._addBlock(base, pw + 0.5, 0.14, pd + 0.5, 0, 1.02, pz, this.darkFrameMat, false, true);
      const wMesh = this._createMirrorWater(new THREE.PlaneGeometry(pw, pd), 1.11);
      wMesh.position.set(0, 1.11, pz);
      base.add(wMesh);
      this.customWaterMeshes.push(wMesh);
      this._addBlock(base, pw + 0.7, 0.08, 0.32, 0, 1.13, pz + pd * 0.5 + 0.14, this.primaryStoneMat);
      this._addBlock(base, pw + 0.7, 0.08, 0.32, 0, 1.13, pz - pd * 0.5 - 0.14, this.primaryStoneMat);
      this._addBlock(base, 0.32, 0.08, pd + 0.4, -pw * 0.5 - 0.14, 1.13, pz, this.primaryStoneMat);
      this._addBlock(base, 0.32, 0.08, pd + 0.4, pw * 0.5 + 0.14, 1.13, pz, this.primaryStoneMat);
    }

    if (bp.hasBridge || bp.form === 'bridge') {
      // Sculptural stone/timber crossing bridge
      this._addBlock(base, 3.0, 0.24, D * 0.85, 0, 1.24, D * 0.45, this.woodMat);
      this._addBlock(base, 0.1, 0.9, D * 0.82, -1.42, 1.72, D * 0.45, this.accentMetalMat);
      this._addBlock(base, 0.1, 0.9, D * 0.82, 1.42, 1.72, D * 0.45, this.accentMetalMat);
    }
    if (bp.hasStairs) {
      for (let s = 0; s < 6; s++) {
        this._addBlock(base, W * 0.38, 0.2, 0.62, 0, 0.26 + s * 0.18, D * 0.5 + 3.2 - s * 0.52, this.primaryStoneMat);
      }
    }
    g.add(this._registerLayer(base, 0, 'custom'));

    // Helper to build a terracotta planter box overflowing with foliage + colorful flowers
    const addFlowerBox = (parent, width, x, y, z) => {
      this._addBlock(parent, width, 0.34, 0.38, x, y + 0.17, z, this.terracottaMat);
      const count = Math.max(4, Math.round(width * 3.2));
      for (let i = 0; i < count; i++) {
        const fx = x - width * 0.44 + (i / Math.max(1, count - 1)) * (width * 0.88);
        const fz = z + ((i % 2) * 0.1 - 0.05);
        // Lush green foliage tuft
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.03, 0), this.foliageMat);
        leaf.position.set(fx, y + 0.42, fz);
        leaf.castShadow = true;
        parent.add(leaf);
        // Colorful flower clusters bursting above the foliage
        const bloom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.14, 0),
          this.flowerMats[i % this.flowerMats.length]
        );
        bloom.position.set(fx + ((i % 3) - 1) * 0.05, y + 0.58 + (i % 2) * 0.08, fz + 0.06);
        parent.add(bloom);
      }
    };

    // Primary Architectural Massing by Form
    let topY = 5.6;

    if (bp.form === 'house' || bp.form === 'castle' || bp.form === 'apartment') {
      const floorH = bp.form === 'castle' ? 5.2 : bp.form === 'apartment' ? 3.5 : 3.8;
      const numFloors = bp.form === 'apartment' ? Math.min(5, Math.max(2, stories)) : Math.min(3, Math.max(1, stories));
      const hw = bp.form === 'apartment' ? Math.min(16, W * 0.78) : W * 0.78;
      const hd = D * 0.64;
      const houseZ = -1.6;

      for (let s = 0; s < numFloors; s++) {
        const fl = new THREE.Group();
        const y0 = 1.1 + s * floorH;
        const w = hw * (bp.form === 'apartment' ? 1 : s === 0 ? 1 : 0.94);
        const d = hd * (bp.form === 'apartment' ? 1 : s === 0 ? 1 : 0.92);

        // Solid architectural walls (back, left, right, front spandrel/lintels)
        this._addBlock(fl, w, floorH, 0.48, 0, y0 + floorH * 0.5, houseZ - d * 0.5, this.primaryStoneMat);
        this._addBlock(fl, 0.48, floorH, d, -w * 0.5, y0 + floorH * 0.5, houseZ, this.primaryStoneMat);
        this._addBlock(fl, 0.48, floorH, d, w * 0.5, y0 + floorH * 0.5, houseZ, this.primaryStoneMat);
        // Front wall with framed windows & open central doorway so you can walk inside!
        this._addBlock(fl, w, 0.72, 0.48, 0, y0 + floorH - 0.36, houseZ + d * 0.5, this.primaryStoneMat);
        // Left & right lower sill walls leaving the center doorway open to walk through
        const wingW = Math.max(1.5, (w - 3.0) * 0.5);
        this._addBlock(fl, wingW, 0.68, 0.48, -(1.5 + wingW * 0.5), y0 + 0.34, houseZ + d * 0.5, this.primaryStoneMat);
        this._addBlock(fl, wingW, 0.68, 0.48, 1.5 + wingW * 0.5, y0 + 0.34, houseZ + d * 0.5, this.primaryStoneMat);
        // Solid front wing wall colliders (center doorway handled by interactive door collider below!)
        this._addCollider('custom', -w * 0.5, -1.35, houseZ + d * 0.5 - 0.32, houseZ + d * 0.5 + 0.32, s);
        this._addCollider('custom', 1.35, w * 0.5, houseZ + d * 0.5 - 0.32, houseZ + d * 0.5 + 0.32, s);

        // Furnish the real hollow interior on EVERY floor with a distinct theme per building type!
        const theme = bp.interiorTheme || (bp.form === 'castle' ? 'castle' : bp.form === 'apartment' ? 'apartment' : 'house');
        this._buildFurnishedInterior(fl, w, d, y0, houseZ, s, floorH, theme, 'custom');

        // Architectural piers + clickable hinged casement windows across front facade!
        const bays = Math.max(3, Math.round(w / 3.2));
        for (let b = 0; b <= bays; b++) {
          const bx = -w * 0.5 + (b / bays) * w;
          if (Math.abs(bx) > 1.1) {
            this._addBlock(fl, 0.56, floorH, 0.52, bx, y0 + floorH * 0.5, houseZ + d * 0.5, this.primaryStoneMat);
          }
          if (b < bays) {
            const bayW = w / bays;
            const cx = bx + bayW * 0.5;
            if (Math.abs(cx) > 1.3) {
              const winW = Math.max(1.1, bayW - 0.62);
              const winH = floorH - 1.44;
              const hingeLeft = cx < 0;
              this._addOpenable(fl, {
                study: 'custom',
                kind: 'window',
                label: 'casement window',
                hingeX: hingeLeft ? cx - winW * 0.5 : cx + winW * 0.5,
                hingeY: y0 + 0.7,
                hingeZ: houseZ + d * 0.5 - 0.04,
                w: winW,
                h: winH,
                d: 0.09,
                leafOffsetX: hingeLeft ? winW * 0.5 : -winW * 0.5,
                openAngle: hingeLeft ? -1.25 : 1.25,
                isOpen: false,
                isGlass: true,
                frameMat: this.ironMat,
                leafMat: this.glassMat,
              });
            }
          }
        }

        // Ground-floor clickable hinged timber front door (starts open so you can walk inside, click to close/open!)
        if (s === 0) {
          const frontDoor = this._addOpenable(fl, {
            study: 'custom',
            kind: 'door',
            label: 'front door',
            hingeX: -1.05,
            hingeY: y0 + 0.02,
            hingeZ: houseZ + d * 0.5 + 0.06,
            w: 2.1,
            h: 2.82,
            d: 0.14,
            leafOffsetX: 1.05,
            openAngle: -1.32,
            isOpen: true,
            isGlass: false,
            frameMat: this.ironMat,
            leafMat: this.woodMat,
          });
          this._addCollider('custom', -1.35, 1.35, houseZ + d * 0.5 - 0.3, houseZ + d * 0.5 + 0.3, 0, frontDoor);
          this._addBlock(fl, 2.8, 0.16, 0.42, 0, y0 + 2.9, houseZ + d * 0.5 + 0.12, this.ironMat);
          // Portico canopy / storefront awning over front door
          const canopyW = bp.hasAwning ? w * 0.85 : 4.2;
          this._addBlock(fl, canopyW, 0.26, 2.3, 0, y0 + 3.22, houseZ + d * 0.5 + 1.15, bp.hasAwning ? this.terracottaMat : this.primaryStoneMat);
          this._addBlock(fl, 0.22, 3.2, 0.22, -1.75, y0 + 1.6, houseZ + d * 0.5 + 1.9, this.primaryStoneMat);
          this._addBlock(fl, 0.22, 3.2, 0.22, 1.75, y0 + 1.6, houseZ + d * 0.5 + 1.9, this.primaryStoneMat);
          // Stone entry walkway
          this._addBlock(fl, 3.4, 0.14, D * 0.65, 0, 1.12, houseZ + d * 0.5 + D * 0.32, this.secondaryStoneMat);
          // Flanking flower planters beside the front entrance when flowers requested
          if (bp.hasFlowers) {
            addFlowerBox(fl, 2.8, -3.6, y0 + 0.02, houseZ + d * 0.5 + 0.85);
            addFlowerBox(fl, 2.8, 3.6, y0 + 0.02, houseZ + d * 0.5 + 0.85);
          }
        }

        // Upper-floor cantilevered balconies with wrought-iron railings + flower boxes!
        if (bp.hasBalcony && s > 0) {
          const balcW = w * 0.78;
          const balcZ = houseZ + d * 0.5 + 1.15;
          this._addBlock(fl, balcW, 0.26, 2.3, 0, y0 + 0.13, balcZ, this.primaryStoneMat);
          // Front & side wrought-iron railing top bar
          this._addBlock(fl, balcW, 0.08, 0.08, 0, y0 + 1.16, balcZ + 1.08, this.ironMat);
          this._addBlock(fl, 0.08, 0.08, 2.2, -balcW * 0.5, y0 + 1.16, balcZ, this.ironMat);
          this._addBlock(fl, 0.08, 0.08, 2.2, balcW * 0.5, y0 + 1.16, balcZ, this.ironMat);
          const railPosts = 14;
          for (let r = 0; r <= railPosts; r++) {
            const rx = -balcW * 0.5 + (r / railPosts) * balcW;
            this._addBlock(fl, 0.05, 0.98, 0.05, rx, y0 + 0.66, balcZ + 1.08, this.ironMat);
          }
          // Terracotta flower boxes brimming with colorful blooms right along the balcony railing!
          if (bp.hasFlowers) {
            addFlowerBox(fl, balcW * 0.28, -balcW * 0.31, y0 + 0.26, balcZ + 0.84);
            addFlowerBox(fl, balcW * 0.28, 0, y0 + 0.26, balcZ + 0.84);
            addFlowerBox(fl, balcW * 0.28, balcW * 0.31, y0 + 0.26, balcZ + 0.84);
          }
        }

        // Floor slab
        if (s > 0) {
          this._addBlock(fl, w + 0.8, 0.36, d + 0.8, 0, y0, houseZ, this.primaryStoneMat);
        }
        g.add(this._registerLayer(fl, 1.0 + s * 0.7, 'custom'));
      }

      // Rooftop parapet wall + rooftop flower garden on apartment buildings
      if (bp.form === 'apartment') {
        const paraG = new THREE.Group();
        const py = 1.1 + numFloors * floorH;
        this._addBlock(paraG, hw + 0.8, 0.9, 0.35, 0, py + 0.45, houseZ + hd * 0.5 + 0.2, this.primaryStoneMat);
        this._addBlock(paraG, hw + 0.8, 0.9, 0.35, 0, py + 0.45, houseZ - hd * 0.5 - 0.2, this.primaryStoneMat);
        if (bp.hasFlowers) {
          addFlowerBox(paraG, hw * 0.42, -hw * 0.24, py + 0.9, houseZ + hd * 0.5 + 0.2);
          addFlowerBox(paraG, hw * 0.42, hw * 0.24, py + 0.9, houseZ + hd * 0.5 + 0.2);
        }
        g.add(this._registerLayer(paraG, 2.8, 'custom'));
      }

      // Corner castle turrets & battlements
      if (bp.hasTurrets) {
        const turretG = new THREE.Group();
        const th = numFloors * floorH + 3.2;
        const corners = [
          [-hw * 0.54, houseZ + hd * 0.52],
          [hw * 0.54, houseZ + hd * 0.52],
          [-hw * 0.54, houseZ - hd * 0.52],
          [hw * 0.54, houseZ - hd * 0.52],
        ];
        for (const [tx, tz] of corners) {
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, th, 20), this.secondaryStoneMat);
          cyl.position.set(tx, 1.1 + th * 0.5, tz);
          cyl.castShadow = true;
          turretG.add(cyl);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.8, 20), this.ironMat);
          cap.position.set(tx, 1.1 + th + 1.4, tz);
          cap.castShadow = true;
          turretG.add(cap);
        }
        g.add(this._registerLayer(turretG, 1.8, 'custom'));
      }

      // Chimney
      if (bp.hasChimney) {
        const ch = new THREE.Group();
        const chH = numFloors * floorH + 4.4;
        this._addBlock(ch, 1.25, chH, 1.25, hw * 0.34, 1.1 + chH * 0.5, houseZ - hd * 0.22, this.secondaryStoneMat);
        this._addBlock(ch, 1.5, 0.24, 1.5, hw * 0.34, 1.1 + chH + 0.12, houseZ - hd * 0.22, this.primaryStoneMat);
        g.add(this._registerLayer(ch, 2.1, 'custom'));
      }

      topY = 1.1 + numFloors * floorH;
    } else if (bp.form === 'amphitheater') {
      const tiers = Math.max(4, Math.min(8, stories + 3));
      for (let t = 0; t < tiers; t++) {
        const ringGroup = new THREE.Group();
        const rInner = 4.2 + t * 1.45;
        const rOuter = rInner + 1.35;
        const y = 1.2 + t * 0.68;
        const arc = new THREE.Mesh(
          new THREE.CylinderGeometry(rOuter, rOuter, 0.65, 48, 1, false, Math.PI * 0.15, Math.PI * 1.7),
          t % 2 === 0 ? this.primaryStoneMat : this.secondaryStoneMat
        );
        arc.position.y = y;
        arc.castShadow = true;
        arc.receiveShadow = true;
        ringGroup.add(arc);
        // Cut inner hollow feel via raised central sanctuary stage
        g.add(this._registerLayer(ringGroup, 0.6 + t * 0.28, 'custom'));
      }
      // Central warm stage plinth
      const stage = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.45, 40), this.primaryStoneMat);
      disc.position.y = 1.35;
      disc.receiveShadow = true;
      stage.add(disc);
      this._addBlock(stage, 1.1, 2.2, 1.1, 0, 2.65, -1.2, this.accentMetalMat);
      g.add(this._registerLayer(stage, 1.0, 'custom'));
      topY = 1.4 + tiers * 0.72;
    } else if (bp.form === 'ziggurat') {
      const tiers = Math.max(4, Math.min(9, stories));
      for (let t = 0; t < tiers; t++) {
        const tierG = new THREE.Group();
        const scale = 1 - (t / tiers) * 0.68;
        const y = 1.55 + t * 1.35;
        this._addBlock(tierG, W * scale, 1.26, D * scale, 0, y, 0, t % 2 === 0 ? this.primaryStoneMat : this.secondaryStoneMat);
        // Recessed warm light reveal per tier
        this._addBlock(tierG, W * scale * 0.86, 0.22, D * scale * 0.86, 0, y + 0.66, 0, this.warmInteriorMat, false, false);
        g.add(this._registerLayer(tierG, 0.8 + t * 0.35, 'custom'));
      }
      topY = 1.6 + tiers * 1.35;
    } else if (bp.form === 'tower') {
      const coreH = stories * 1.15 + 1.8;
      const coreG = new THREE.Group();
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, coreH, 28), this.warmInteriorMat);
      core.position.y = coreH * 0.5 + 1.0;
      core.castShadow = true;
      coreG.add(core);
      g.add(this._registerLayer(coreG, 0.6, 'custom'));

      const twistRad = THREE.MathUtils.degToRad(bp.twistDeg || 6);
      for (let i = 0; i < stories; i++) {
        const fl = new THREE.Group();
        const y = 1.7 + i * 1.12;
        fl.position.y = y;
        const taper = 1 - (i / Math.max(stories, 1)) * 0.28;
        const fw = Math.min(13, W * 0.68) * taper;
        const fd = Math.min(9.5, D * 0.68) * taper;
        this._addBlock(fl, fw, 0.26, fd, 0, 0, 0, this.primaryStoneMat);
        this._addBlock(fl, fw * 0.84, 0.82, fd * 0.84, 0, 0.54, 0, this.glassMat, false, false);
        const px = fw * 0.42;
        const pz = fd * 0.42;
        this._addBlock(fl, 0.3, 0.86, 0.3, px, 0.54, pz, this.secondaryStoneMat);
        this._addBlock(fl, 0.3, 0.86, 0.3, -px, 0.54, pz, this.secondaryStoneMat);
        this._addBlock(fl, 0.3, 0.86, 0.3, px, 0.54, -pz, this.secondaryStoneMat);
        this._addBlock(fl, 0.3, 0.86, 0.3, -px, 0.54, -pz, this.secondaryStoneMat);
        fl.rotation.y = i * twistRad;
        fl.userData = { idx: i, twistRad };
        g.add(this._registerLayer(fl, 1.0 + (i / stories) * 2.4, 'custom'));
        this.customFloors.push(fl);
      }
      topY = 1.9 + stories * 1.12;
    } else if (bp.form === 'rotunda') {
      const radius = Math.min(W, D) * 0.44;
      const body = new THREE.Group();
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 4.6, 40),
        bp.hasGlassAtrium ? this.glassMat : this.primaryStoneMat
      );
      drum.position.y = 3.5;
      drum.castShadow = !bp.hasGlassAtrium;
      body.add(drum);
      const glowCore = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 3.8, 32),
        this.warmInteriorMat
      );
      glowCore.position.y = 3.2;
      body.add(glowCore);
      // Perimeter colonnade ring
      for (let i = 0; i < Math.max(8, colCount); i++) {
        const ang = (i / Math.max(8, colCount)) * Math.PI * 2;
        this._addBlock(body, 0.42, 5.0, 0.42, Math.cos(ang) * radius, 3.6, Math.sin(ang) * radius, this.primaryStoneMat);
      }
      g.add(this._registerLayer(body, 1.5, 'custom'));
      topY = 6.2;
    } else {
      // Pavilion / Chapel / Courtyard / Bridge / Multi-story Gallery
      const floorH = bp.form === 'chapel' ? 6.2 : 4.2;
      for (let s = 0; s < Math.min(stories, 4); s++) {
        const fl = new THREE.Group();
        const yBase = 1.2 + s * floorH;
        const offsetX = s % 2 === 1 ? 1.8 : 0;
        const fw = W * (1 - s * 0.08);
        const fd = D * 0.62;
        // Back wall + warm interior wash
        this._addBlock(fl, fw, floorH, 0.52, offsetX, yBase + floorH * 0.5, -fd * 0.5, this.primaryStoneMat);
        this._addBlock(fl, fw * 0.84, floorH * 0.8, 0.16, offsetX, yBase + floorH * 0.48, -fd * 0.5 + 0.36, this.warmInteriorMat, false, false);
        // Side wall or curved wall
        if (bp.hasCurveWall && s === 0) {
          const cw = new THREE.Mesh(
            new THREE.CylinderGeometry(fd * 0.62, fd * 0.62, floorH, 32, 1, true, Math.PI * 0.1, Math.PI * 0.45),
            this.primaryStoneMat
          );
          cw.position.set(fw * 0.36, yBase + floorH * 0.5, 0);
          cw.castShadow = true;
          fl.add(cw);
        } else {
          this._addBlock(fl, 0.52, floorH, fd, offsetX - fw * 0.5, yBase + floorH * 0.5, 0, this.primaryStoneMat);
        }
        // Glass facade
        if (bp.hasGlassAtrium || bp.form !== 'chapel') {
          this._addBlock(fl, fw * 0.9, floorH * 0.92, 0.08, offsetX, yBase + floorH * 0.48, fd * 0.44, this.glassMat, false, false);
        }
        // Columns / Arches along front facade
        for (let c = 0; c < colCount; c++) {
          const x = offsetX - fw * 0.46 + (c / Math.max(1, colCount - 1)) * (fw * 0.92);
          this._addBlock(fl, 0.42, floorH, 0.42, x, yBase + floorH * 0.5, fd * 0.48, this.primaryStoneMat);
          if (bp.hasArches && c < colCount - 1) {
            const span = (fw * 0.92) / Math.max(1, colCount - 1);
            const arch = new THREE.Mesh(
              new THREE.TorusGeometry(span * 0.5, 0.22, 12, 24, Math.PI),
              this.primaryStoneMat
            );
            arch.position.set(x + span * 0.5, yBase + floorH - span * 0.45, fd * 0.48);
            arch.castShadow = true;
            fl.add(arch);
          }
        }
        // Kinetic bronze louvers
        if (bp.hasLouvers && s === 0) {
          const lCount = Math.min(26, Math.round(fw * 1.2));
          for (let i = 0; i < lCount; i++) {
            const lx = offsetX - fw * 0.44 + (i / Math.max(1, lCount - 1)) * (fw * 0.88);
            const fin = this._addBlock(fl, 0.07, floorH * 0.92, 0.44, lx, yBase + floorH * 0.48, fd * 0.42, this.accentMetalMat);
            fin.userData.index = i;
            this.customLouvers.push(fin);
          }
        }
        if (s > 0) {
          this._addBlock(fl, fw + 1.2, 0.42, fd + 1.2, offsetX, yBase, 0, this.primaryStoneMat);
        }
        g.add(this._registerLayer(fl, 1.2 + s * 1.0, 'custom'));
      }
      topY = 1.2 + Math.min(stories, 4) * floorH;
    }

    // Roof Layer
    const roof = new THREE.Group();
    roof.position.y = topY;
    if (bp.roofStyle === 'dome') {
      const r = Math.min(W, D) * 0.46;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
        bp.hasGlassAtrium ? this.glassMat : this.primaryStoneMat
      );
      dome.castShadow = !bp.hasGlassAtrium;
      roof.add(dome);
      // Bronze meridian ribs on the dome
      for (let i = 0; i < 8; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.08, 8, 32, Math.PI), this.accentMetalMat);
        rib.rotation.y = (i / 8) * Math.PI;
        roof.add(rib);
      }
    } else if (bp.roofStyle === 'vault') {
      const r = D * 0.36;
      const vault = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, W + 2.4, 36, 1, false, 0, Math.PI),
        this.primaryStoneMat
      );
      vault.rotation.z = Math.PI / 2;
      vault.castShadow = true;
      vault.receiveShadow = true;
      roof.add(vault);
    } else if (bp.roofStyle === 'gable') {
      const rW = bp.form === 'house' ? W * 0.78 + 2.2 : W + 2.2;
      const rD = bp.form === 'house' ? D * 0.64 + 2.0 : D * 0.9;
      const rZ = bp.form === 'house' ? -2.2 : 0;
      const shape = new THREE.Shape();
      shape.moveTo(-rD * 0.5, 0);
      shape.lineTo(0, 3.6);
      shape.lineTo(rD * 0.5, 0);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: rW, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06 });
      geo.center();
      const gable = new THREE.Mesh(geo, this.secondaryStoneMat);
      gable.rotation.y = Math.PI / 2;
      gable.position.set(0, 1.8, rZ);
      gable.castShadow = true;
      gable.receiveShadow = true;
      roof.add(gable);
    } else if (bp.roofStyle === 'ring') {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(Math.min(W, D) * 0.42, 0.85, 16, 48), this.primaryStoneMat);
      torus.rotation.x = Math.PI / 2;
      torus.castShadow = true;
      roof.add(torus);
    } else if (bp.roofStyle !== 'stepped') {
      if (bp.form === 'apartment') {
        const hw = Math.min(16, W * 0.78);
        this._addBlock(roof, hw + 1.2, 0.44, D * 0.64 + 1.2, 0, 0.22, -1.6, this.primaryStoneMat);
      } else {
        // Sculptural cantilevered flat slab with coffered ribs
        this._addBlock(roof, W + 4.4, 0.54, D * 0.88 + 3.2, 0, 0.25, 0, this.primaryStoneMat);
        for (let r = -4; r <= 4; r++) {
          this._addBlock(roof, 0.16, 0.22, D * 0.78, r * (W * 0.11), -0.1, 0, this.secondaryStoneMat);
        }
      }
    }

    if (bp.hasSpire) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.95, 9.5, 6), this.accentMetalMat);
      spire.position.set(W * 0.28, 4.8, -D * 0.18);
      spire.castShadow = true;
      roof.add(spire);
    }

    g.add(this._registerLayer(roof, 3.2, 'custom'));

    // ==================== LITERAL SITE FEATURES: GATES, WALLS, FOUNTAIN, TREES ====================
    if (bp.hasGates) {
      const gateG = new THREE.Group();
      const gateZ = D * 0.5 + 2.4;
      const halfSpan = W * 0.5 + 2.6;
      const openingHalf = 2.5; // 5m wide double-gate driveway opening

      // Left & right stone perimeter boundary walls with capstones
      const segW = Math.max(2.5, halfSpan - openingHalf - 0.9);
      for (const side of [-1, 1]) {
        const cx = side * (openingHalf + 0.9 + segW * 0.5);
        this._addBlock(gateG, segW, 2.3, 0.55, cx, 2.2, gateZ, this.primaryStoneMat);
        this._addBlock(gateG, segW + 0.16, 0.18, 0.72, cx, 3.42, gateZ, this.secondaryStoneMat);
        // Side return walls wrapping back around the property
        this._addBlock(gateG, 0.55, 2.3, D * 0.95, side * halfSpan, 2.2, gateZ - D * 0.475, this.primaryStoneMat);

        // Twin monolithic stone gate piers flanking the entrance
        const px = side * (openingHalf + 0.45);
        this._addBlock(gateG, 1.05, 3.4, 1.05, px, 2.75, gateZ, this.primaryStoneMat);
        this._addBlock(gateG, 1.25, 0.24, 1.25, px, 4.55, gateZ, this.secondaryStoneMat);
        // Warm glowing lantern atop each gate pier
        this._addBlock(gateG, 0.38, 0.48, 0.38, px, 4.9, gateZ, this.warmInteriorMat, false, false);
        this._addBlock(gateG, 0.48, 0.08, 0.48, px, 5.18, gateZ, this.ironMat);

        // Wrought-iron / dark bronze hinged gate leaf (slightly swung inward 22° welcoming entry)
        const leaf = new THREE.Group();
        leaf.position.set(side * openingHalf, 1.15, gateZ);
        leaf.rotation.y = side * 0.38;
        const leafW = openingHalf - 0.12;
        const dir = -side;
        // Top, middle, bottom horizontal rails
        this._addBlock(leaf, leafW, 0.1, 0.1, dir * leafW * 0.5, 2.85, 0, this.ironMat);
        this._addBlock(leaf, leafW, 0.1, 0.1, dir * leafW * 0.5, 1.45, 0, this.ironMat);
        this._addBlock(leaf, leafW, 0.14, 0.12, dir * leafW * 0.5, 0.25, 0, this.ironMat);
        // Solid lower kick panel
        this._addBlock(leaf, leafW - 0.08, 0.72, 0.05, dir * leafW * 0.5, 0.65, 0, this.ironMat);
        // Vertical wrought-iron picket bars with spear finials
        const pickets = 9;
        for (let p = 0; p <= pickets; p++) {
          const rx = dir * (0.1 + (p / pickets) * (leafW - 0.2));
          const h = 2.95 + Math.sin((p / pickets) * Math.PI) * 0.45;
          this._addBlock(leaf, 0.055, h, 0.055, rx, h * 0.5 + 0.1, 0, this.ironMat);
        }
        gateG.add(leaf);
      }

      g.add(this._registerLayer(gateG, 0.4, 'custom'));
    }

    if (bp.hasFountain) {
      const fG = new THREE.Group();
      const fz = D * 0.25 + 1.4;
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.55, 32), this.primaryStoneMat);
      basin.position.set(0, 1.35, fz);
      basin.castShadow = true;
      basin.receiveShadow = true;
      fG.add(basin);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.8, 20), this.secondaryStoneMat);
      col.position.set(0, 2.1, fz);
      fG.add(col);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.45, 0.35, 24), this.primaryStoneMat);
      bowl.position.set(0, 3.05, fz);
      fG.add(bowl);
      g.add(this._registerLayer(fG, 0.5, 'custom'));
    }

    if (bp.hasTrees) {
      const treeG = new THREE.Group();
      const spots = [
        [-W * 0.5 - 1.2, D * 0.32],
        [W * 0.5 + 1.2, D * 0.32],
        [-W * 0.5 - 1.6, -D * 0.38],
        [W * 0.5 + 1.6, -D * 0.38],
      ];
      for (const [tx, tz] of spots) {
        // Architectural Mediterranean cypress tree
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 10), this.woodMat);
        trunk.position.set(tx, 1.9, tz);
        trunk.castShadow = true;
        treeG.add(trunk);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.05, 5.4, 14), this.foliageMat);
        crown.position.set(tx, 4.9, tz);
        crown.castShadow = true;
        treeG.add(crown);
      }
      g.add(this._registerLayer(treeG, 0.3, 'custom'));
    }

    this.assemblyTime = 1;
    this._assembling = false;
  }

  // ==================== PUBLIC CONTROLS ====================
  applySpec(partialSpec, immediate = false) {
    const typologyChanged = partialSpec.typology && partialSpec.typology !== this.targetSpec.typology;
    this.targetSpec = { ...this.targetSpec, ...partialSpec };
    if (partialSpec.material && MATERIALS[partialSpec.material]) {
      this.materialPalette = MATERIALS[partialSpec.material];
      const pack = this.pbrPacks[partialSpec.material] || this.pbrPacks.travertine;
      for (const mat of [this.primaryStoneMat, this.secondaryStoneMat]) {
        mat.map = pack.map;
        mat.normalMap = pack.normalMap;
        mat.roughnessMap = pack.roughnessMap;
        mat.needsUpdate = true;
      }
    }
    if (partialSpec.typology === 'custom' && partialSpec.blueprint) {
      this.buildCustomStructure(partialSpec.blueprint);
    }
    if ((typologyChanged || partialSpec.typology === 'custom') && !this.walkMode && this.cameraMode === 'orbit') {
      this.setCameraMode('orbit');
    }
    if (immediate) {
      this.spec = { ...this.targetSpec };
      this._syncColors(1.0);
    } else if (typologyChanged && partialSpec.typology !== 'custom') {
      this.triggerAssembly();
    }
    this._syncEnvironment();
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

  _initWalkControls() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      this.walkKeys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this.walkKeys[e.code] = false;
    });
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      if (!this.walkMode) return;
      this._draggingWalk = true;
      this._lastPointer = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.walkMode || !this._draggingWalk) return;
      const dx = e.clientX - this._lastPointer.x;
      const dy = e.clientY - this._lastPointer.y;
      this._lastPointer = { x: e.clientX, y: e.clientY };
      this.walkYaw -= dx * 0.0045;
      this.walkPitch = Math.max(-0.85, Math.min(0.85, this.walkPitch - dy * 0.004));
    });
    window.addEventListener('pointerup', () => {
      this._draggingWalk = false;
    });
  }

  enterWalkMode() {
    this.walkMode = true;
    this.walkFloor = 0;
    this.controls.enabled = false;
    this.camera.fov = 66;
    this.camera.updateProjectionMatrix();
    const t = this.spec.typology;
    if (t === 'bunker') {
      this.targetWalkY = 2.65;
      this.camera.position.set(0, this.targetWalkY, 2.2);
    } else if (t === 'radar') {
      this.targetWalkY = 14.95;
      this.camera.position.set(0, this.targetWalkY, 3.1);
    } else if (t === 'hangar') {
      this.targetWalkY = 2.75;
      this.camera.position.set(0, this.targetWalkY, 4.8);
    } else if (t === 'casemate') {
      this.targetWalkY = 4.25;
      this.camera.position.set(0, this.targetWalkY, 1.4);
    } else {
      const spawnZ = t === 'pavilion' ? -1.95 : 1.55;
      this.targetWalkY = 2.65;
      this.camera.position.set(0, this.targetWalkY, spawnZ);
    }
    this.walkYaw = 0;
    this.walkPitch = -0.06;
  }

  exitWalkMode() {
    this.walkMode = false;
    this.controls.enabled = true;
    this.camera.fov = 29;
    this.camera.updateProjectionMatrix();
    this.setCameraMode('orbit');
  }

  stepWalkFloor(delta) {
    if (!this.walkMode) return;
    this.walkFloor = Math.max(0, Math.min(4, this.walkFloor + delta));
    const stepH = this.spec.blueprint?.form === 'apartment' ? 3.5 : 3.8;
    this.targetWalkY = 2.85 + this.walkFloor * stepH;
  }

  setCameraMode(mode) {
    if (this.walkMode) this.exitWalkMode();
    this.cameraMode = mode;
    if (mode === 'elevation') {
      this.camera.position.set(0, 4.6, 36);
      this.controls.target.set(0, 4.2, 0);
    } else if (mode === 'axon') {
      this.camera.position.set(30, 23, 30);
      this.controls.target.set(0, 4.0, 0);
    } else if (mode === 'orbit') {
      const t = this.targetSpec.typology;
      const stories = this.targetSpec.blueprint?.stories || (t === 'radar' || t === 'belvedere' ? 8 : 1);
      const tall = stories >= 3 || t === 'radar';
      const wide = t === 'hangar' || t === 'casemate';
      this.camera.position.set(tall ? 35 : wide ? 26 : 23, tall ? 13.5 : wide ? 7.2 : 6.0, tall ? 52 : wide ? 35 : 30);
      this.controls.target.set(0, tall ? 10.2 : 3.8, -1.2);
    }
    this.controls.update();
  }

  getSunTelemetry() {
    const h = this.spec.sunHour;
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const altDeg = Math.round(Math.max(5, Math.sin(((h - 6) / 13) * Math.PI) * 66));
    const cantileverM = (this.spec.roofCantilever * 6.4).toFixed(1);
    return { timeStr, altDeg, cantileverM };
  }

  _syncColors(alpha) {
    const p = this.materialPalette;
    const lerpCol = (col, hex) => col.lerp(new THREE.Color(hex), alpha);
    lerpCol(this.primaryStoneMat.color, p.primaryStone);
    lerpCol(this.secondaryStoneMat.color, p.secondaryStone);
    lerpCol(this.accentMetalMat.color, p.accentMetal);
    lerpCol(this.scene.fog.color, p.skyBg);
    lerpCol(this.hemiLight.color, p.ambientSky);
    lerpCol(this.hemiLight.groundColor, p.ambientGround);
    lerpCol(this.sunLight.color, p.sunColor);

    const waterCol = new THREE.Color(p.waterDeep);
    for (const w of this.waterMeshes) {
      w.material.uniforms.waterColor.value.lerp(waterCol, alpha);
      w.material.uniforms.sunColor.value.lerp(this.sunLight.color, alpha);
    }
  }

  update(dt, audioFeatures) {
    this.time += dt;

    const rate = Math.min(1, dt * 3.4);
    this.spec.typology = this.targetSpec.typology;
    this.spec.material = this.targetSpec.material;
    ['sunHour', 'sunAzimuth', 'roofCantilever', 'elevationHeight', 'louverAngle', 'louverWave', 'oculusScale', 'interiorLight'].forEach(
      (k) => {
        this.spec[k] += (this.targetSpec[k] - this.spec[k]) * rate;
      }
    );

    this.explodeAmount += (this.targetExplode - this.explodeAmount) * Math.min(1, dt * 5.0);
    this.sectionCut += (this.targetSection - this.sectionCut) * Math.min(1, dt * 6.0);
    if (this._assembling) {
      this.assemblyTime = Math.min(1, this.assemblyTime + dt * 2.1);
      if (this.assemblyTime >= 1) this._assembling = false;
    }

    const cutX = 24 - this.sectionCut * 38;
    this.clipPlane.constant = cutX;
    this.sectionGuide.visible = this.sectionCut > 0.02;
    this.sectionGuide.position.x = cutX;

    this._syncColors(Math.min(1, dt * 2.8));
    this._syncEnvironment();

    // Update sun position from solar time
    const normDay = Math.max(0.03, Math.min(0.97, (this.spec.sunHour - 6) / 13));
    const elevationDeg = 14 + Math.sin(normDay * Math.PI) * 46;
    const azimuthDeg = (this.spec.sunAzimuth || 55) + 12;
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sunLight.position.copy(sunDir).multiplyScalar(58);
    const isDarkMat = this.materialPalette.uiTheme === 'dark';
    this.sunLight.intensity = isDarkMat ? 1.5 : 1.9 + Math.sin(normDay * Math.PI) * 2.0;

    this.bunkerGroup.visible = this.spec.typology === 'bunker';
    this.radarGroup.visible = this.spec.typology === 'radar';
    this.hangarGroup.visible = this.spec.typology === 'hangar';
    this.casemateGroup.visible = this.spec.typology === 'casemate';
    this.pavilionGroup.visible = this.spec.typology === 'pavilion';
    this.galleryGroup.visible = this.spec.typology === 'gallery';
    this.cloisterGroup.visible = this.spec.typology === 'cloister';
    this.belvedereGroup.visible = this.spec.typology === 'belvedere';
    this.customGroup.visible = this.spec.typology === 'custom';

    for (const dish of this.radarDishes) {
      dish.rotation.y += dt * 0.65;
    }

    const energy = audioFeatures?.energy || 0;
    const bass = audioFeatures?.bass || 0;
    const high = audioFeatures?.high || 0;

    for (const w of this.waterMeshes) {
      w.material.uniforms.sunDirection.value.copy(sunDir).normalize();
      w.material.uniforms.time.value += dt * (0.28 + energy * 0.8);
      w.material.uniforms.distortionScale.value = 0.34 + energy * 1.0;
    }

    const duskBoost = Math.max(0, (this.spec.sunHour - 16.2) / 2.6);
    const glowLevel = this.spec.interiorLight + (isDarkMat ? 0.55 : 0) + duskBoost * 0.7 + bass * 0.3;
    this.warmInteriorMat.emissiveIntensity = 0.45 + glowLevel * 1.25;
    this.interiorLight.intensity = 16 + glowLevel * 38;

    const explodeLift = this.explodeAmount * 2.5;
    for (const part of this.layeredParts) {
      if (part.study !== this.spec.typology) continue;
      if (part.layer === 0) {
        part.obj.position.y = part.baseY;
        continue;
      }
      const start = Math.min(0.45, part.layer * 0.12);
      const localP = easeOutCubic((this.assemblyTime - start) / Math.max(0.25, 1 - start));
      const assembleDrop = (1 - localP) * (2.6 + part.layer * 0.9);
      part.obj.position.y = part.baseY + part.layer * explodeLift + assembleDrop;
    }

    const baseRad = THREE.MathUtils.degToRad(this.spec.louverAngle);
    const waveSpeed = 0.4 + high * 1.2;
    const roofBreath = bass * 0.25;

    if (this.pavilionGroup.visible) {
      this.pavilionRoof.scale.set(this.spec.roofCantilever, 1, this.spec.roofCantilever);
      this.pavilionRoof.position.y += (this.spec.elevationHeight - 1.0) * 5.0 + roofBreath;
      this.pavilionOculus.scale.setScalar(this.spec.oculusScale);
      for (const l of this.pavilionLouvers) {
        const w = Math.sin(this.time * waveSpeed + l.userData.index * 0.22) * 0.26 * this.spec.louverWave;
        l.rotation.y = baseRad + w + energy * 0.3;
      }
    } else if (this.galleryGroup.visible) {
      this.galleryCantilever.scale.set(this.spec.roofCantilever, 1, 1);
      this.galleryCantilever.position.y += (this.spec.elevationHeight - 1.0) * 4.5 + roofBreath * 0.7;
      this.galleryCrown.position.y += (this.spec.elevationHeight - 1.0) * 6.0 + roofBreath * 0.9;
      for (const l of this.galleryLouvers) {
        const w = Math.sin(this.time * waveSpeed + l.userData.index * 0.28) * 0.3 * this.spec.louverWave;
        l.rotation.y = baseRad + w + energy * 0.35;
      }
    } else if (this.cloisterGroup.visible) {
      this.cloisterRoof.position.y += (this.spec.elevationHeight - 1.0) * 4.5 + roofBreath * 0.5;
      for (const l of this.cloisterLouvers) {
        const w = Math.sin(this.time * waveSpeed + l.userData.index * 0.35) * 0.24 * this.spec.louverWave;
        l.rotation.x = baseRad * 0.7 + w + energy * 0.28;
      }
    } else if (this.belvedereGroup.visible) {
      const twistPerFloor = THREE.MathUtils.degToRad(4 + this.spec.louverAngle * 0.32);
      for (const floor of this.belvedereFloors) {
        const i = floor.userData.idx;
        const kineticWave = Math.sin(this.time * 0.5 + i * 0.4) * (0.04 + energy * 0.14) * this.spec.louverWave;
        floor.rotation.y = i * twistPerFloor + kineticWave;
        floor.scale.set(this.spec.roofCantilever, 1, 1);
      }
    } else if (this.customGroup.visible) {
      for (const l of this.customLouvers) {
        const w = Math.sin(this.time * waveSpeed + l.userData.index * 0.24) * 0.26 * this.spec.louverWave;
        l.rotation.y = baseRad + w + energy * 0.3;
      }
      for (const floor of this.customFloors) {
        const i = floor.userData.idx;
        const kineticWave = Math.sin(this.time * 0.5 + i * 0.4) * (0.03 + energy * 0.12) * this.spec.louverWave;
        floor.rotation.y = i * (floor.userData.twistRad || 0.1) + kineticWave;
      }
    }

    // Smooth damped hinge animation for all interactive windows & doors
    const hingeLerp = Math.min(1, dt * 8.5);
    for (const op of this.interactiveOpenables) {
      const target = op.isOpen ? op.openAngle : 0;
      if (Math.abs(op.currentAngle - target) > 0.001) {
        op.currentAngle += (target - op.currentAngle) * hingeLerp;
        op.pivot.rotation.y = op.currentAngle;
      }
    }

    if (this.walkMode) {
      const speed = 5.4 * dt;
      const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
      const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));
      const move = new THREE.Vector3();
      if (this.walkKeys.KeyW || this.walkKeys.ArrowUp) move.add(forward);
      if (this.walkKeys.KeyS || this.walkKeys.ArrowDown) move.sub(forward);
      if (this.walkKeys.KeyA || this.walkKeys.ArrowLeft) move.sub(right);
      if (this.walkKeys.KeyD || this.walkKeys.ArrowRight) move.add(right);

      const activeStudy = this.spec.typology;
      const radius = 0.42;
      const hitsCollider = (nx, nz) => {
        for (const c of this.walkColliders) {
          if (c.study !== activeStudy || c.floor !== this.walkFloor) continue;
          // Open doors & windows let you pass cleanly through!
          if (c.openableRef && Math.abs(c.openableRef.currentAngle) > 0.65) continue;
          if (nx + radius > c.minX && nx - radius < c.maxX && nz + radius > c.minZ && nz - radius < c.maxZ) {
            return true;
          }
        }
        return false;
      };

      const moving = move.lengthSq() > 0.0001;
      if (moving) {
        move.normalize().multiplyScalar(speed);
        const nextX = Math.max(-18, Math.min(18, this.camera.position.x + move.x));
        if (!hitsCollider(nextX, this.camera.position.z)) this.camera.position.x = nextX;
        const nextZ = Math.max(-16, Math.min(20, this.camera.position.z + move.z));
        if (!hitsCollider(this.camera.position.x, nextZ)) this.camera.position.z = nextZ;
        this.walkPhase += dt * 7.8;
      }

      // Smooth human-scale eye-height & subtle natural stride bob
      const strideBob = moving ? Math.sin(this.walkPhase) * 0.028 : 0;
      this.camera.position.y += (this.targetWalkY + strideBob - this.camera.position.y) * Math.min(1, dt * 10);

      const lookTarget = this.camera.position.clone().add(
        new THREE.Vector3(
          -Math.sin(this.walkYaw) * Math.cos(this.walkPitch),
          Math.sin(this.walkPitch),
          -Math.cos(this.walkYaw) * Math.cos(this.walkPitch)
        )
      );
      this.camera.lookAt(lookTarget);
    } else if (this.cameraMode === 'auto') {
      const angle = this.time * 0.1;
      const r = 34;
      this.camera.position.set(Math.cos(angle) * r, 7.5 + Math.sin(angle * 0.5) * 2.2, Math.sin(angle) * r);
      this.controls.target.set(0, 4.0, -1.0);
      this.controls.update();
    } else {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
