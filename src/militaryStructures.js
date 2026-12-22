import * as THREE from 'three';

function createTacticalCanvasTexture(kind = 'map') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (kind === 'map') {
    // Research-grade topographic contour & grid sector table
    ctx.fillStyle = '#182126';
    ctx.fillRect(0, 0, 512, 320);

    // Fine coordinate grid
    ctx.strokeStyle = 'rgba(130, 178, 172, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 320); ctx.stroke();
    }
    for (let y = 0; y <= 320; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    // Topographic elevation contours
    ctx.strokeStyle = 'rgba(182, 214, 198, 0.48)';
    ctx.lineWidth = 1.5;
    for (let r = 24; r <= 125; r += 20) {
      ctx.beginPath();
      ctx.ellipse(175, 165, r * 1.25, r * 0.78, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let r = 18; r <= 90; r += 18) {
      ctx.beginPath();
      ctx.ellipse(365, 130, r * 1.1, r * 0.82, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sightline / range rings
    ctx.strokeStyle = 'rgba(226, 178, 98, 0.65)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(256, 160, 72, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(256, 160, 128, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Sector bearings & structural footprint marker
    ctx.fillStyle = '#e8b96a';
    ctx.fillRect(249, 153, 14, 14);
    ctx.fillStyle = 'rgba(210, 230, 224, 0.75)';
    ctx.font = '11px monospace';
    ctx.fillText('SECTOR 04-N  //  ELEV +142m  //  GRID 38T', 18, 24);
    ctx.fillText('RANGE RINGS: 2.5 KM / 5.0 KM', 18, 304);
  } else {
    // Wall-mounted architectural / radar telemetry display
    ctx.fillStyle = '#141a1e';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = 'rgba(130, 178, 172, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 14, 484, 292);

    // Radar sweep circle on left
    ctx.beginPath(); ctx.arc(135, 165, 86, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(135, 165, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(49, 165); ctx.lineTo(221, 165); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(135, 79); ctx.lineTo(135, 251); ctx.stroke();
    ctx.strokeStyle = 'rgba(226, 178, 98, 0.85)';
    ctx.beginPath(); ctx.moveTo(135, 165); ctx.lineTo(198, 112); ctx.stroke();

    // Structural cross-section diagram on right
    ctx.strokeStyle = 'rgba(196, 214, 210, 0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(264, 115, 200, 110);
    ctx.beginPath(); ctx.moveTo(250, 115); ctx.lineTo(478, 115); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(264, 225); ctx.lineTo(464, 225); ctx.stroke();
    ctx.fillStyle = 'rgba(210, 226, 222, 0.75)';
    ctx.font = '12px monospace';
    ctx.fillText('STRUCTURAL LOAD & SIGHTLINE ANALYSIS', 26, 40);
    ctx.fillText('BLAST OVERPRESSURE: NOMINAL', 264, 92);
    ctx.fillText('WALL SECTION: 1.85m C50/60', 264, 254);
    ctx.fillText('NBC FILTRATION: +45 Pa', 264, 276);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ensureMilitaryMaterials(scene) {
  if (scene._milMatsReady) return;
  const planes = [scene.clipPlane];

  scene.armorSteelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a4045),
    roughness: 0.42,
    metalness: 0.78,
    envMapIntensity: 1.25,
    clippingPlanes: planes,
    clipShadows: true,
  });

  scene.oliveSteelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x4b5346),
    roughness: 0.56,
    metalness: 0.35,
    clippingPlanes: planes,
    clipShadows: true,
  });

  scene.hazardYellowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc99c3b),
    roughness: 0.55,
    metalness: 0.15,
    clippingPlanes: planes,
  });

  scene.beaconRedMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd9483b),
    emissive: new THREE.Color(0xff3b28),
    emissiveIntensity: 1.1,
    roughness: 0.3,
    clippingPlanes: planes,
  });

  scene.radomeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xe6e3dc),
    roughness: 0.48,
    metalness: 0.05,
    clippingPlanes: planes,
    clipShadows: true,
  });

  scene.tacMapMat = new THREE.MeshStandardMaterial({
    map: createTacticalCanvasTexture('map'),
    emissive: new THREE.Color(0x2a4540),
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.1,
    clippingPlanes: planes,
  });

  scene.tacScreenMat = new THREE.MeshStandardMaterial({
    map: createTacticalCanvasTexture('screen'),
    emissive: new THREE.Color(0x23383c),
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.15,
    clippingPlanes: planes,
  });

  scene._milMatsReady = true;
}

export function buildRadarDishAssembly(scene, parent, x, y, z, scale = 1.0) {
  ensureMilitaryMaterials(scene);
  const rig = new THREE.Group();
  rig.position.set(x, y, z);

  // Pedestal base
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.46 * scale, 1.4 * scale, 12), scene.armorSteelMat);
  ped.position.y = 0.7 * scale;
  ped.castShadow = true;
  rig.add(ped);

  // Rotating head
  const head = new THREE.Group();
  head.position.y = 1.55 * scale;

  // Parabolic radar reflector dish (curved open cylinder segment)
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55 * scale, 1.55 * scale, 1.15 * scale, 18, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    scene.radomeMat
  );
  dish.rotation.z = Math.PI * 0.5;
  dish.rotation.y = Math.PI * 0.5;
  dish.position.set(0, 0.45 * scale, -0.45 * scale);
  dish.castShadow = true;
  head.add(dish);

  // Feed-horn boom + receiver cone
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.05 * scale, 1.35 * scale, 8), scene.armorSteelMat);
  boom.rotation.x = Math.PI * 0.5;
  boom.position.set(0, 0.45 * scale, 0.45 * scale);
  head.add(boom);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22 * scale, 0.36 * scale, 10), scene.accentMetalMat);
  horn.rotation.x = -Math.PI * 0.5;
  horn.position.set(0, 0.45 * scale, 1.08 * scale);
  head.add(horn);

  // Counterweight housing
  scene._addBlock(head, 0.7 * scale, 0.55 * scale, 0.75 * scale, 0, 0.2 * scale, -0.4 * scale, scene.oliveSteelMat);

  rig.add(head);
  parent.add(rig);
  scene.radarDishes.push(head);
  return rig;
}

