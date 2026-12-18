import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '55mb' }));

function extractOutputText(data) {
  if (data.output_text) return data.output_text;
  if (Array.isArray(data.output)) {
    for (const item of data.output) {
      if (item.type === 'message' && Array.isArray(item.content)) {
        const textPart = item.content.find((c) => c.type === 'output_text' || c.text);
        if (textPart?.text) return textPart.text;
      }
    }
  }
  return null;
}

const ARCH_SPEC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'architectNote',
    'typology',
    'material',
    'sunHour',
    'sunAzimuth',
    'roofCantilever',
    'elevationHeight',
    'louverAngle',
    'louverWave',
    'oculusScale',
    'interiorLight',
    'blueprint',
  ],
  properties: {
    title: { type: 'string' },
    architectNote: { type: 'string' },
    typology: { type: 'string', enum: ['pavilion', 'gallery', 'cloister', 'belvedere', 'custom'] },
    material: { type: 'string', enum: ['travertine', 'concrete', 'quartzite'] },
    sunHour: { type: 'number' },
    sunAzimuth: { type: 'number' },
    roofCantilever: { type: 'number' },
    elevationHeight: { type: 'number' },
    louverAngle: { type: 'number' },
    louverWave: { type: 'number' },
    oculusScale: { type: 'number' },
    interiorLight: { type: 'number' },
    blueprint: {
      type: 'object',
      additionalProperties: false,
      required: [
        'form', 'roofStyle', 'waterStyle', 'stories', 'width', 'depth',
        'columnCount', 'twistDeg', 'hasArches', 'hasSpire', 'hasStairs',
        'hasBridge', 'hasCurveWall', 'hasLouvers', 'hasGlassAtrium',
      ],
      properties: {
        form: { type: 'string', enum: ['pavilion', 'tower', 'amphitheater', 'chapel', 'bridge', 'rotunda', 'ziggurat', 'courtyard'] },
        roofStyle: { type: 'string', enum: ['flat', 'dome', 'vault', 'gable', 'ring', 'stepped'] },
        waterStyle: { type: 'string', enum: ['pool', 'circular', 'moat', 'none'] },
        stories: { type: 'number' },
        width: { type: 'number' },
        depth: { type: 'number' },
        columnCount: { type: 'number' },
        twistDeg: { type: 'number' },
        hasArches: { type: 'boolean' },
        hasSpire: { type: 'boolean' },
        hasStairs: { type: 'boolean' },
        hasBridge: { type: 'boolean' },
        hasCurveWall: { type: 'boolean' },
        hasLouvers: { type: 'boolean' },
        hasGlassAtrium: { type: 'boolean' },
      },
    },
  },
};

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: 'gpt-6.3-astra',
    hasServerKey: Boolean(process.env.OPENAI_API_KEY),
  });
});

// 1. GPT-6.3 Astra Architectural Design from Text Brief
app.post('/api/astra-design', async (req, res) => {
  try {
    const { brief, apiKey } = req.body || {};
    const key = apiKey || process.env.OPENAI_API_KEY;
    if (!key) {
      return res.status(400).json({
        error: 'OpenAI API key required to call gpt-6.3-astra. Paste a key in the Studio panel or set OPENAI_API_KEY.',
      });
    }
    if (!brief || typeof brief !== 'string') {
      return res.status(400).json({ error: 'Please provide an architectural brief.' });
    }

    const prompt = `You are a principal architect (in the lineage of Tadao Ando, Peter Zumthor, and SANAA) operating a parametric 3D architectural maquette.
Interpret this client brief: "${brief.slice(0, 600)}"

Return a precise architectural specification:
- typology: use "custom" for any user-described structure and populate "blueprint" with exact form, roofStyle, waterStyle, stories (1-14), width (12-26), depth (10-20), columnCount (2-14), twistDeg (0-20), and structural booleans!
- material: "travertine" (warm Roman limestone, daylight), "concrete" (board-formed architectural concrete, overcast/raking sun), or "quartzite" (dark Vals stone, dusk with warm interior gallery light)
- sunHour: 6.5 to 19.0 (time of day)
- sunAzimuth: 0 to 160 (degrees)
- roofCantilever: 0.75 to 1.38
- elevationHeight: 0.82 to 1.28
- louverAngle: 5 to 75 (degrees)
- louverWave: 0.2 to 1.2
- oculusScale: 0.7 to 1.3
- interiorLight: 0.2 to 1.0
- architectNote: one crisp, understated architectural monograph sentence (max 22 words).`;

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'gpt-6.3-astra',
        reasoning: { effort: 'medium' },
        input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }],
        text: {
          format: {
            type: 'json_schema',
            name: 'astra_architectural_spec',
            strict: true,
            schema: ARCH_SPEC_SCHEMA,
          },
        },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'OpenAI Responses API request failed.',
      });
    }

    const raw = extractOutputText(data);
    const spec = JSON.parse(raw);
    res.json({ spec, model: 'gpt-6.3-astra' });
  } catch (err) {
    console.error('[astra-design] error:', err);
    res.status(500).json({ error: err.message || 'Failed to design with GPT-6.3 Astra.' });
  }
});

// 2. GPT-6.3 Astra Audio-to-Architecture Choreography
app.post('/api/astra-direct', async (req, res) => {
  try {
    const { audioDataUrl, fileName, duration, apiKey } = req.body || {};
    const key = apiKey || process.env.OPENAI_API_KEY;
    if (!key) {
      return res.status(400).json({
        error: 'OpenAI API key required to call gpt-6.3-astra. Paste a key in the Studio panel or set OPENAI_API_KEY.',
      });
    }
    if (!audioDataUrl || typeof audioDataUrl !== 'string' || !audioDataUrl.startsWith('data:audio/')) {
      return res.status(400).json({ error: 'Expected a base64 data:audio/... URL.' });
    }

    const prompt = `You are a principal architect translating a piece of music ("${fileName || 'recording'}", ~${Math.round(duration || 60)}s) into spatial daylight, shadow, and kinetic louvers.
Listen to the recording directly. Choose the best architectural typology and material for its acoustic character, plus 3 to 6 timestamped spatial cues (sunHour 7..18.5, louverAngle 5..75, louverWave 0.2..1.2, and a concise architectural note under 15 words).`;

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'gpt-6.3-astra',
        reasoning: { effort: 'medium' },
        input: [
          {
            role: 'user',
            content: [
              { type: 'input_audio', audio_url: audioDataUrl },
              { type: 'input_text', text: prompt },
            ],
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'astra_audio_architecture',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['spec', 'cues'],
              properties: {
                spec: ARCH_SPEC_SCHEMA,
                cues: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['time', 'label', 'sunHour', 'louverAngle', 'louverWave', 'note'],
                    properties: {
                      time: { type: 'number' },
                      label: { type: 'string' },
                      sunHour: { type: 'number' },
                      louverAngle: { type: 'number' },
                      louverWave: { type: 'number' },
                      note: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'OpenAI Responses API request failed.',
      });
    }

    const raw = extractOutputText(data);
    const parsed = JSON.parse(raw);
    parsed.cues.sort((a, b) => a.time - b.time);
    res.json({ ...parsed, model: 'gpt-6.3-astra' });
  } catch (err) {
    console.error('[astra-direct] error:', err);
    res.status(500).json({ error: err.message || 'Failed to analyze audio with GPT-6.3 Astra.' });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[EDIFICE // ASTRA 6.3] Studio API listening on http://127.0.0.1:${PORT}`);
});
