export const MATERIALS = {
  travertine: {
    id: 'travertine',
    name: 'Roman Travertine',
    uiTheme: 'light',
    skyTop: '#d7dce2',
    skyHorizon: '#ece7df',
    ground: '#e3ddd3',
    fog: '#e6e1d8',
    primaryStone: '#dcd3c4',
    secondaryStone: '#c8beae',
    accentMetal: '#7a5f42',
    glassTint: '#b8c7d4',
    waterDeep: '#4a5c66',
    waterShallow: '#8aa0aa',
    interiorGlow: '#ffdfb0',
    sunColor: '#fff5e4',
    hemiSky: '#f4f7fb',
    hemiGround: '#a89f91',
  },
  concrete: {
    id: 'concrete',
    name: 'Board Concrete',
    uiTheme: 'light',
    skyTop: '#c4ccd4',
    skyHorizon: '#dfe2e5',
    ground: '#d3d6d9',
    fog: '#d8dbde',
    primaryStone: '#9ea3a8',
    secondaryStone: '#7e848a',
    accentMetal: '#5a4a3a',
    glassTint: '#9fb2c2',
    waterDeep: '#3d4c56',
    waterShallow: '#71828e',
    interiorGlow: '#ffd8a0',
    sunColor: '#fff2de',
    hemiSky: '#eef3f8',
    hemiGround: '#7f848a',
  },
  quartzite: {
    id: 'quartzite',
    name: 'Vals Quartzite',
    uiTheme: 'dark',
    skyTop: '#141920',
    skyHorizon: '#262c35',
    ground: '#1a1e24',
    fog: '#1e232a',
    primaryStone: '#3c4249',
    secondaryStone: '#2c3137',
    accentMetal: '#b89468',
    glassTint: '#4f6270',
    waterDeep: '#10161c',
    waterShallow: '#2b3842',
    interiorGlow: '#ffcb85',
    sunColor: '#ffdcb0',
    hemiSky: '#637080',
    hemiGround: '#1a1d21',
  },
};

export const DEFAULT_SPEC = {
  title: 'FORT-01 — Reinforced Command Bunker',
  architectNote:
    'Battered 1.85 m reinforced-concrete blast walls deflect overpressure; recessed observation embrasures and twin armored blast doors guard the central tactical operations room.',
  typology: 'bunker', // 'bunker' | 'radar' | 'hangar' | 'casemate'
  material: 'concrete', // 'concrete' | 'travertine' | 'quartzite'
  sunHour: 15.2,
  sunAzimuth: 42,
  bayCount: 10,
  roofCantilever: 1.04,
  elevationHeight: 1.0,
  louverAngle: 22,
  louverWave: 0.7,
  oculusScale: 1.0,
  interiorLight: 0.55,
  research: {
    designation: 'FORT-01 // C3I-BUNKER',
    classification: 'Hardened Command & Control',
    concreteGrade: 'C50/60 Fiber-Reinforced (8,500 psi)',
    wallThickness: '1.85 m sloped + 2.4 m roof slab',
    blastRating: '350 kPa peak overpressure',
    footprint: '22.4 m × 14.8 m (331 m²)',
    elevation: '6.4 m above grade',
    interiorZones: ['Airlock Vestibule', 'Tactical Map Table', 'Comms & Sensor Consoles', 'NBC Filtration Core'],
    researchNotes:
      '45° chamfered parapet reduces Mach-stem pressure reflection; dual-stage blast valves protect roof intake stacks.',
  },
};