export function buildHelipad(scene, parent, x, y, z, radius = 4.6) {
  ensureMilitaryMaterials(scene);
  const pad = new THREE.Group();
  pad.position.set(x, y, z);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.35, 0.22, 32), scene.secondaryStoneMat);
  disc.receiveShadow = true;
  pad.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.55, radius - 0.3, 36), scene.hazardYellowMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.125;
  pad.add(ring);
  // Painted "H" marking
  scene._addBlock(pad, 0.34, 0.02, 2.8, -0.95, 0.125, 0, scene.hazardYellowMat, false, false);
  scene._addBlock(pad, 0.34, 0.02, 2.8, 0.95, 0.125, 0, scene.hazardYellowMat, false, false);
  scene._addBlock(pad, 1.9, 0.02, 0.34, 0, 0.125, 0, scene.hazardYellowMat, false, false);
  // Perimeter corner marker lights
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 8), scene.beaconRedMat);
    b.position.set(Math.cos(a) * (radius - 0.12), 0.16, Math.sin(a) * (radius - 0.12));
    pad.add(b);
  }
  parent.add(pad);
}

export function buildMilitaryInterior(scene, parent, w, d, yFloor, zCenter, floorIndex = 0, floorH = 3.8, kind = 'ops', study = 'bunker') {
  ensureMilitaryMaterials(scene);
  const backZ = zCenter - d * 0.5 + 0.42;

  // Solid boundary colliders
  scene._addCollider(study, -w * 0.5, w * 0.5, backZ - 0.35, backZ + 0.25, floorIndex);
  scene._addCollider(study, -w * 0.5 - 0.3, -(w * 0.5 - 0.5), zCenter - d * 0.5, zCenter + d * 0.5, floorIndex);
  scene._addCollider(study, w * 0.5 - 0.5, w * 0.5 + 0.3, zCenter - d * 0.5, zCenter + d * 0.5, floorIndex);

  // Industrial concrete floor + acoustic-panel ceiling (skip flat ceiling inside curved barrel-vault hangars)
  scene._addBlock(parent, w - 0.8, 0.1, d - 0.8, 0, yFloor + 0.05, zCenter, scene.secondaryStoneMat, false, true);
  if (kind !== 'hangar') {
    scene._addBlock(parent, w - 0.9, 0.1, d - 0.9, 0, yFloor + floorH - 0.22, zCenter, scene.ceilingPlasterMat, false, true);
  }

  // Overhead recessed linear architectural light troughs
  for (const lx of [-w * 0.22, w * 0.22]) {
    scene._addBlock(parent, 0.22, 0.06, d * 0.62, lx, yFloor + floorH - 0.28, zCenter, scene.warmInteriorMat, false, false);
  }

  if (kind === 'hangar') {
    // ---------- HARDENED AIRCRAFT HANGAR BAY ----------
    // Painted yellow safety bay lines on floor
    scene._addBlock(parent, 0.18, 0.02, d - 2.2, -w * 0.32, yFloor + 0.11, zCenter, scene.hazardYellowMat, false, false);
    scene._addBlock(parent, 0.18, 0.02, d - 2.2, w * 0.32, yFloor + 0.11, zCenter, scene.hazardYellowMat, false, false);
    scene._addBlock(parent, 0.22, 0.02, d - 1.6, 0, yFloor + 0.11, zCenter + 0.6, scene.hazardYellowMat, false, false);

    // Overhead yellow steel gantry crane beam spanning the maintenance bay
    scene._addBlock(parent, w - 2.4, 0.42, 0.48, 0, yFloor + floorH - 1.25, zCenter - 1.2, scene.hazardYellowMat);
    scene._addBlock(parent, 0.9, 0.55, 0.72, 1.8, yFloor + floorH - 1.55, zCenter - 1.2, scene.armorSteelMat);

    // Rear diagnostic server & tool cabinets + tactical briefing screen
    scene._addBlock(parent, 4.4, 2.0, 0.12, 0, yFloor + 2.35, backZ + 0.16, scene.armorSteelMat);
    scene._addBlock(parent, 4.1, 1.75, 0.14, 0, yFloor + 2.35, backZ + 0.18, scene.tacScreenMat, false, false);
    for (const rx of [-5.8, -4.4, 4.4, 5.8]) {
      scene._addBlock(parent, 1.05, 2.2, 0.82, rx, yFloor + 1.18, backZ + 0.55, scene.oliveSteelMat);
      scene._addCollider(study, rx - 0.6, rx + 0.6, backZ, backZ + 1.05, floorIndex);
    }
    // Briefing table on left side
    scene._addBlock(parent, 3.2, 0.09, 1.5, -4.8, yFloor + 0.92, zCenter + 1.1, scene.armorSteelMat);
    scene._addBlock(parent, 2.9, 0.04, 1.28, -4.8, yFloor + 0.97, zCenter + 1.1, scene.tacMapMat, false, false);
    scene._addBlock(parent, 0.18, 0.86, 1.2, -6.1, yFloor + 0.46, zCenter + 1.1, scene.armorSteelMat);
    scene._addBlock(parent, 0.18, 0.86, 1.2, -3.5, yFloor + 0.46, zCenter + 1.1, scene.armorSteelMat);
    scene._addCollider(study, -6.5, -3.1, zCenter + 0.25, zCenter + 1.95, floorIndex);
  } else if (kind === 'casemate') {
    // ---------- COASTAL CASEMATE FIRE-CONTROL & PLOTTING ROOM ----------
    // Central circular hydrographic/artillery plotting table
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.88, 16), scene.armorSteelMat);
    ped.position.set(0, yFloor + 0.5, zCenter - 0.2);
    ped.castShadow = true;
    parent.add(ped);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.12, 24), scene.armorSteelMat);
    top.position.set(0, yFloor + 0.96, zCenter - 0.2);
    parent.add(top);
    const chart = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.04, 24), scene.tacMapMat);
    chart.position.set(0, yFloor + 1.03, zCenter - 0.2);
    parent.add(chart);
    scene._addCollider(study, -1.55, 1.55, zCenter - 1.75, zCenter + 1.35, floorIndex);

    // Optical rangefinder periscope column rising into roof cupola
    const peri = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, floorH - 0.4, 16), scene.oliveSteelMat);
    peri.position.set(0, yFloor + floorH * 0.5, backZ + 1.1);
    peri.castShadow = true;
    parent.add(peri);

    // Flanking telemetry displays & ammunition/equipment lockers
    for (const sx of [-3.4, 3.4]) {
      scene._addBlock(parent, 2.4, 1.35, 0.12, sx, yFloor + 2.05, backZ + 0.14, scene.armorSteelMat);
      scene._addBlock(parent, 2.2, 1.16, 0.14, sx, yFloor + 2.05, backZ + 0.16, scene.tacScreenMat, false, false);
      scene._addBlock(parent, 2.5, 0.88, 0.72, sx, yFloor + 0.52, backZ + 0.55, scene.oliveSteelMat);
      scene._addCollider(study, sx - 1.3, sx + 1.3, backZ, backZ + 1.0, floorIndex);
    }
  } else {
    // ---------- TACTICAL OPERATIONS / C3I COMMAND ROOM (Bunker & Radar Deck) ----------
    // Central illuminated topographic tactical map table
    const tableW = Math.min(4.2, w * 0.32);
    const tableD = Math.min(2.3, d * 0.36);
    scene._addBlock(parent, tableW - 0.4, 0.78, tableD - 0.4, 0, yFloor + 0.46, zCenter - 0.15, scene.armorSteelMat);
    scene._addBlock(parent, tableW, 0.12, tableD, 0, yFloor + 0.9, zCenter - 0.15, scene.darkFrameMat);
    scene._addBlock(parent, tableW - 0.24, 0.04, tableD - 0.24, 0, yFloor + 0.97, zCenter - 0.15, scene.tacMapMat, false, false);
    scene._addCollider(study, -tableW * 0.52, tableW * 0.52, zCenter - 0.15 - tableD * 0.52, zCenter - 0.15 + tableD * 0.52, floorIndex);

    // Wall-mounted tactical research screens across back wall
    const screenXs = w > 12 ? [-3.4, 0, 3.4] : [-2.1, 2.1];
    for (const sx of screenXs) {
      scene._addBlock(parent, 2.6, 1.48, 0.1, sx, yFloor + 2.18, backZ + 0.12, scene.darkFrameMat);
      scene._addBlock(parent, 2.42, 1.32, 0.12, sx, yFloor + 2.18, backZ + 0.14, scene.tacScreenMat, false, false);
    }

    // Back wall operator console desk + angled monitors
    const deskW = Math.min(w - 3.2, 10.6);
    scene._addBlock(parent, deskW, 0.84, 0.76, 0, yFloor + 0.48, backZ + 0.68, scene.armorSteelMat);
    scene._addBlock(parent, deskW + 0.1, 0.06, 0.84, 0, yFloor + 0.92, backZ + 0.68, scene.darkFrameMat);
    scene._addCollider(study, -deskW * 0.52, deskW * 0.52, backZ + 0.18, backZ + 1.15, floorIndex);

    // Operator stools along console + server racks on flanks
    for (let i = -1; i <= 1; i++) {
      scene._placeModel(parent, 'bar_chair_round_01', i * 2.2, yFloor + 0.09, backZ + 1.32, 0.74, Math.PI);
    }
    if (w >= 13) {
      for (const rx of [-(w * 0.5 - 1.15), w * 0.5 - 1.15]) {
        scene._addBlock(parent, 0.85, 2.35, 1.15, rx, yFloor + 1.25, zCenter - 0.4, scene.oliveSteelMat);
        scene._addBlock(parent, 0.88, 0.06, 0.9, rx, yFloor + 2.15, zCenter - 0.4, scene.hazardYellowMat, false, false);
        scene._addCollider(study, rx - 0.5, rx + 0.5, zCenter - 1.05, zCenter + 0.25, floorIndex);
      }
    }
  }

  // Crisp daylight-neutral architectural interior wash
  const roomLight = new THREE.PointLight(0xeef4f8, 24, 26, 1.35);
  roomLight.position.set(0, yFloor + floorH - 0.65, zCenter + 0.4);
  parent.add(roomLight);
}

