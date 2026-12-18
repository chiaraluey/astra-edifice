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
  title: 'Study 01 — Reflecting Water Pavilion',
  architectNote:
    'A low cantilevered travertine roof floats above a shallow reflecting basin; vertical bronze louvers rotate to slice raking afternoon light.',
  typology: 'pavilion', // 'pavilion' | 'gallery' | 'cloister' | 'belvedere'
  material: 'travertine', // 'travertine' | 'concrete' | 'quartzite'
  sunHour: 15.6,
  sunAzimuth: 38,
  bayCount: 10,
  roofCantilever: 1.05,
  elevationHeight: 1.0,
  louverAngle: 24,
  louverWave: 0.75,
  oculusScale: 1.0,
  interiorLight: 0.45,
};

export const ARCHITECTURAL_STUDIES = [
  {
    id: 'pavilion',
    label: 'Pavilion',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 01 — Reflecting Water Pavilion',
      architectNote:
        'A low cantilevered travertine roof floats above a shallow reflecting basin; vertical bronze louvers rotate to slice raking afternoon light.',
      typology: 'pavilion',
      material: 'travertine',
      sunHour: 15.6,
      sunAzimuth: 38,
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
    label: 'Gallery',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 02 — Cantilevered Concrete Gallery',
      architectNote:
        'Three offset board-formed concrete volumes project in opposing cantilevers above a stepped plinth, linked by an exterior monolithic stair.',
      typology: 'gallery',
      material: 'concrete',
      sunHour: 16.3,
      sunAzimuth: 58,
      roofCantilever: 1.24,
      elevationHeight: 1.12,
      louverAngle: 34,
      louverWave: 0.85,
      oculusScale: 0.9,
      interiorLight: 0.65,
    },
  },
  {
    id: 'cloister',
    label: 'Cloister',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 03 — Vals Quartzite Cloister',
      architectNote:
        'A four-sided peristyle arcade frames a still dark-water court; warm gallery light spills through recessed clerestory bays at dusk.',
      typology: 'cloister',
      material: 'quartzite',
      sunHour: 17.6,
      sunAzimuth: 72,
      roofCantilever: 0.95,
      elevationHeight: 1.05,
      louverAngle: 18,
      louverWave: 0.65,
      oculusScale: 1.15,
      interiorLight: 0.9,
    },
  },
  {
    id: 'belvedere',
    label: 'Belvedere',
    spec: {
      ...DEFAULT_SPEC,
      title: 'Study 04 — Helical Concrete Belvedere',
      architectNote:
        'Fourteen progressively rotated concrete floor plates spiral upward from a circular reflecting pool, projecting cantilevered viewing decks.',
      typology: 'belvedere',
      material: 'concrete',
      sunHour: 16.0,
      sunAzimuth: 48,
      roofCantilever: 1.08,
      elevationHeight: 1.05,
      louverAngle: 28,
      louverWave: 0.9,
      oculusScale: 1.0,
      interiorLight: 0.6,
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

// Deterministic local architectural brief interpreter (used when hosted statically or without OpenAI credits)
export function interpretBriefLocally(brief) {
  const b = (brief || '').toLowerCase();

  let typology = 'pavilion';
  if (/tower|spiral|helix|helical|belvedere|tall|vertical|twist|spire/.test(b)) {
    typology = 'belvedere';
  } else if (/courtyard|cloister|bath|sanctuary|temple|monastery|arcade|zumthor/.test(b)) {
    typology = 'cloister';
  } else if (/gallery|museum|cliff|cantilever|library|stacked|stair|brutalist/.test(b)) {
    typology = 'gallery';
  }

  let material = 'travertine';
  if (/dusk|night|dark|slate|vals|quartz|obsidian|bath|noir|moody|candle/.test(b)) {
    material = 'quartzite';
  } else if (/concrete|ando|brutalist|gray|grey|overcast|raw|monolith/.test(b)) {
    material = 'concrete';
  }

  let sunHour = 15.6;
  if (/dawn|sunrise|early|morning/.test(b)) sunHour = 8.4;
  else if (/noon|midday|high sun|bright/.test(b)) sunHour = 12.5;
  else if (/late afternoon|golden|raking|long shadow/.test(b)) sunHour = 16.5;
  else if (/dusk|sunset|twilight|evening|night/.test(b)) sunHour = 17.9;

  const roofCantilever = /deep|dramatic|extreme|wide|long|cantilever/.test(b) ? 1.28 : 1.04;
  const elevationHeight = /tall|soaring|cathedral|monumental/.test(b) ? 1.2 : /low|horizontal|serene/.test(b) ? 0.92 : 1.04;
  const louverAngle = /closed|shaded|intimate/.test(b) ? 64 : /open|airy|transparent/.test(b) ? 12 : 30;
  const interiorLight = material === 'quartzite' || sunHour > 17 ? 0.9 : 0.5;

  const labelMap = {
    pavilion: 'Water Pavilion',
    gallery: 'Cantilevered Gallery',
    cloister: 'Peristyle Cloister',
    belvedere: 'Helical Belvedere',
  };

  return {
    title: `Parametric Study — ${labelMap[typology]}`,
    architectNote: `Interpreted "${brief.trim().slice(0, 72)}" in ${MATERIALS[material].name.toLowerCase()} with ${sunHour.toFixed(1)}h solar raking.`,
    typology,
    material,
    sunHour,
    sunAzimuth: 44 + (b.length % 45),
    roofCantilever,
    elevationHeight,
    louverAngle,
    louverWave: 0.8,
    oculusScale: 1.0,
    interiorLight,
  };
}