export const ARCHITECTURAL_STUDIES = [
  {
    id: 'bunker',
    label: 'Command Bunker',
    spec: {
      ...DEFAULT_SPEC,
    },
  },
  {
    id: 'radar',
    label: 'Radar Tower',
    spec: {
      ...DEFAULT_SPEC,
      title: 'FORT-02 — Early-Warning Radar Tower',
      architectNote:
        'Tapered monolithic concrete core supporting a cantilevered 360° observation deck, steel communications lattice, and rotating S-band parabolic array.',
      typology: 'radar',
      material: 'quartzite',
      sunHour: 16.6,
      sunAzimuth: 54,
      roofCantilever: 1.08,
      elevationHeight: 1.1,
      louverAngle: 32,
      louverWave: 0.85,
      oculusScale: 1.0,
      interiorLight: 0.8,
      research: {
        designation: 'FORT-02 // EW-RADAR',
        classification: 'Surveillance & Air-Defense Node',
        concreteGrade: 'C45/55 Slip-Formed Core (7,200 psi)',
        wallThickness: '0.95 m core · 140 mm armor glazing',
        blastRating: '180 kPa + EMP Faraday mesh',
        footprint: '14.0 m × 14.0 m (196 m²)',
        elevation: '21.8 m to radome apex',
        interiorZones: ['Ground Equipment Vault', 'Elevator Core', '360° Control Deck', 'Antenna Pedestal'],
        researchNotes:
          'Cantilevered 15° inward-sloped glazing eliminates upward thermal & optical glare while maintaining full horizon sightlines.',
      },
    },
  },
  {
    id: 'hangar',
    label: 'Hardened Hangar',
    spec: {
      ...DEFAULT_SPEC,
      title: 'FORT-03 — Hardened Aircraft Shelter',
      architectNote:
        'Ribbed reinforced-concrete barrel vault with twin clickable armored blast doors, exhaust deflection baffles, and an overhead maintenance gantry inside.',
      typology: 'hangar',
      material: 'concrete',
      sunHour: 14.4,
      sunAzimuth: 36,
      roofCantilever: 1.0,
      elevationHeight: 1.05,
      louverAngle: 18,
      louverWave: 0.55,
      oculusScale: 1.0,
      interiorLight: 0.6,
      research: {
        designation: 'FORT-03 // HAS-GEN3',
        classification: 'Hardened Aircraft Shelter (NATO-class)',
        concreteGrade: 'C60/75 Double-Arch + Steel Liner',
        wallThickness: '1.25 m arch rib · 0.45 m blast doors',
        blastRating: '500 kPa direct-adjacent detonation',
        footprint: '24.6 m × 20.0 m (492 m²)',
        elevation: '10.2 m clear arch crown',
        interiorZones: ['Apron Taxiway', 'Armored Doorway', 'Main Aircraft Bay', 'Overhead Gantry & Briefing Zone'],
        researchNotes:
          'Semi-cylindrical arch transfers vertical blast loads into continuous strip footings; rear exhaust ports vent jet-blast safely.',
      },
    },
  },
  {
    id: 'casemate',
    label: 'Coastal Casemate',
    spec: {
      ...DEFAULT_SPEC,
      title: 'FORT-04 — Coastal Defense Casemate',
      architectNote:
        'Stepped marine-concrete fortification anchored above reflective coastal waters, featuring armored observation shutters, breakwater caissons, and a fire-control plotting deck.',
      typology: 'casemate',
      material: 'travertine',
      sunHour: 16.2,
      sunAzimuth: 62,
      roofCantilever: 1.06,
      elevationHeight: 1.0,
      louverAngle: 26,
      louverWave: 0.75,
      oculusScale: 1.0,
      interiorLight: 0.65,
      research: {
        designation: 'FORT-04 // COAST-CAS',
        classification: 'Littoral Artillery & Rangefinder Battery',
        concreteGrade: 'C50/60 Marine Sulfate-Resistant',
        wallThickness: '2.20 m seaward face · 1.60 m roof',
        blastRating: '420 kPa + 6.5 m storm-surge load',
        footprint: '26.0 m × 18.0 m (468 m²)',
        elevation: '8.9 m above mean sea level',
        interiorZones: ['Seaward Embrasure Deck', 'Rangefinder Cupola', 'Tactical Plotting Room', 'Ammunition Hoist'],
        researchNotes:
          'Stepped seawall dissipates wave run-up energy while overhanging concrete visor shields embrasures from aerial spotting.',
      },
    },
  },
];