// ==================== STUDY 01: REINFORCED COMMAND BUNKER ====================
export function buildCommandBunker(scene) {
  ensureMilitaryMaterials(scene);
  const g = new THREE.Group();

  // Layer 0: Hardened concrete foundation apron, perimeter anti-vehicle bollards & approach markings
  const base = new THREE.Group();
  scene._addBlock(base, 32, 0.42, 24, 0, 0.21, 0, scene.secondaryStoneMat);
  scene._addBlock(base, 26, 0.48, 19, 0, 0.66, -1.2, scene.primaryStoneMat);
  // Hazard approach apron strips
  scene._addBlock(base, 4.4, 0.02, 5.2, 0, 0.91, 6.2, scene.darkFrameMat, false, true);
  scene._addBlock(base, 0.22, 0.03, 4.8, -2.0, 0.92, 6.2, scene.hazardYellowMat, false, false);
  scene._addBlock(base, 0.22, 0.03, 4.8, 2.0, 0.92, 6.2, scene.hazardYellowMat, false, false);
  // Cast-concrete perimeter defense bollards
  for (let i = -5; i <= 5; i++) {
    if (Math.abs(i) <= 1) continue;
    scene._addBlock(base, 0.62, 0.95, 0.62, i * 2.2, 0.88, 8.8, scene.primaryStoneMat);
    scene._addBlock(base, 0.66, 0.1, 0.66, i * 2.2, 1.24, 8.8, scene.hazardYellowMat, false, false);
  }
  g.add(scene._registerLayer(base, 0, 'bunker'));

  // Layer 1: Battered 1.85m blast walls, recessed embrasures, clickable blast doors & Ops Room interior
  const shell = new THREE.Group();
  const y0 = 0.9;
  const H = 4.4;
  const W = 19.6;
  const D = 11.4;
  const cz = -2.2;

  // Heavy back & side reinforced concrete walls + angled blast buttresses
  scene._addBlock(shell, W, H, 1.25, 0, y0 + H * 0.5, cz - D * 0.5, scene.primaryStoneMat);
  scene._addBlock(shell, 1.25, H, D, -W * 0.5, y0 + H * 0.5, cz, scene.primaryStoneMat);
  scene._addBlock(shell, 1.25, H, D, W * 0.5, y0 + H * 0.5, cz, scene.primaryStoneMat);
  for (const sx of [-1, 1]) {
    for (const bz of [-5.8, -2.2, 1.4]) {
      scene._addBlock(shell, 0.65, H * 0.88, 0.85, sx * (W * 0.5 + 0.62), y0 + H * 0.44, bz, scene.secondaryStoneMat);
    }
  }

  // Front blast wall with wide recessed observation embrasures + central airlock doorway
  const frontZ = cz + D * 0.5;
  scene._addBlock(shell, W, 1.15, 1.2, 0, y0 + H - 0.57, frontZ, scene.primaryStoneMat);
  scene._addBlock(shell, 7.6, 1.55, 1.2, -6.0, y0 + 0.78, frontZ, scene.primaryStoneMat);
  scene._addBlock(shell, 7.6, 1.55, 1.2, 6.0, y0 + 0.78, frontZ, scene.primaryStoneMat);
  // Central piers flanking doorway
  scene._addBlock(shell, 0.95, H, 1.35, -2.35, y0 + H * 0.5, frontZ, scene.primaryStoneMat);
  scene._addBlock(shell, 0.95, H, 1.35, 2.35, y0 + H * 0.5, frontZ, scene.primaryStoneMat);
  scene._addCollider('bunker', -W * 0.5, -1.85, frontZ - 0.65, frontZ + 0.65, 0);
  scene._addCollider('bunker', 1.85, W * 0.5, frontZ - 0.65, frontZ + 0.65, 0);

  // Twin clickable armored steel blast doors (center entry — starts open to invite Walk Inside!)
  const leftBlastDoor = scene._addOpenable(shell, {
    study: 'bunker',
    kind: 'door',
    label: 'armored blast door',
    hingeX: -1.82,
    hingeY: y0 + 0.04,
    hingeZ: frontZ + 0.35,
    w: 1.8,
    h: 3.15,
    d: 0.24,
    leafOffsetX: 0.9,
    openAngle: -1.38,
    isOpen: true,
    isGlass: false,
    frameMat: scene.darkFrameMat,
    leafMat: scene.armorSteelMat,
  });
  const rightBlastDoor = scene._addOpenable(shell, {
    study: 'bunker',
    kind: 'door',
    label: 'armored blast door',
    hingeX: 1.82,
    hingeY: y0 + 0.04,
    hingeZ: frontZ + 0.35,
    w: 1.8,
    h: 3.15,
    d: 0.24,
    leafOffsetX: -0.9,
    openAngle: 1.38,
    isOpen: true,
    isGlass: false,
    frameMat: scene.darkFrameMat,
    leafMat: scene.armorSteelMat,
  });
  scene._addCollider('bunker', -1.85, 0, frontZ - 0.35, frontZ + 0.55, 0, leftBlastDoor);
  scene._addCollider('bunker', 0, 1.85, frontZ - 0.35, frontZ + 0.55, 0, rightBlastDoor);

  // 4 clickable armored observation embrasure shutters (left & right front bays!)
  for (const ex of [-7.6, -4.4, 4.4, 7.6]) {
    const hingeLeft = ex < 0;
    scene._addOpenable(shell, {
      study: 'bunker',
      kind: 'window',
      label: 'armored blast shutter',
      hingeX: hingeLeft ? ex - 1.35 : ex + 1.35,
      hingeY: y0 + 1.56,
      hingeZ: frontZ + 0.38,
      w: 2.7,
      h: 1.65,
      d: 0.14,
      leafOffsetX: hingeLeft ? 1.35 : -1.35,
      openAngle: hingeLeft ? -1.42 : 1.42,
      isOpen: true,
      isGlass: true,
      frameMat: scene.armorSteelMat,
      leafMat: scene.glassMat,
    });
  }

  // Furnished Tactical Operations Room inside!
  buildMilitaryInterior(scene, shell, W - 1.8, D - 1.8, y0, cz, 0, H, 'ops', 'bunker');
  g.add(scene._registerLayer(shell, 1.2, 'bunker'));

  // Layer 2: Overhanging 2.4m blast-visor roof slab, NBC vent stacks, comms mast & radar dish
  const roof = new THREE.Group();
  scene._addBlock(roof, W + 3.4, 0.95, D + 3.2, 0, y0 + H + 0.48, cz + 0.3, scene.primaryStoneMat);
  scene._addBlock(roof, W + 2.0, 0.52, D + 1.8, 0, y0 + H + 1.18, cz + 0.1, scene.secondaryStoneMat);
  // Roof parapet & blast visor edge
  scene._addBlock(roof, W + 3.5, 0.16, 0.22, 0, y0 + H + 0.92, cz + D * 0.5 + 1.88, scene.armorSteelMat);
  // Dual NBC filtration ventilation stacks with armored mushroom hoods
  for (const vx of [-5.8, -3.4]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.65, 14), scene.armorSteelMat);
    stack.position.set(vx, y0 + H + 2.1, cz - 2.4);
    stack.castShadow = true;
    roof.add(stack);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.45, 14), scene.oliveSteelMat);
    hood.position.set(vx, y0 + H + 3.05, cz - 2.4);
    hood.castShadow = true;
    roof.add(hood);
  }
  // Rotating tactical radar dish + comms whip mast on roof
  buildRadarDishAssembly(scene, roof, 5.2, y0 + H + 1.44, cz - 1.8, 0.95);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 5.4, 8), scene.armorSteelMat);
  mast.position.set(7.6, y0 + H + 4.0, cz - 3.2);
  roof.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), scene.beaconRedMat);
  beacon.position.set(7.6, y0 + H + 6.75, cz - 3.2);
  roof.add(beacon);

  g.add(scene._registerLayer(roof, 2.5, 'bunker'));
  return g;
}

