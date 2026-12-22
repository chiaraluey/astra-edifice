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

// Generative local architectural brief interpreter — constructs a custom 3D blueprint for any prompt
export function interpretBriefLocally(brief) {
  const raw = (brief || '').trim();
  const b = raw.toLowerCase();

  let hash = 0;
  for (let i = 0; i < b.length; i++) hash = (hash * 31 + b.charCodeAt(i)) | 0;
  const rand = (n) => (Math.abs(hash >> n) % 100) / 100;

  let material = 'travertine';
  if (/dusk|night|dark|slate|vals|quartz|obsidian|bath|noir|moody|candle|black|basalt|gothic/.test(b)) {
    material = 'quartzite';
  } else if (/concrete|ando|brutalist|gray|grey|overcast|raw|monolith|tower|modern|industrial/.test(b)) {
    material = 'concrete';
  }

  let sunHour = 15.4;
  if (/dawn|sunrise|early|morning/.test(b)) sunHour = 7.4;
  else if (/noon|midday|high sun|bright/.test(b)) sunHour = 12.6;
  else if (/golden|sunset|late|raking/.test(b)) sunHour = 17.3;
  else if (/dusk|twilight|evening|night|dark/.test(b)) sunHour = 18.2;

  let form = 'pavilion';
  if (/castle|fortress|citadel|palace|medieval|keep/.test(b)) form = 'castle';
  else if (/apartment|condo|flat|townhouse|brownstone|hotel|dorm|loft|building|office|cafe|bakery|shop|store|restaurant/.test(b)) form = 'apartment';
  else if (/house|home|villa|cottage|cabin|mansion|bungalow|residence|chalet|farmhouse|estate|manor/.test(b)) form = 'house';
  else if (/amphitheater|theater|arena|stadium|colosseum|bowl|rings/.test(b)) form = 'amphitheater';
  else if (/ziggurat|pyramid|stepped|terrace|aztec|mayan|babel/.test(b)) form = 'ziggurat';
  else if (/tower|skyscraper|spiral|helix|tall|belvedere|lighthouse|obelisk/.test(b)) form = 'tower';
  else if (/rotunda|dome|pantheon|observatory|greenhouse|round|circular|sphere/.test(b)) form = 'rotunda';
  else if (/chapel|church|cathedral|sanctuary|abbey|monastery|shrine/.test(b)) form = 'chapel';
  else if (/bridge|viaduct|aqueduct|skywalk|overpass|crossing/.test(b)) form = 'bridge';
  else if (/courtyard|cloister|plaza|atrium|garden|patio|bathhouse/.test(b)) form = 'courtyard';

  let roofStyle = form === 'house' ? 'gable' : 'flat';
  if (/flat roof|modern house|modern villa|minimalist|apartment|brownstone|townhouse|hotel/.test(b)) roofStyle = 'flat';
  else if (/dome|pantheon|observatory|greenhouse|cupola|rotunda/.test(b)) roofStyle = 'dome';
  else if (/vault|barrel|tunnel|arch roof|curved roof|shell|hangar/.test(b)) roofStyle = 'vault';
  else if (/gable|pitched|a-frame|chapel|house|home|cabin|cottage|chalet|tea house|pagoda|barn|triangle/.test(b)) roofStyle = 'gable';
  else if (/ring|oculus|donut|circular roof|halo/.test(b)) roofStyle = 'ring';
  else if (/stepped|ziggurat|pyramid|tiered/.test(b)) roofStyle = 'stepped';

  let waterStyle = form === 'house' || form === 'castle' || form === 'apartment' ? 'none' : 'pool';
  if (/no water|dry|desert|mountain|cliff/.test(b)) waterStyle = 'none';
  else if (/moat|island|surrounded|lake|floating|bridge|lagoon|river|canal|ocean/.test(b)) waterStyle = 'moat';
  else if (/round pool|circular|rotunda|amphitheater|tower|fountain/.test(b)) waterStyle = 'circular';
  else if (/pool|water|pond|reflecting|swimming|stream|creek|beach|waterfall/.test(b)) waterStyle = 'pool';

  // Distinct interior decor theme per building type & mood
  let interiorTheme = 'pavilion';
  if (form === 'castle' || /historic|medieval|manor|palace/.test(b)) interiorTheme = 'castle';
  else if (form === 'apartment' || /loft|industrial|studio|penthouse|city|urban/.test(b)) interiorTheme = 'apartment';
  else if (form === 'house' || /villa|cottage|cabin|home|bungalow|mansion|cozy|fireplace/.test(b)) interiorTheme = 'house';
  else if (form === 'chapel' || form === 'dome' || /temple|sanctuary|cathedral|zen|spa|museum|gallery/.test(b)) interiorTheme = 'sanctuary';

  const hasBalcony = /balcony|balconies|terrace|veranda|porch|deck/.test(b);
  const hasFlowers = /flower|flowers|floral|bloom|blooms|rose|roses|lavender|tulip|planter|planters|flowerbox|vine|vines|ivy|botanical|garden/.test(b);
  const hasAwning = /cafe|coffee|bakery|shop|store|restaurant|bistro|awning/.test(b);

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
    hasArches: /arch|arches|arcade|aqueduct|roman|cathedral|cloister|bridge/.test(b),
    hasSpire: /spire|bell|steeple|minaret|needle|lighthouse|obelisk|chapel/.test(b),
    hasStairs: /stair|steps|grand|entrance|temple|ziggurat|amphitheater|terrace/.test(b),
    hasBridge: /bridge|walkway|pier|crossing|skywalk|moat|island|tea house/.test(b),
    hasCurveWall: /curve|curved|organic|wave|ando|shell|fluid|rotunda/.test(b),
    hasLouvers: /louver|slat|fin|screen|timber|wood|modern|pavilion|gallery|shade/.test(b),
    hasGlassAtrium: /glass|atrium|greenhouse|transparent|crystal|light|conservatory|modern|tower/.test(b),
  };

  const builtTags = [
    `${stories > 1 ? `${stories}-story ` : ''}${form}`,
    roofStyle !== 'flat' ? `${roofStyle} roof` : null,
    hasGates ? 'stone wall & wrought-iron gates' : null,
    hasTurrets ? 'corner turrets' : null,
    finalBalcony ? 'cantilevered balconies' : null,
    hasFlowers ? 'terracotta flower boxes & blooms' : null,
    hasAwning ? 'storefront awning' : null,
    hasChimney ? 'chimney' : null,
    hasFountain ? 'fountain' : null,
    hasTrees ? 'cypress garden' : null,
    blueprint.hasArches ? 'arches' : null,
    blueprint.hasSpire ? 'spire' : null,
    waterStyle !== 'none' ? `${waterStyle} water` : null,
  ].filter(Boolean);

  const cleanTitle = raw
    ? raw.slice(0, 52).replace(/^\w/, (c) => c.toUpperCase())
    : 'Custom Architectural Study';

  return {
    title: cleanTitle,
    architectNote: builtTags.join(' · '),
    typology: 'custom',
    blueprint,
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