export const SOUNDSCAPES = [
  {
    id: 'stillness',
    title: 'Stillness (Piano & Harmonics)',
    bpm: 74,
    duration: 64,
    cues: [
      {
        time: 0,
        label: 'Morning Plinth',
        sunHour: 10.2,
        louverAngle: 15,
        louverWave: 0.45,
        note: 'High morning light casts crisp vertical bay shadows across the basin.',
      },
      {
        time: 21,
        label: 'Afternoon Rake',
        sunHour: 15.8,
        louverAngle: 42,
        louverWave: 0.9,
        note: 'Louvers open as warm chords sweep long shadows through the colonnade.',
      },
      {
        time: 42,
        label: 'Dusk Reflection',
        sunHour: 17.6,
        louverAngle: 62,
        louverWave: 0.65,
        note: 'Low golden light meets warm recessed interior gallery illumination.',
      },
    ],
  },
  {
    id: 'resonance',
    title: 'Resonance (Cello & Stone)',
    bpm: 64,
    duration: 64,
    cues: [
      {
        time: 0,
        label: 'Monolith Breath',
        sunHour: 14.5,
        louverAngle: 20,
        louverWave: 0.55,
        note: 'Slow harmonic drones gently articulate the cantilevered roof span.',
      },
      {
        time: 32,
        label: 'Clerestory Glow',
        sunHour: 17.4,
        louverAngle: 54,
        louverWave: 0.95,
        note: 'Dusk deepens the concrete shadow while interior light warms the pool.',
      },
    ],
  },
];