// ==================== STUDY 02: EARLY-WARNING RADAR TOWER ====================
export function buildRadarTower(scene) {
  ensureMilitaryMaterials(scene);
  const g = new THREE.Group();

  // Layer 0: Concrete foundation plinth + perimeter fence bollards + utility generator shelter
  const base = new THREE.Group();
  scene._addBlock(base, 24, 0.44, 24, 0, 0.22, 0, scene.secondaryStoneMat);
  scene._addBlock(base, 17.5, 0.52, 17.5, 0, 0.7, 0, scene.primaryStoneMat);
  // Ground equipment vault + clickable armored access door
  scene._addBlock(base, 9.6, 3.8, 9.6, 0, 2.85, 0, scene.primaryStoneMat);
  const vaultDoor = scene._addOpenable(base, {
    study: 'radar',
    kind: 'door',
    label: 'equipment vault door',
    hingeX: -1.1,
    hingeY: 0.96,
    hingeZ: 4.86,
    w: 2.2,
    h: 2.9,
    d: 0.2,
    leafOffsetX: 1.1,
    openAngle: -1.35,
    isOpen: true,
    isGlass: false,
    frameMat: scene.darkFrameMat,
    leafMat: scene.armorSteelMat,
  });
  scene._addCollider('radar', -1.2, 1.2, 4.5, 5.1, 0, vaultDoor);
  // 4 concrete blast buttresses at corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      scene._addBlock(base, 1.2, 5.2, 1.2, sx * 4.8, 3.4, sz * 4.8, scene.secondaryStoneMat);
    }
  }
  g.add(scene._registerLayer(base, 0, 'radar'));

  // Layer 1: Monolithic slip-formed concrete structural shaft grounded into base podium up to control deck
  const shaft = new THREE.Group();
  scene._addBlock(shaft, 5.6, 11.4, 5.6, 0, 8.0, 0, scene.primaryStoneMat);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    scene._addBlock(shaft, 0.55, 11.2, 0.55, Math.cos(a) * 3.05, 8.0, Math.sin(a) * 3.05, scene.armorSteelMat);
  }
  // Structural concrete corbel brackets supporting the cantilevered 360° control deck
  for (const [bx, bz] of [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]]) {
    scene._addBlock(shaft, 1.1, 2.2, 1.1, bx, 12.6, bz, scene.primaryStoneMat);
  }
  g.add(scene._registerLayer(shaft, 1.1, 'radar'));

  // Layer 2: Cantilevered 360° Armored Control Deck + clickable windows + interior ops deck
  const deck = new THREE.Group();
  const deckY = 12.9;
  scene._addBlock(deck, 11.4, 0.65, 11.4, 0, deckY, 0, scene.primaryStoneMat);
  // Perimeter steel catwalk & safety railing
  scene._addBlock(deck, 13.6, 0.24, 13.6, 0, deckY + 0.12, 0, scene.armorSteelMat);
  for (const s of [-1, 1]) {
    scene._addBlock(deck, 13.6, 0.08, 0.08, 0, deckY + 1.22, s * 6.72, scene.hazardYellowMat);
    scene._addBlock(deck, 0.08, 0.08, 13.6, s * 6.72, deckY + 1.22, 0, scene.hazardYellowMat);
  }
  // Clickable armored observation windows across front & sides of control deck
  for (const wx of [-3.4, 0, 3.4]) {
    scene._addOpenable(deck, {
      study: 'radar',
      kind: 'window',
      label: 'observation window',
      hingeX: wx - 1.45,
      hingeY: deckY + 0.45,
      hingeZ: 5.5,
      w: 2.9,
      h: 2.75,
      d: 0.1,
      leafOffsetX: 1.45,
      openAngle: -1.15,
      isOpen: false,
      isGlass: true,
      frameMat: scene.darkFrameMat,
      leafMat: scene.glassMat,
    });
  }
  // Control Deck Interior (Walk Inside spawns right here on floor 0!)
  buildMilitaryInterior(scene, deck, 10.6, 10.6, deckY + 0.3, 0, 0, 3.6, 'ops', 'radar');
  // Roof deck slab above control room
  scene._addBlock(deck, 12.2, 0.62, 12.2, 0, deckY + 3.9, 0, scene.primaryStoneMat);
  g.add(scene._registerLayer(deck, 2.2, 'radar'));

  // Layer 3: Rotating S-band Parabolic Radar Dish + Geodesic Radome + Comms Lattice
  const array = new THREE.Group();
  const topY = deckY + 4.22;
  buildRadarDishAssembly(scene, array, 0, topY, 0, 1.55);
  // Secondary fiberglass geodesic radome sphere
  const radome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 2), scene.radomeMat);
  radome.position.set(-3.8, topY + 1.4, -2.6);
  radome.castShadow = true;
  array.add(radome);
  // Comms mast + red aviation beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 4.8, 8), scene.armorSteelMat);
  mast.position.set(4.1, topY + 2.4, -3.2);
  array.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), scene.beaconRedMat);
  beacon.position.set(4.1, topY + 4.9, -3.2);
  array.add(beacon);

  g.add(scene._registerLayer(array, 3.3, 'radar'));
  return g;
}

