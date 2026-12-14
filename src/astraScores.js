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
    accentMetal: '#7a5f42', // warm bronze / oak
    glassTint: '#b8c7d4',
    water: '#7a8a92',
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
    accentMetal: '#5a4a3a', // weathered cedar
    glassTint: '#9fb2c2',
    water: '#5d6b75',
    interiorGlow: '#ffd8a0',
    sunColor: '#fff2de',
    hemiSky: '#eef3f8',
    hemiGround: '#7f848a',
  },
  quartzite: {
    id: 'quartzite',
    name: 'Vals Quartzite',
    uiTheme: 'dark',
    skyTop: '#161b22',
    skyHorizon: '#2a3038',
    ground: '#1d2126',
    fog: '#21262d',
    primaryStone: '#3c4249',
    secondaryStone: '#2c3137',
    accentMetal: '#b59268', // brushed brass
    glassTint: '#4f6270',
    water: '#182026',
    interiorGlow: '#ffcb85',
    sunColor: '#ffdcb0',
    hemiSky: '#637080',
    hemiGround: '#1a1d21',
  },
};

export const DEFAULT_SPEC = {
  title: 'Study 01 — Reflecting Water Pavilion',
  architectNote:
    'A low cantilevered concrete roof floats above a shallow reflecting basin; 36 vertical timber louvers rotate to modulate raking afternoon light.',
  typology: 'pavilion', // 'pavilion' | 'gallery' | 'cloister'
  material: 'travertine', // 'travertine' | 'concrete' | 'quartzite'
  sunHour: 15.6, // 6.0 to 20.0
  sunAzimuth: 38, // degrees
  bayCount: 10, // 6 to 16
  roofCantilever: 1.0, // 0.6 to 1.45
  elevationHeight: 1.0, // 0.75 to 1.35
  louverAngle: 24, // base degrees 0..85
  louverWave: 0.75, // kinetic amplitude 0..1.5
  oculusScale: 1.0, // 0.5 to 1.4
  interiorLight: 0.55, // 0..1
};

export const ARCHITECTURAL_STUDIES = [
  {
    id: 'pavilion',
    label: 'Water Pavilion',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 01 — Reflecting Water Pavilion',
      architectNote:
        'A low cantilevered travertine roof floats above a shallow reflecting basin; vertical bronze louvers rotate to slice raking afternoon light.',
      typology: 'pavilion',
      material: 'travertine',
      sunHour: 15.6,
      sunAzimuth: 38,
      bayCount: 10,
      roofCantilever: 1.05,
      elevationHeight: 1.0,
      louverAngle: 24,
      louverWave: 0.75,
      oculusScale: 1.0,
      interiorLight: 0.45,
    },
  },
  {
    id: 'gallery',
    label: 'Cantilever Gallery',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 02 — Cantilevered Concrete Gallery',
      architectNote:
        'Three offset board-formed concrete volumes project in opposing cantilevers above a stepped plinth, linked by an exterior monolithic stair.',
      typology: 'gallery',
      material: 'concrete',
      sunHour: 16.4,
      sunAzimuth: 58,
      bayCount: 12,
      roofCantilever: 1.25,
      elevationHeight: 1.12,
      louverAngle: 35,
      louverWave: 0.85,
      oculusScale: 0.9,
      interiorLight: 0.65,
    },
  },
  {
    id: 'cloister',
    label: 'Courtyard Cloister',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 03 — Vals Quartzite Cloister',
      architectNote:
        'A four-sided peristyle arcade frames a still dark-water court; warm gallery light spills through recessed clerestory bays at dusk.',
      typology: 'cloister',
      material: 'quartzite',
      sunHour: 17.8,
      sunAzimuth: 72,
      bayCount: 10,
      roofCantilever: 0.95,
      elevationHeight: 1.05,
      louverAngle: 18,
      louverWave: 0.65,
      oculusScale: 1.15,
      interiorLight: 0.9,
    },
  },
];

// Minimalist acoustic soundscapes (ambient architectural piano/cello/chimes — not EDM)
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