// Generative local architectural brief interpreter — constructs a custom 3D blueprint for any prompt
export function interpretBriefLocally(brief) {
  const raw = (brief || '').trim();
  const b = raw.toLowerCase();

  let hash = 0;
  for (let i = 0; i < b.length; i++) hash = (hash * 31 + b.charCodeAt(i)) | 0;
  const rand = (n) => (Math.abs(hash >> n) % 100) / 100;

  let material = 'concrete';
  if (/dusk|night|dark|slate|vals|quartz|obsidian|stealth|black|basalt|radar|underground/.test(b)) {
    material = 'quartzite';
  } else if (/sand|desert|coastal|limestone|travertine|stone|fort|historic|mediterranean/.test(b)) {
    material = 'travertine';
  }

  let sunHour = 15.2;
  if (/dawn|sunrise|early|morning/.test(b)) sunHour = 7.4;
  else if (/noon|midday|high sun|bright/.test(b)) sunHour = 12.6;
  else if (/golden|sunset|late|raking/.test(b)) sunHour = 17.3;
  else if (/dusk|twilight|evening|night|dark/.test(b)) sunHour = 18.2;

  let form = 'bunker';
  if (/hangar|airfield|aircraft|shelter|jet|drone|bay|depot|garage/.test(b)) form = 'hangar';
  else if (/radar|watchtower|control tower|comms|antenna|observation tower|lookout|tower/.test(b)) form = 'radar';
  else if (/casemate|coastal|naval|harbor|dock|drydock|sea|pillbox|battery/.test(b)) form = 'casemate';
  else if (/bunker|command|outpost|base|barracks|checkpoint|silo|hq|headquarters|fort|fortress|military/.test(b)) form = 'bunker';
  else if (/castle|citadel|keep/.test(b)) form = 'castle';
  else if (/apartment|building|office|hotel|loft/.test(b)) form = 'apartment';
  else if (/house|villa|cabin|residence/.test(b)) form = 'house';
  else if (/bridge|viaduct|crossing/.test(b)) form = 'bridge';
  else if (/dome|rotunda|radome/.test(b)) form = 'rotunda';

  let roofStyle = form === 'hangar' ? 'vault' : form === 'house' ? 'gable' : 'flat';
  if (/dome|radome|cupola/.test(b)) roofStyle = 'dome';
  else if (/vault|barrel|arch|curved|hangar|shelter/.test(b)) roofStyle = 'vault';
  else if (/gable|pitched/.test(b)) roofStyle = 'gable';
  else if (/stepped|tiered/.test(b)) roofStyle = 'stepped';

  let waterStyle = form === 'casemate' ? 'moat' : 'none';
  if (/no water|dry|desert/.test(b)) waterStyle = 'none';
  else if (/moat|island|surrounded|lake|river|canal|ocean|coastal|naval|sea|harbor|dock|drydock/.test(b)) waterStyle = 'moat';
  else if (/round pool|circular|fountain/.test(b)) waterStyle = 'circular';
  else if (/pool|water|pond|basin/.test(b)) waterStyle = 'pool';

  // Distinct interior decor theme per structure
  let interiorTheme = 'ops';
  if (form === 'hangar') interiorTheme = 'hangar';
  else if (form === 'radar') interiorTheme = 'radar';
  else if (form === 'casemate') interiorTheme = 'casemate';
  else if (form === 'bunker') interiorTheme = 'ops';
  else if (form === 'castle') interiorTheme = 'castle';
  else if (form === 'apartment') interiorTheme = 'apartment';
  else if (form === 'house') interiorTheme = 'house';

  const hasBalcony = /balcony|catwalk|deck|platform|observation/.test(b);
  const hasFlowers = /flower|flowers|garden|planter/.test(b);
  const hasAwning = /awning|canopy/.test(b);
  const hasRadarDish = form === 'radar' || /radar|dish|antenna|comms|satellite|radio|sensor/.test(b);
  const hasHelipad = /helipad|helicopter|landing pad|vtol/.test(b);
  const hasBlastWall = form === 'bunker' || form === 'casemate' || /blast|perimeter|wall|barrier|hesco|fortified|checkpoint|gate|gates/.test(b);
  const hasVentStacks = form === 'bunker' || form === 'casemate' || /vent|nbc|filtration|underground|bunker/.test(b);

  let stories = form === 'apartment' ? 3 : form === 'house' && /mansion|villa|estate|manor|two|double|big|large/.test(b) ? 2 : 1;
  const numMatch = b.match(/(\d+)\s*(story|stories|floor|floors|level|levels|tier|tiers)/);
  if (numMatch) {
    stories = Math.max(1, Math.min(14, parseInt(numMatch[1], 10)));
  } else if (form === 'tower') {
    stories = 8 + Math.floor(rand(2) * 5);
  } else if (form === 'ziggurat') {
    stories = 5 + Math.floor(rand(3) * 3);
  } else if (/multi|stacked|two|double|gallery|museum|library/.test(b)) {
    stories = 2;
  }
  if (hasBalcony && stories < 2) stories = 2;

  const twistDeg = /twist|spiral|helix|rotate|swirl/.test(b) ? 10 + Math.floor(rand(4) * 8) : 0;
  const colMatch = b.match(/(\d+)\s*(column|columns|pillar|pillars|arch|arches)/);
  const columnCount = colMatch
    ? Math.max(2, Math.min(14, parseInt(colMatch[1], 10)))
    : /column|pillar|temple|colonade|colonnade|greek|roman|classical|arch/.test(b)
      ? 8
      : 6;

  const width = /wide|long|grand|monumental|hall|bridge|mansion|estate|castle/.test(b)
    ? 22
    : /small|tiny|intimate|tea|cabin|cottage/.test(b)
      ? 12
      : 16 + Math.round(rand(1) * 4);
  const depth = /deep|square|courtyard|rotunda|dome|castle/.test(b) ? 15 : 11 + Math.round(rand(5) * 3);

  const hasGates = /gate|gates|fence|fenced|walled|perimeter|driveway|iron gate|entrance gate|portcullis|estate|manor|castle/.test(b);
  const hasChimney = /chimney|fireplace|hearth/.test(b) || (form === 'house' && !/modern|minimalist/.test(b));
  const finalBalcony = hasBalcony || form === 'apartment' || (form === 'house' && stories >= 2);
  const hasTrees = /tree|trees|garden|cypress|forest|park|plants|greenery|hedge|hedges|yard|lawn|villa|estate/.test(b) || (form === 'house' && hasGates);
  const hasFountain = /fountain/.test(b);
  const hasTurrets = form === 'castle' || /turret|turrets|battlement|fortress/.test(b);

  const blueprint = {
    form,
    roofStyle,
    waterStyle,
    interiorTheme,
    stories,
    width,
    depth,
    columnCount,
    twistDeg,
    hasGates,
    hasChimney,
    hasBalcony: finalBalcony,
    hasFlowers,
    hasAwning,
    hasTrees,
    hasFountain,
    hasTurrets,
    hasRadarDish,
    hasHelipad,
    hasBlastWall,
    hasVentStacks,
    hasArches: /arch|arches|arcade|bridge/.test(b),
    hasSpire: /spire|mast|antenna|tower/.test(b),
    hasStairs: /stair|steps|ramp|entrance/.test(b),
    hasBridge: /bridge|walkway|pier|crossing|moat|dock/.test(b),
    hasCurveWall: /curve|curved|vault|shell|radome/.test(b),
    hasLouvers: /louver|baffle|vent|slat|blast shutter/.test(b),
    hasGlassAtrium: /glass|observation|control|deck|watchtower/.test(b),
  };

  const builtTags = [
    `${stories > 1 ? `${stories}-level ` : ''}${form}`,
    roofStyle !== 'flat' ? `${roofStyle} roof` : null,
    hasRadarDish ? 'rotating radar array' : null,
    hasHelipad ? 'marked helipad' : null,
    hasBlastWall ? 'perimeter blast walls' : null,
    hasVentStacks ? 'NBC vent stacks' : null,
    hasGates ? 'armored perimeter gates' : null,
    hasTurrets ? 'watch turrets' : null,
    finalBalcony ? 'observation catwalk' : null,
    waterStyle !== 'none' ? `${waterStyle} water` : null,
  ].filter(Boolean);

  const cleanTitle = raw
    ? raw.slice(0, 52).replace(/^\w/, (c) => c.toUpperCase())
    : 'Custom Fortification Study';

  const wallThick = form === 'casemate' ? '2.20 m marine' : form === 'bunker' ? '1.85 m sloped' : form === 'hangar' ? '1.25 m arch' : '0.95 m core';
  const blastKpa = form === 'hangar' ? '500 kPa' : form === 'casemate' ? '420 kPa' : form === 'bunker' ? '350 kPa' : '220 kPa';
  const research = {
    designation: `CUSTOM // ${form.toUpperCase()}-${String(Math.abs(hash) % 90 + 10)}`,
    classification: `Custom ${form.charAt(0).toUpperCase() + form.slice(1)} Prototype`,
    concreteGrade: material === 'quartzite' ? 'C55/67 Basalt-Aggregate (9,100 psi)' : 'C50/60 Fiber-Reinforced (8,500 psi)',
    wallThickness: wallThick,
    blastRating: `${blastKpa} peak overpressure`,
    footprint: `${width.toFixed(1)} m × ${depth.toFixed(1)} m (${Math.round(width * depth)} m²)`,
    elevation: `${(stories * 3.8 + (hasRadarDish ? 4.5 : 1.4)).toFixed(1)} m above grade`,
    interiorZones:
      interiorTheme === 'hangar'
        ? ['Blast Doorway', 'Main Maintenance Bay', 'Overhead Gantry', 'Briefing Table']
        : interiorTheme === 'radar'
        ? ['Equipment Core', 'Sensor Consoles', '360° Observation Deck']
        : ['Armored Entry', 'Tactical Map Table', 'Operations Consoles', 'Utility Core'],
    researchNotes: `Synthesized ${builtTags.join(', ')} with interactive blast doors/shutters and real-time section-cut analysis.`,
  };

  return {
    title: cleanTitle,
    architectNote: builtTags.join(' · '),
    typology: 'custom',
    blueprint,
    research,
    material,
    sunHour,
    sunAzimuth: 18 + Math.round(rand(6) * 38),
    roofCantilever: /deep|dramatic|wide|cantilever|overhang/.test(b) ? 1.24 : 1.04,
    elevationHeight: /tall|soaring|cathedral|monumental/.test(b) ? 1.15 : 1.0,
    louverAngle: /closed|shaded/.test(b) ? 60 : /open|airy/.test(b) ? 12 : 26,
    louverWave: 0.75,
    oculusScale: /oculus|skylight|dome|pantheon/.test(b) ? 1.25 : 1.0,
    interiorLight: material === 'quartzite' || sunHour > 16.8 ? 0.92 : 0.62,
  };
}