// ==================== STUDY 03: HARDENED AIRCRAFT HANGAR ====================
export function buildHardenedHangar(scene) {
  ensureMilitaryMaterials(scene);
  const g = new THREE.Group();

  // Layer 0: Concrete tarmac apron + painted taxiway centerline + utility cabinets
  const base = new THREE.Group();
  scene._addBlock(base, 34, 0.42, 30, 0, 0.21, 1.5, scene.secondaryStoneMat);
  scene._addBlock(base, 26, 0.36, 22, 0, 0.56, -1.5, scene.primaryStoneMat);
  // Painted taxiway lead-in centerline
  for (let i = 0; i < 4; i++) {
    scene._addBlock(base, 0.32, 0.02, 2.2, 0, 0.44, 7.2 + i * 3.1, scene.hazardYellowMat, false, false);
  }
  // Exterior ground-power & fuel cabinets
  scene._addBlock(base, 1.8, 1.4, 1.2, -12.6, 1.12, 4.2, scene.oliveSteelMat);
  scene._addBlock(base, 1.8, 1.4, 1.2, 12.6, 1.12, 4.2, scene.oliveSteelMat);
  g.add(scene._registerLayer(base, 0, 'hangar'));

  // Layer 1: Ribbed double-arch reinforced concrete barrel vault + rear blast wall + maintenance bay interior
  const vault = new THREE.Group();
  const y0 = 0.74;
  const radius = 9.4;
  const length = 18.6;
  const cz = -2.2;

  // Main semi-cylindrical reinforced concrete shell
  const shellGeo = new THREE.CylinderGeometry(radius, radius, length, 32, 1, true, 0, Math.PI);
  const shellMesh = new THREE.Mesh(shellGeo, scene.primaryStoneMat);
  shellMesh.rotation.z = Math.PI * 0.5;
  shellMesh.rotation.y = Math.PI * 0.5;
  shellMesh.position.set(0, y0, cz);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  vault.add(shellMesh);

  // 8 Heavy external structural concrete arch ribs
  for (let r = 0; r < 8; r++) {
    const rz = cz - length * 0.48 + (r / 7) * (length * 0.96);
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.25, 0.36, 10, 32, Math.PI),
      scene.secondaryStoneMat
    );
    rib.position.set(0, y0, rz);
    rib.castShadow = true;
    rib.receiveShadow = true;
    vault.add(rib);
  }

  // Rear solid blast wall + exhaust baffle louvers
  scene._addBlock(vault, radius * 2, radius * 0.95, 1.2, 0, y0 + radius * 0.48, cz - length * 0.5, scene.primaryStoneMat);
  for (let l = -3; l <= 3; l++) {
    scene._addBlock(vault, 1.8, 0.16, 0.55, l * 2.1, y0 + 2.6, cz - length * 0.5 - 0.7, scene.armorSteelMat);
  }

  // Front concrete portal arch headwall + clickable twin massive armored hangar blast doors!
  const frontZ = cz + length * 0.5;
  scene._addBlock(vault, 4.6, 7.6, 1.1, -7.2, y0 + 3.8, frontZ, scene.primaryStoneMat);
  scene._addBlock(vault, 4.6, 7.6, 1.1, 7.2, y0 + 3.8, frontZ, scene.primaryStoneMat);
  scene._addBlock(vault, 11.4, 2.2, 1.1, 0, y0 + 7.4, frontZ, scene.primaryStoneMat);
  scene._addCollider('hangar', -10, -4.9, frontZ - 0.65, frontZ + 0.65, 0);
  scene._addCollider('hangar', 4.9, 10, frontZ - 0.65, frontZ + 0.65, 0);

  const leftHangarDoor = scene._addOpenable(vault, {
    study: 'hangar',
    kind: 'door',
    label: 'armored hangar door',
    hingeX: -4.85,
    hingeY: y0 + 0.04,
    hingeZ: frontZ + 0.42,
    w: 4.82,
    h: 6.2,
    d: 0.36,
    leafOffsetX: 2.41,
    openAngle: -1.42,
    isOpen: true,
    isGlass: false,
    frameMat: scene.darkFrameMat,
    leafMat: scene.armorSteelMat,
  });
  const rightHangarDoor = scene._addOpenable(vault, {
    study: 'hangar',
    kind: 'door',
    label: 'armored hangar door',
    hingeX: 4.85,
    hingeY: y0 + 0.04,
    hingeZ: frontZ + 0.42,
    w: 4.82,
    h: 6.2,
    d: 0.36,
    leafOffsetX: -2.41,
    openAngle: 1.42,
    isOpen: true,
    isGlass: false,
    frameMat: scene.darkFrameMat,
    leafMat: scene.armorSteelMat,
  });
  scene._addCollider('hangar', -4.9, 0, frontZ - 0.4, frontZ + 0.6, 0, leftHangarDoor);
  scene._addCollider('hangar', 0, 4.9, frontZ - 0.4, frontZ + 0.6, 0, rightHangarDoor);

  // Maintenance & Briefing Bay Interior!
  buildMilitaryInterior(scene, vault, 16.4, 16.0, y0, cz, 0, 6.2, 'hangar', 'hangar');
  g.add(scene._registerLayer(vault, 1.5, 'hangar'));

  return g;
}

