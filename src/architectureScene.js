import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { DEFAULT_SPEC, MATERIALS } from './astraScores.js';

function easeOutCubic(t) {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function loadPBRPack(loader, prefix, repeatX, repeatY) {
  const configure = (tex, isSRGB = false) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: configure(loader.load(`./textures/${prefix}_diff.jpg`), true),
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

    // Interactive architectural diagram controls
    this.explodeAmount = 0;
    this.targetExplode = 0;
    this.sectionCut = 0;
    this.targetSection = 0;
    this.assemblyTime = 1.0;
    this._assembling = false;
    this.layeredParts = [];

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // handled by postprocessing composer multisampling
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.renderer.toneMapping = THREE.NoToneMapping; // ACES handled in EffectComposer
    container.appendChild(this.renderer.domElement);

    // Scene & Atmospheric Fog
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xdce2e8, 0.0042);

    // Camera (architectural 36mm lens feel)
    this.camera = new THREE.PerspectiveCamera(
      35,
      container.clientWidth / container.clientHeight,
      0.2,
      450
    );
    this.camera.position.set(27, 13.5, 31);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, 3.8, 0);
    this.controls.minDistance = 12;
    this.controls.maxDistance = 85;
    this.controls.maxPolarAngle = Math.PI * 0.488;
    this.controls.update();

    // Live 3D Section-Cut Clipping Plane
    this.clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 28);

    // Physical Preetham Atmospheric Sky + PMREM Environment Generator
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.skyScene = new THREE.Scene();
    this.sky = new Sky();
    this.sky.scale.setScalar(400);
    this.scene.add(this.sky);
    this.skyForEnv = new Sky();
    this.skyForEnv.scale.setScalar(400);
    this.skyScene.add(this.skyForEnv);
    this._envRT = null;
    this._lastEnvSunHour = -999;

    // Load Real CC0 1K PBR Texture Packs
    this.texLoader = new THREE.TextureLoader();
    this.pbrPacks = {
      travertine: loadPBRPack(this.texLoader, 'travertine', 3, 3),
      concrete: loadPBRPack(this.texLoader, 'concrete', 3.5, 3.5),
      quartzite: loadPBRPack(this.texLoader, 'quartzite', 4, 4),
      gravel: loadPBRPack(this.texLoader, 'gravel', 28, 28),
    };
    this.waterNormals = this.texLoader.load('./textures/waternormals.jpg', (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    });

    this._buildLighting();
    this._buildMaterials();
    this._buildSiteContext();
    this._buildSectionGuide();

    this.pavilionGroup = this._buildWaterPavilion();
    this.galleryGroup = this._buildCantileverGallery();
    this.cloisterGroup = this._buildCourtyardCloister();
    this.belvedereGroup = this._buildHelicalBelvedere();

    this.scene.add(this.pavilionGroup);
    this.scene.add(this.galleryGroup);
    this.scene.add(this.cloisterGroup);
    this.scene.add(this.belvedereGroup);

    // Post-processing Pipeline: Render -> N8AO (contact shadows) -> Subtle Bloom + ACES Filmic
    this._buildPostProcessing();

    this.applySpec(this.spec, true);
    this._updateSkyAndSun(true);

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  _buildPostProcessing() {
    this.composer = new EffectComposer(this.renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 4,
    });

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Real Screen-Space Ambient Occlusion (crisp architectural contact shadows)
    this.n8aoPass = new N8AOPostPass(
      this.scene,
      this.camera,
      this.container.clientWidth,
      this.container.clientHeight
    );
    this.n8aoPass.configuration.aoRadius = 2.4;
    this.n8aoPass.configuration.distanceFalloff = 0.85;
    this.n8aoPass.configuration.intensity = 2.8;
    this.n8aoPass.configuration.halfRes = true;
    this.n8aoPass.configuration.aoSamples = 12;
    this.n8aoPass.configuration.denoiseSamples = 6;
    this.composer.addPass(this.n8aoPass);

    this.bloomEffect = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 1.08,
      intensity: 0.28,
      radius: 0.55,
    });
    this.toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });

    this.effectPass = new EffectPass(this.camera, this.bloomEffect, this.toneMappingEffect);
    this.composer.addPass(this.effectPass);
  }

  _buildLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xdbe8f7, 0x9c9282, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 3.2);
    this.sunLight.position.set(34, 38, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 140;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.032;
    this.scene.add(this.sunLight);

    // Subtle cool sky bounce fill from opposite azimuth
    this.fillLight = new THREE.DirectionalLight(0xa8c2e0, 0.45);
    this.fillLight.position.set(-28, 16, -24);
    this.scene.add(this.fillLight);

    // Warm interior architectural gallery wash
    this.interiorLight = new THREE.PointLight(0xffcb8c, 18, 26, 1.5);
    this.interiorLight.position.set(0, 4.2, 0);
    this.scene.add(this.interiorLight);
  }

  _buildMaterials() {
    const planes = [this.clipPlane];
    const pack = this.pbrPacks.travertine;

    this.primaryStoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xf4eee4),
      map: pack.map,
      normalMap: pack.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pack.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
      envMapIntensity: 0.9,
      clippingPlanes: planes,
      clipShadows: true,
      side: THREE.DoubleSide,
    });

    this.secondaryStoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xdad2c4),
      map: pack.map,
      normalMap: pack.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: pack.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.75,
      clippingPlanes: planes,
      clipShadows: true,
      side: THREE.DoubleSide,
    });

    this.accentMetalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x3a322b),
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.4,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.darkFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1f2022),
      roughness: 0.42,
      metalness: 0.7,
      envMapIntensity: 1.2,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xd8e5ec),
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0.62,
      thickness: 0.25,
      ior: 1.52,
      reflectivity: 0.92,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.82,
      clippingPlanes: planes,
    });

    this.warmInteriorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xfff0d8),
      emissive: new THREE.Color(0xffbe72),
      emissiveIntensity: 0.55,
      roughness: 0.7,
      metalness: 0.0,
      clippingPlanes: planes,
      side: THREE.DoubleSide,
    });

    this.woodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x8d6949),
      roughness: 0.72,
      metalness: 0.05,
      clippingPlanes: planes,
      clipShadows: true,
    });

    this.foliageMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4b5b43),
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.65,
    });

    this.barkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4a3d33),
      roughness: 0.95,
      metalness: 0.0,
    });

    this.figureMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x28282a),
      roughness: 0.75,
      metalness: 0.05,
    });

    this.waterMeshes = [];
  }

  _createMirrorWater(geometry, yPos) {
    const water = new Water(geometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: this.waterNormals,
      sunDirection: new THREE.Vector3(0.6, 0.7, 0.4).normalize(),
      sunColor: 0xfff2dc,
      waterColor: 0x162b38,
      distortionScale: 0.55,
      fog: true,
    });
    water.rotation.x = -Math.PI / 2;
    water.position.y = yPos;
    water.material.uniforms.size.value = 2.6;
    this.waterMeshes.push(water);
    return water;
  }

  _buildSiteContext() {
    // Textured architectural gravel site plane (replaces flat white grid void)
    const gravel = this.pbrPacks.gravel;
    this.groundMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xcbc4b8),
      map: gravel.map,
      normalMap: gravel.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: gravel.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.6,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(180, 64), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle stone site paving apron around the architecture
    const apron = new THREE.Mesh(new THREE.BoxGeometry(46, 0.14, 38), this.secondaryStoneMat);
    apron.position.y = 0.07;
    apron.receiveShadow = true;
    this.scene.add(apron);
  }

  _buildTree(x, z, scale, type) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    if (type === 'cypress') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 8), this.barkMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      g.add(trunk);

      const tiers = [
        { y: 2.6, r: 0.95, h: 2.8 },
        { y: 4.5, r: 0.78, h: 2.6 },
        { y: 6.2, r: 0.52, h: 2.2 },
        { y: 7.6, r: 0.26, h: 1.6 },
      ];
      for (const tier of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 10), this.foliageMat);
        cone.position.y = tier.y;
        cone.castShadow = true;
        cone.receiveShadow = true;
        g.add(cone);
      }
    } else {
      // Multi-stem architectural olive / maple canopy
      const stems = [
        { rx: 0.14, rz: 0.08, h: 2.8, ox: 0 },
        { rx: -0.18, rz: 0.12, h: 2.4, ox: 0.15 },
        { rx: 0.08, rz: -0.16, h: 2.5, ox: -0.12 },
      ];
      for (const s of stems) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, s.h, 8), this.barkMat);
        branch.position.set(s.ox, s.h * 0.48, 0);
        branch.rotation.set(s.rx, 0, s.rz);
        branch.castShadow = true;
        g.add(branch);
      }
      const clusters = [
        { x: 0, y: 3.7, z: 0, rx: 2.1, ry: 1.05, rz: 1.9 },
        { x: 1.2, y: 3.2, z: 0.6, rx: 1.4, ry: 0.85, rz: 1.3 },
        { x: -1.1, y: 3.4, z: -0.5, rx: 1.5, ry: 0.9, rz: 1.4 },
        { x: 0.3, y: 4.3, z: -0.4, rx: 1.3, ry: 0.75, rz: 1.2 },
      ];
      for (const c of clusters) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.foliageMat);
        leaf.scale.set(c.rx, c.ry, c.rz);
        leaf.position.set(c.x, c.y, c.z);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        g.add(leaf);
      }
    }
    return g;
  }

  _addScaleFigure(parent, x, y, z) {
    // Minimalist architectural silhouette figure (1.72m tall) for true sense of scale
    const fig = new THREE.Group();
    fig.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.05, 6, 10), this.figureMat);
    body.position.y = 0.72;
    body.castShadow = true;
    fig.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), this.figureMat);
    head.position.y = 1.54;
    head.castShadow = true;
    fig.add(head);
    parent.add(fig);
    return fig;
  }

  _buildSectionGuide() {
    const geo = new THREE.PlaneGeometry(34, 24);
    const edges = new THREE.EdgesGeometry(geo);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xc2492a,
      transparent: true,
      opacity: 0.85,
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

  _addBox(parent, w, h, d, x, y, z, mat, castShadow = true, receiveShadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  }

  // ==================== STUDY 01: WATER PAVILION ====================
  _buildWaterPavilion() {
    const g = new THREE.Group();

    // Layer 0: Stepped stone plinth + reflecting basin curb
    const plinth = new THREE.Group();
    this._addBox(plinth, 32, 0.45, 22, 0, 0.36, 0, this.secondaryStoneMat);
    this._addBox(plinth, 28, 0.52, 18.4, 0, 0.82, 0, this.primaryStoneMat);
    // Dark basin floor underneath water
    this._addBox(plinth, 24.4, 0.12, 10.4, 0, 1.0, 3.0, this.darkFrameMat, false, true);
    // Entry stone stairs on left
    for (let s = 0; s < 4; s++) {
      this._addBox(plinth, 1.1, 0.24, 5.2, -15.5 + s * 0.65, 0.24 + s * 0.22, -4.5, this.primaryStoneMat);
    }
    g.add(this._registerLayer(plinth, 0, 'pavilion'));

    // Layer 0.5: Real planar-reflection Water + travertine stepping pavers
    const basin = new THREE.Group();
    const water = this._createMirrorWater(new THREE.PlaneGeometry(24.2, 10.2), 1.08);
    water.position.set(0, 1.08, 3.0);
    basin.add(water);
    for (let i = 0; i < 6; i++) {
      this._addBox(basin, 1.45, 0.16, 1.0, -5.0 + i * 2.0, 1.1, 3.0, this.primaryStoneMat);
    }
    g.add(this._registerLayer(basin, 0.45, 'pavilion'));

    // Layer 1: Raised sanctuary deck, bench, and human scale figures
    const terrace = new THREE.Group();
    this._addBox(terrace, 22.8, 0.38, 7.8, 0, 1.24, -4.2, this.primaryStoneMat);
    // Shadow-gap reveal strip
    this._addBox(terrace, 22.4, 0.1, 7.4, 0, 1.04, -4.2, this.darkFrameMat);
    // Teak gallery bench
    this._addBox(terrace, 4.4, 0.14, 0.72, -4.2, 1.88, -4.2, this.woodMat);
    this._addBox(terrace, 0.14, 0.44, 0.6, -5.9, 1.62, -4.2, this.darkFrameMat);
    this._addBox(terrace, 0.14, 0.44, 0.6, -2.5, 1.62, -4.2, this.darkFrameMat);
    this._addScaleFigure(terrace, 3.8, 1.43, -2.4);
    this._addScaleFigure(terrace, 4.6, 1.43, -2.8);
    g.add(this._registerLayer(terrace, 1, 'pavilion'));

    // Layer 2: Colonnade, recessed glass pavilion, bronze mullions, kinetic louvers
    const structure = new THREE.Group();
    this._addBox(structure, 20.6, 5.2, 0.56, 0, 3.95, -7.6, this.primaryStoneMat);
    this._addBox(structure, 0.56, 5.2, 7.0, -10.3, 3.95, -4.4, this.primaryStoneMat);
    // Warm recessed interior back wall wash
    this._addBox(structure, 16.4, 4.4, 0.18, 0, 3.8, -7.18, this.warmInteriorMat, false, false);
    // Architectural glass enclosure with crisp dark steel mullions
    this._addBox(structure, 18.0, 4.8, 0.08, 0, 3.85, -1.6, this.glassMat, false, false);
    for (let m = -4; m <= 4; m++) {
      this._addBox(structure, 0.08, 4.88, 0.18, m * 2.25, 3.85, -1.6, this.darkFrameMat);
    }
    this._addBox(structure, 18.1, 0.12, 0.2, 0, 6.26, -1.6, this.darkFrameMat);
    this._addBox(structure, 18.1, 0.12, 0.2, 0, 1.46, -1.6, this.darkFrameMat);

    // Rhythmic stone colonnade
    for (let i = 0; i < 8; i++) {
      const x = -9.6 + i * 2.74;
      this._addBox(structure, 0.42, 5.25, 0.42, x, 4.0, -0.5, this.primaryStoneMat);
    }

    // 32 rotating bronze brise-soleil louvers
    this.pavilionLouvers = [];
    for (let i = 0; i < 32; i++) {
      const x = -9.3 + i * 0.6;
      const louver = this._addBox(structure, 0.07, 4.85, 0.48, x, 3.95, -0.95, this.accentMetalMat);
      louver.userData.index = i;
      this.pavilionLouvers.push(louver);
    }
    g.add(this._registerLayer(structure, 2, 'pavilion'));

    // Layer 3: Deep cantilevered roof slab with shadow reveal, perimeter fascia & oculus
    this.pavilionRoof = new THREE.Group();
    this.pavilionRoof.position.set(0, 6.72, -1.4);
    this._addBox(this.pavilionRoof, 27.6, 0.62, 16.0, 0, 0, 0, this.primaryStoneMat);
    // Thin bronze perimeter drip edge (does not cover the stone roof slab)
    this._addBox(this.pavilionRoof, 27.8, 0.12, 0.14, 0, 0.25, 8.02, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 27.8, 0.12, 0.14, 0, 0.25, -8.02, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 0.14, 0.12, 16.1, -13.84, 0.25, 0, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 0.14, 0.12, 16.1, 13.84, 0.25, 0, this.accentMetalMat);
    this._addBox(this.pavilionRoof, 25.0, 0.18, 13.6, 0, -0.38, 0, this.secondaryStoneMat);
    // Oculus skylight aperture with warm rim
    this.pavilionOculus = new THREE.Group();
    const oculusRim = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.55, 48),
      this.accentMetalMat
    );
    oculusRim.rotation.x = -Math.PI / 2;
    oculusRim.position.set(2.4, 0.36, -2.0);
    this.pavilionOculus.add(oculusRim);
    const oculusGlass = new THREE.Mesh(
      new THREE.CircleGeometry(2.05, 48),
      this.glassMat
    );
    oculusGlass.rotation.x = -Math.PI / 2;
    oculusGlass.position.set(2.4, 0.34, -2.0);
    this.pavilionOculus.add(oculusGlass);
    this.pavilionRoof.add(this.pavilionOculus);
    g.add(this._registerLayer(this.pavilionRoof, 3.1, 'pavilion'));

    return g;
  }

  // ==================== STUDY 02: CANTILEVER GALLERY ====================
  _buildCantileverGallery() {
    const g = new THREE.Group();

    const base = new THREE.Group();
    this._addBox(base, 31, 0.52, 22, 0, 0.4, 0, this.secondaryStoneMat);
    this._addBox(base, 27, 0.46, 18, 0, 0.85, 0, this.primaryStoneMat);
    this._addBox(base, 14.4, 0.1, 10.6, 5.2, 1.0, 2.2, this.darkFrameMat, false, true);
    const pool = this._createMirrorWater(new THREE.PlaneGeometry(14.2, 10.4), 1.08);
    pool.position.set(5.2, 1.08, 2.2);
    base.add(pool);
    this._addScaleFigure(base, -8.5, 1.08, 5.4);
    g.add(this._registerLayer(base, 0, 'gallery'));

    const lower = new THREE.Group();
    this._addBox(lower, 15.2, 4.4, 9.4, -3.2, 3.25, -2.2, this.primaryStoneMat);
    this._addBox(lower, 13.0, 3.7, 0.12, -3.2, 3.15, 2.52, this.glassMat, false, false);
    for (let m = -3; m <= 3; m++) {
      this._addBox(lower, 0.08, 3.75, 0.2, -3.2 + m * 2.1, 3.15, 2.52, this.darkFrameMat);
    }
    this._addBox(lower, 12.2, 3.4, 0.18, -3.2, 3.15, 1.9, this.warmInteriorMat, false, false);
    this._addBox(lower, 1.0, 4.5, 1.0, 7.6, 3.3, -1.6, this.secondaryStoneMat);
    this._addBox(lower, 1.0, 4.5, 1.0, 7.6, 3.3, 2.6, this.secondaryStoneMat);

    // Exterior sculptural stair
    for (let s = 0; s < 15; s++) {
      this._addBox(lower, 2.6, 0.24, 0.56, -11.4, 1.2 + s * 0.3, 4.0 - s * 0.44, this.secondaryStoneMat);
    }
    g.add(this._registerLayer(lower, 1.1, 'gallery'));

    this.galleryCantilever = new THREE.Group();
    this.galleryCantilever.position.set(2.4, 7.45, 0.4);
    this._addBox(this.galleryCantilever, 21.8, 0.62, 8.8, 0, -1.85, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 21.8, 0.62, 8.8, 0, 1.95, 0, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 21.95, 0.14, 8.95, 0, 2.25, 0, this.accentMetalMat);
    this._addBox(this.galleryCantilever, 21.8, 3.4, 0.52, 0, 0.05, -4.15, this.primaryStoneMat);
    this._addBox(this.galleryCantilever, 20.6, 3.2, 0.12, 0, 0.05, 4.2, this.glassMat, false, false);
    this._addBox(this.galleryCantilever, 19.6, 2.8, 0.18, 0, 0.05, -3.55, this.warmInteriorMat, false, false);

    this.galleryLouvers = [];
    for (let i = 0; i < 24; i++) {
      const x = -9.4 + i * 0.82;
      const fin = this._addBox(this.galleryCantilever, 0.09, 3.3, 0.52, x, 0.05, 4.35, this.accentMetalMat);
      fin.userData.index = i;
      this.galleryLouvers.push(fin);
    }
    g.add(this._registerLayer(this.galleryCantilever, 2.3, 'gallery'));

    this.galleryCrown = new THREE.Group();
    this.galleryCrown.position.set(-4.2, 11.1, -1.2);
    this._addBox(this.galleryCrown, 11.6, 2.7, 6.2, 0, 0, 0, this.secondaryStoneMat);
    this._addBox(this.galleryCrown, 11.75, 0.12, 6.35, 0, 1.35, 0, this.accentMetalMat);
    this._addBox(this.galleryCrown, 9.6, 1.9, 0.12, 0, 0, 3.12, this.glassMat, false, false);
    g.add(this._registerLayer(this.galleryCrown, 3.4, 'gallery'));

    return g;
  }

  // ==================== STUDY 03: COURTYARD CLOISTER ====================
  _buildCourtyardCloister() {
    const g = new THREE.Group();

    const base = new THREE.Group();
    this._addBox(base, 27, 0.72, 27, 0, 0.45, 0, this.secondaryStoneMat);
    this._addBox(base, 14.6, 0.1, 14.6, 0, 0.78, 0, this.darkFrameMat, false, true);
    const pool = this._createMirrorWater(new THREE.PlaneGeometry(14.4, 14.4), 0.86);
    pool.position.set(0, 0.86, 0);
    base.add(pool);
    // Floating sanctuary island + bronze sculptural plinth
    this._addBox(base, 4.8, 0.34, 4.8, 0, 0.96, 0, this.primaryStoneMat);
    this._addBox(base, 1.1, 1.65, 1.1, 0, 1.95, 0, this.accentMetalMat);
    this._addBox(base, 1.6, 0.22, 4.8, 0, 0.94, 4.8, this.primaryStoneMat);
    this._addScaleFigure(base, 1.5, 1.13, 0.6);
    g.add(this._registerLayer(base, 0, 'cloister'));

    const arcade = new THREE.Group();
    this._addBox(arcade, 25, 4.8, 0.62, 0, 3.2, -12.2, this.primaryStoneMat);
    this._addBox(arcade, 0.62, 4.8, 25, -12.2, 3.2, 0, this.primaryStoneMat);
    this._addBox(arcade, 0.62, 4.8, 25, 12.2, 3.2, 0, this.primaryStoneMat);
    this._addBox(arcade, 9.2, 4.8, 0.62, -7.8, 3.2, 12.2, this.primaryStoneMat);
    this._addBox(arcade, 9.2, 4.8, 0.62, 7.8, 3.2, 12.2, this.primaryStoneMat);
    this._addBox(arcade, 22, 3.6, 0.16, 0, 2.9, -11.75, this.warmInteriorMat, false, false);

    for (let i = -3; i <= 3; i++) {
      const p = i * 2.5;
      this._addBox(arcade, 0.44, 4.85, 0.44, p, 3.2, -7.5, this.primaryStoneMat);
      this._addBox(arcade, 0.44, 4.85, 0.44, p, 3.2, 7.5, this.primaryStoneMat);
      if (Math.abs(i) < 3) {
        this._addBox(arcade, 0.44, 4.85, 0.44, -7.5, 3.2, p, this.primaryStoneMat);
        this._addBox(arcade, 0.44, 4.85, 0.44, 7.5, 3.2, p, this.primaryStoneMat);
      }
    }
    g.add(this._registerLayer(arcade, 1.4, 'cloister'));

    this.cloisterRoof = new THREE.Group();
    this.cloisterRoof.position.y = 5.95;
    this._addBox(this.cloisterRoof, 26.8, 0.64, 5.8, 0, 0, -10.5, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 26.8, 0.64, 5.8, 0, 0, 10.5, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 5.8, 0.64, 15.6, -10.5, 0, 0, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 5.8, 0.64, 15.6, 10.5, 0, 0, this.primaryStoneMat);
    this._addBox(this.cloisterRoof, 27.0, 0.12, 0.18, 0, 0.34, 13.4, this.accentMetalMat);
    this._addBox(this.cloisterRoof, 27.0, 0.12, 0.18, 0, 0.34, -13.4, this.accentMetalMat);

    this.cloisterLouvers = [];
    for (let i = 0; i < 16; i++) {
      const z = -6.9 + i * 0.92;
      const beam = this._addBox(this.cloisterRoof, 14.8, 0.11, 0.42, 0, 0.08, z, this.accentMetalMat);
      beam.userData.index = i;
      this.cloisterLouvers.push(beam);
    }
    g.add(this._registerLayer(this.cloisterRoof, 2.8, 'cloister'));

    return g;
  }

  // ==================== STUDY 04: HELICAL BELVEDERE TOWER ====================
  _buildHelicalBelvedere() {
    const g = new THREE.Group();

    const baseLayer = new THREE.Group();
    this._addBox(baseLayer, 28, 0.5, 28, 0, 0.38, 0, this.secondaryStoneMat);
    this._addBox(baseLayer, 24.4, 0.42, 24.4, 0, 0.78, 0, this.primaryStoneMat);

    const waterDisc = this._createMirrorWater(new THREE.CircleGeometry(11.8, 64), 1.04);
    baseLayer.add(waterDisc);
    const curb = new THREE.Mesh(new THREE.RingGeometry(11.7, 12.25, 64), this.primaryStoneMat);
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 1.06;
    baseLayer.add(curb);

    // Warm structural core spine
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.4, 14.6, 28), this.warmInteriorMat);
    core.position.y = 8.2;
    core.castShadow = true;
    baseLayer.add(core);
    this._addScaleFigure(baseLayer, 10.6, 0.99, 6.2);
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

      // Floor slab + crisp bronze edge trim
      this._addBox(floorGroup, w, 0.26, d, 0, 0, 0, this.primaryStoneMat);
      this._addBox(floorGroup, w + 0.1, 0.06, d + 0.1, 0, 0.13, 0, this.accentMetalMat);
      // Recessed glazing
      this._addBox(floorGroup, w * 0.84, 0.72, d * 0.84, 0, 0.48, 0, this.glassMat, false, false);
      // Corner structural piers
      const px = w * 0.42;
      const pz = d * 0.42;
      this._addBox(floorGroup, 0.34, 0.76, 0.34, px, 0.48, pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, px, 0.48, -pz, this.secondaryStoneMat);
      this._addBox(floorGroup, 0.34, 0.76, 0.34, -px, 0.48, -pz, this.secondaryStoneMat);

      // Bronze brise-soleil edge fins
      for (let f = -2; f <= 2; f++) {
        this._addBox(floorGroup, 0.08, 0.72, 0.36, (f / 2.5) * px, 0.48, pz + 0.1, this.accentMetalMat);
      }

      if (i === 4 || i === 8 || i === 12) {
        this._addBox(floorGroup, 4.8, 0.24, 3.4, w * 0.5 + 1.6, 0.04, 0, this.secondaryStoneMat);
      }

      floorGroup.userData = { idx: i, baseY };
      g.add(this._registerLayer(floorGroup, 1 + (i / floorCount) * 2.5, 'belvedere'));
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
      const pack = this.pbrPacks[partialSpec.material] || this.pbrPacks.travertine;
      for (const mat of [this.primaryStoneMat, this.secondaryStoneMat]) {
        mat.map = pack.map;
        mat.normalMap = pack.normalMap;
        mat.roughnessMap = pack.roughnessMap;
        mat.needsUpdate = true;
      }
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
    if (mode === 'elevation') {
      this.camera.position.set(0, 5.2, 37);
      this.controls.target.set(0, 4.4, 0);
    } else if (mode === 'axon') {
      this.camera.position.set(29, 24, 29);
      this.controls.target.set(0, 4.2, 0);
    } else if (mode === 'orbit') {
      this.camera.position.set(27, 13.5, 31);
      this.controls.target.set(0, 3.8, 0);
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
    // Tint real PBR textures subtly toward the chosen architectural palette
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

  _updateSkyAndSun(forceEnv = false) {
    const normDay = Math.max(0.03, Math.min(0.97, (this.spec.sunHour - 6) / 13));
    const elevationDeg = 4 + Math.sin(normDay * Math.PI) * 58;
    const azimuthDeg = (this.spec.sunAzimuth || 55) + 120;
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);

    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sunLight.position.copy(sunDir).multiplyScalar(58);

    const isDarkMat = this.materialPalette.uiTheme === 'dark';
    const isGolden = elevationDeg < 18;
    const turbidity = isDarkMat ? 8.5 : isGolden ? 6.5 : 3.2;
    const rayleigh = isDarkMat ? 3.2 : isGolden ? 2.6 : 1.15;

    for (const s of [this.sky, this.skyForEnv]) {
      const u = s.material.uniforms;
      u.turbidity.value = turbidity;
      u.rayleigh.value = rayleigh;
      u.mieCoefficient.value = 0.005;
      u.mieDirectionalG.value = 0.82;
      u.sunPosition.value.copy(sunDir);
    }

    // Update water sun reflection vector
    for (const w of this.waterMeshes) {
      w.material.uniforms.sunDirection.value.copy(sunDir).normalize();
    }

    // Warm sun color shift at golden hour / dusk
    const sunIntensity = isDarkMat
      ? 1.55
      : 1.8 + Math.sin(normDay * Math.PI) * 2.1;
    this.sunLight.intensity = sunIntensity;

    // Refresh PMREM IBL environment map when solar time shifts meaningfully
    if (forceEnv || Math.abs(this.spec.sunHour - this._lastEnvSunHour) > 0.28) {
      this._lastEnvSunHour = this.spec.sunHour;
      if (this._envRT) this._envRT.dispose();
      this._envRT = this.pmrem.fromScene(this.skyScene, 0.035);
      this.scene.environment = this._envRT.texture;
    }
  }

  // ==================== FRAME UPDATE ====================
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
      this.assemblyTime = Math.min(1, this.assemblyTime + dt * 0.85);
      if (this.assemblyTime >= 1) this._assembling = false;
    }

    // Live 3D Section-Cut Clipping Plane
    const cutX = 24 - this.sectionCut * 38;
    this.clipPlane.constant = cutX;
    this.sectionGuide.visible = this.sectionCut > 0.02;
    this.sectionGuide.position.x = cutX;

    this._syncColors(Math.min(1, dt * 2.8));
    this._updateSkyAndSun(false);

    this.pavilionGroup.visible = this.spec.typology === 'pavilion';
    this.galleryGroup.visible = this.spec.typology === 'gallery';
    this.cloisterGroup.visible = this.spec.typology === 'cloister';
    this.belvedereGroup.visible = this.spec.typology === 'belvedere';

    const energy = audioFeatures?.energy || 0;
    const bass = audioFeatures?.bass || 0;
    const high = audioFeatures?.high || 0;

    // Animate planar-reflection water ripples
    for (const w of this.waterMeshes) {
      w.material.uniforms.time.value += dt * (0.32 + energy * 0.9);
      w.material.uniforms.distortionScale.value = 0.42 + energy * 1.1;
    }

    // Interior warm glow strengthens at dusk/quartzite
    const isDarkMat = this.materialPalette.uiTheme === 'dark';
    const duskBoost = Math.max(0, (this.spec.sunHour - 16.4) / 2.6);
    const glowLevel = this.spec.interiorLight + (isDarkMat ? 0.5 : 0) + duskBoost * 0.65 + bass * 0.3;
    this.warmInteriorMat.emissiveIntensity = 0.25 + glowLevel * 1.15;
    this.interiorLight.intensity = 12 + glowLevel * 36;

    // Exploded Axonometric + Piece-by-Piece Assembly offsets (layer 0 stays anchored to ground)
    const explodeLift = this.explodeAmount * 2.5;
    for (const part of this.layeredParts) {
      if (part.study !== this.spec.typology) continue;
      if (part.layer === 0) {
        part.obj.position.y = part.baseY;
        continue;
      }
      const start = Math.min(0.65, part.layer * 0.16);
      const localP = easeOutCubic((this.assemblyTime - start) / Math.max(0.2, 1 - start));
      const assembleDrop = (1 - localP) * (8 + part.layer * 3.0);
      part.obj.position.y = part.baseY + part.layer * explodeLift + assembleDrop;
    }

    // Parametric louver & tectonic modulation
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
    }

    if (this.cameraMode === 'auto') {
      const angle = this.time * 0.11;
      const r = 36;
      this.camera.position.set(Math.cos(angle) * r, 13.5 + Math.sin(angle * 0.5) * 2.5, Math.sin(angle) * r);
      this.controls.target.set(0, 4.6, 0);
    }

    this.controls.update();
    this.composer.render(dt);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.n8aoPass.setSize(w, h);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    if (this._envRT) this._envRT.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