// ==================== STUDY 04: COASTAL DEFENSE CASEMATE ====================
export function buildCoastalCasemate(scene) {
  ensureMilitaryMaterials(scene);
  const g = new THREE.Group();

  // Layer 0: Coastal marine water + dark sea-bed basin + stepped breakwater caissons
  const base = new THREE.Group();
  scene._addBlock(base, 44, 0.2, 36, 0, 0.35, 1.0, scene.darkFrameMat, false, true);
  const ocean = scene._createMirrorWater(new THREE.PlaneGeometry(43, 35), 0.72);
  ocean.position.set(0, 0.72, 1.0);
  base.add(ocean);

  // Stepped marine concrete seawall foundation rising out of the water
  scene._addBlock(base, 25, 1.4, 17.5, 0, 0.9, -2.0, scene.secondaryStoneMat);
  scene._addBlock(base, 21.5, 1.2, 14.5, 0, 1.9, -2.4, scene.primaryStoneMat);
  // Concrete breakwater pier walkway
  scene._addBlock(base, 3.6, 0.6, 11.0, 0, 1.12, 9.8, scene.primaryStoneMat);
  // Wave-breaking concrete caissons along seaward edge
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    scene._addBlock(base, 2.2, 1.2, 1.8, i * 3.8, 0.85, 7.2, scene.secondaryStoneMat);
  }
  g.add(scene._registerLayer(base, 0, 'casemate'));

  // Layer 1: 2.2m seaward casemate walls, clickable armored observation shutters & plotting deck
  const fort = new THREE.Group();
  const y0 = 2.5;
  const H = 4.2;
  const W = 18.4;
  const D = 10.6;
  const cz = -2.6;
  const frontZ = cz + D * 0.5;

  scene._addBlock(fort, W, H, 1.4, 0, y0 + H * 0.5, cz - D * 0.5, scene.primaryStoneMat);
  scene._addBlock(fort, 1.4, H, D, -W * 0.5, y0 + H * 0.5, cz, scene.primaryStoneMat);
  scene._addBlock(fort, 1.4, H, D, W * 0.5, y0 + H * 0.5, cz, scene.primaryStoneMat);
  // Heavy seaward lower parapet + overhanging header
  scene._addBlock(fort, W, 1.45, 1.5, 0, y0 + 0.72, frontZ, scene.primaryStoneMat);
  scene._addBlock(fort, W, 1.05, 1.5, 0, y0 + H - 0.52, frontZ, scene.primaryStoneMat);
  for (const px of [-6.0, -2.0, 2.0, 6.0]) {
    scene._addBlock(fort, 0.9, H, 1.55, px, y0 + H * 0.5, frontZ, scene.primaryStoneMat);
  }
  scene._addCollider('casemate', -W * 0.5, W * 0.5, frontZ - 0.7, frontZ + 0.7, 0);

  // 3 clickable armored seaward observation shutters
  for (const sx of [-4.0, 0, 4.0]) {
    scene._addOpenable(fort, {
      study: 'casemate',
      kind: 'window',
      label: 'seaward armor shutter',
      hingeX: sx - 1.48,
      hingeY: y0 + 1.48,
      hingeZ: frontZ + 0.58,
      w: 2.96,
      h: 1.62,
      d: 0.16,
      leafOffsetX: 1.48,
      openAngle: -1.45,
      isOpen: true,
      isGlass: true,
      frameMat: scene.armorSteelMat,
      leafMat: scene.glassMat,
    });
  }

  // Fire-Control & Hydrographic Plotting Room interior!
  buildMilitaryInterior(scene, fort, W - 2.2, D - 2.2, y0, cz, 0, H, 'casemate', 'casemate');
  g.add(scene._registerLayer(fort, 1.3, 'casemate'));

  // Layer 2: Cantilevered aerial-shield visor roof + optical rangefinder cupola
  const roof = new THREE.Group();
  scene._addBlock(roof, W + 4.2, 1.05, D + 4.4, 0, y0 + H + 0.52, cz + 0.8, scene.primaryStoneMat);
  // Armored optical rangefinder cupola
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 1.65, 20), scene.armorSteelMat);
  cupola.position.set(0, y0 + H + 1.85, cz + 0.4);
  cupola.castShadow = true;
  roof.add(cupola);
  // Rotating rangefinder optical bar
  const optHead = new THREE.Group();
  optHead.position.set(0, y0 + H + 2.45, cz + 0.4);
  scene._addBlock(optHead, 3.8, 0.38, 0.45, 0, 0, 0, scene.oliveSteelMat);
  roof.add(optHead);
  scene.radarDishes.push(optHead);

  g.add(scene._registerLayer(roof, 2.6, 'casemate'));
  return g;
}

// ==================== CUSTOM MILITARY BLUEPRINT BUILDER ====================
export function buildCustomMilitaryStructure(scene, bp) {
  ensureMilitaryMaterials(scene);
  const g = scene.customGroup;
  const W = Math.max(12, Math.min(26, bp.width || 18));
  const D = Math.max(10, Math.min(20, bp.depth || 13));
  const stories = Math.max(1, Math.min(5, Math.round(bp.stories || 1)));

  // Layer 0: Base concrete plinth + optional realistic water/moat + optional helipad
  const base = new THREE.Group();
  scene._addBlock(base, W + 12, 0.42, D + 12, 0, 0.21, 0, scene.secondaryStoneMat);
  scene._addBlock(base, W + 7, 0.48, D + 7, 0, 0.66, -1.0, scene.primaryStoneMat);

  if (bp.waterStyle === 'moat' || bp.waterStyle === 'pool' || bp.waterStyle === 'circular') {
    const pw = W + 10;
    const pd = bp.waterStyle === 'moat' ? D + 10 : D * 0.62;
    const pz = bp.waterStyle === 'moat' ? 0 : D * 0.48;
    scene._addBlock(base, pw + 0.4, 0.14, pd + 0.4, 0, 0.48, pz, scene.darkFrameMat, false, true);
    const wMesh = scene._createMirrorWater(new THREE.PlaneGeometry(pw, pd), 0.72);
    wMesh.position.set(0, 0.72, pz);
    base.add(wMesh);
    scene.customWaterMeshes.push(wMesh);
  }
  if (bp.hasHelipad) {
    buildHelipad(scene, base, W * 0.5 + 4.8, 0.48, 3.2, 4.0);
  }
  if (bp.hasBlastWall || bp.hasGates) {
    const wallZ = D * 0.5 + 4.6;
    scene._addBlock(base, W * 0.45, 2.2, 0.55, -(W * 0.28 + 2.4), 1.5, wallZ, scene.primaryStoneMat);
    scene._addBlock(base, W * 0.45, 2.2, 0.55, W * 0.28 + 2.4, 1.5, wallZ, scene.primaryStoneMat);
    // Clickable armored perimeter checkpoint gates!
    scene._addOpenable(base, {
      study: 'custom',
      kind: 'door',
      label: 'perimeter security gate',
      hingeX: -2.2,
      hingeY: 0.46,
      hingeZ: wallZ,
      w: 2.15,
      h: 2.1,
      d: 0.16,
      leafOffsetX: 1.08,
      openAngle: -1.38,
      isOpen: true,
      isGlass: false,
      frameMat: scene.darkFrameMat,
      leafMat: scene.armorSteelMat,
    });
    scene._addOpenable(base, {
      study: 'custom',
      kind: 'door',
      label: 'perimeter security gate',
      hingeX: 2.2,
      hingeY: 0.46,
      hingeZ: wallZ,
      w: 2.15,
      h: 2.1,
      d: 0.16,
      leafOffsetX: -1.08,
      openAngle: 1.38,
      isOpen: true,
      isGlass: false,
      frameMat: scene.darkFrameMat,
      leafMat: scene.armorSteelMat,
    });
  }
  g.add(scene._registerLayer(base, 0, 'custom'));

  // Layer 1: Multi-level fortified structure + clickable blast doors/shutters + tactical interior
  const body = new THREE.Group();
  const floorH = bp.form === 'hangar' ? 5.6 : 4.1;
  const cz = -1.6;
  const frontZ = cz + D * 0.5;
  let topY = 0.9;

  for (let s = 0; s < stories; s++) {
    const y0 = 0.9 + s * floorH;
    const sw = W * (s === 0 ? 1 : 0.88);
    const sd = D * (s === 0 ? 1 : 0.88);
    const sfz = cz + sd * 0.5;

    scene._addBlock(body, sw, floorH, 1.05, 0, y0 + floorH * 0.5, cz - sd * 0.5, scene.primaryStoneMat);
    scene._addBlock(body, 1.05, floorH, sd, -sw * 0.5, y0 + floorH * 0.5, cz, scene.primaryStoneMat);
    scene._addBlock(body, 1.05, floorH, sd, sw * 0.5, y0 + floorH * 0.5, cz, scene.primaryStoneMat);
    scene._addBlock(body, sw, 0.95, 1.05, 0, y0 + floorH - 0.48, sfz, scene.primaryStoneMat);

    const wingW = Math.max(2.0, (sw - 4.0) * 0.5);
    scene._addBlock(body, wingW, 1.35, 1.05, -(2.0 + wingW * 0.5), y0 + 0.68, sfz, scene.primaryStoneMat);
    scene._addBlock(body, wingW, 1.35, 1.05, 2.0 + wingW * 0.5, y0 + 0.68, sfz, scene.primaryStoneMat);
    scene._addCollider('custom', -sw * 0.5, -1.9, sfz - 0.55, sfz + 0.55, s);
    scene._addCollider('custom', 1.9, sw * 0.5, sfz - 0.55, sfz + 0.55, s);

    // Clickable observation shutters on left & right wings
    for (const sx of [-(2.0 + wingW * 0.5), 2.0 + wingW * 0.5]) {
      const hl = sx < 0;
      const winW = Math.max(1.4, wingW - 0.9);
      scene._addOpenable(body, {
        study: 'custom',
        kind: 'window',
        label: 'armored observation shutter',
        hingeX: hl ? sx - winW * 0.5 : sx + winW * 0.5,
        hingeY: y0 + 1.36,
        hingeZ: sfz + 0.32,
        w: winW,
        h: floorH - 2.35,
        d: 0.12,
        leafOffsetX: hl ? winW * 0.5 : -winW * 0.5,
        openAngle: hl ? -1.35 : 1.35,
        isOpen: s === 0,
        isGlass: true,
        frameMat: scene.armorSteelMat,
        leafMat: scene.glassMat,
      });
    }

    if (s === 0) {
      const door = scene._addOpenable(body, {
        study: 'custom',
        kind: 'door',
        label: 'armored blast door',
        hingeX: -1.75,
        hingeY: y0 + 0.04,
        hingeZ: sfz + 0.32,
        w: 3.5,
        h: Math.min(3.3, floorH - 1.0),
        d: 0.22,
        leafOffsetX: 1.75,
        openAngle: -1.35,
        isOpen: true,
        isGlass: false,
        frameMat: scene.darkFrameMat,
        leafMat: scene.armorSteelMat,
      });
      scene._addCollider('custom', -1.85, 1.85, sfz - 0.35, sfz + 0.5, 0, door);
    }

    const milKind = bp.form === 'hangar' ? 'hangar' : bp.form === 'casemate' ? 'casemate' : 'ops';
    buildMilitaryInterior(scene, body, sw - 1.6, sd - 1.6, y0, cz, s, floorH, milKind, 'custom');
    topY = y0 + floorH;
  }
  g.add(scene._registerLayer(body, 1.3, 'custom'));

  // Layer 2: Roof slab / barrel vault + optional radar dish, radome, vent stacks & watch turrets
  const roof = new THREE.Group();
  if (bp.roofStyle === 'vault' || bp.form === 'hangar') {
    const r = W * 0.5;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, D + 0.6, 28, 1, true, 0, Math.PI),
      scene.primaryStoneMat
    );
    arch.rotation.z = Math.PI * 0.5;
    arch.rotation.y = Math.PI * 0.5;
    arch.position.set(0, topY - 0.2, cz);
    arch.castShadow = true;
    roof.add(arch);
  } else {
    scene._addBlock(roof, W + 2.8, 0.85, D + 2.6, 0, topY + 0.42, cz + 0.2, scene.primaryStoneMat);
  }
  if (bp.hasRadarDish) {
    buildRadarDishAssembly(scene, roof, 2.8, topY + 0.85, cz - 1.0, 1.15);
  }
  if (bp.hasVentStacks) {
    for (const vx of [-4.2, -2.2]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.5, 12), scene.armorSteelMat);
      st.position.set(vx, topY + 1.55, cz - 1.6);
      st.castShadow = true;
      roof.add(st);
    }
  }
  if (bp.hasTurrets) {
    for (const sx of [-W * 0.44, W * 0.44]) {
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 2.4, 14), scene.armorSteelMat);
      tur.position.set(sx, topY + 1.5, frontZ - 1.2);
      tur.castShadow = true;
      roof.add(tur);
    }
  }
  g.add(scene._registerLayer(roof, 2.5, 'custom'));
}
