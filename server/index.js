import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '55mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: 'gpt-6.3-astra',
    hasServerKey: Boolean(process.env.OPENAI_API_KEY),
  });
});

app.post('/api/astra-direct', async (req, res) => {
  try {
    const { audioDataUrl, fileName, duration, apiKey } = req.body || {};
    const key = apiKey || process.env.OPENAI_API_KEY;

    if (!key) {
      return res.status(400).json({
        error:
          'No OpenAI API key configured. Set OPENAI_API_KEY on the server or paste a key in the Astra Director drawer.',
      });
    }

    if (!audioDataUrl || typeof audioDataUrl !== 'string' || !audioDataUrl.startsWith('data:audio/')) {
      return res.status(400).json({
        error: 'Expected a base64 data:audio/... URL in audioDataUrl.',
      });
    }

    const prompt = `You are the architectural director for ASTRA // EDIFICE, a living 3D architecture music visualizer.
Listen carefully to the attached audio track ("${fileName || 'uploaded track'}", ~${Math.round(duration || 60)}s).
Identify its real musical sections, drops, vocal entrances, tension builds, and breakdowns with accurate timestamps (in seconds).
Produce a choreographed 3D architectural score with 4 to 8 cues starting at time 0.

Available worlds:
- "metropolis": Brutalist-glass radial city with telescoping towers & cantilevered skybridges (best for driving beats, urban drops, rhythmic builds)
- "pavilion": Calatrava-inspired sweeping parametric arches & breathing light oculus (best for lush chords, vocals, ambient swells, bridges)
- "citadel": Floating fractured obsidian obelisk with counter-rotating architectural halo rings (best for heavy bass, dramatic climaxes, dark tension)

Available palettes:
- "obsidianGold": dark obsidian & warm amber gold
- "arcticGlass": deep navy & luminous cyan/indigo glass
- "crimsonBrutalist": noir charcoal & vivid crimson/orange
- "alabasterNoir": cobalt & crisp alabaster white

Available cameraPreset values:
- "lowSweep", "spiralRise", "oculusDive", "heroOrbit"

Keep each cue note crisp (under 14 words) and tied to what you actually hear in the recording.`;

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
            name: 'astra_architecture_score',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              required: ['title', 'summary', 'cues'],
              properties: {
                title: { type: 'string' },
                summary: { type: 'string' },
                cues: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: [
                      'time',
                      'label',
                      'world',
                      'palette',
                      'intensity',
                      'cameraPreset',
                      'note',
                    ],
                    properties: {
                      time: { type: 'number' },
                      label: { type: 'string' },
                      world: { type: 'string', enum: ['metropolis', 'pavilion', 'citadel'] },
                      palette: {
                        type: 'string',
                        enum: ['obsidianGold', 'arcticGlass', 'crimsonBrutalist', 'alabasterNoir'],
                      },
                      intensity: { type: 'number' },
                      cameraPreset: {
                        type: 'string',
                        enum: ['lowSweep', 'spiralRise', 'oculusDive', 'heroOrbit'],
                      },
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

    // Extract text output from Responses API
    let rawText = data.output_text;
    if (!rawText && Array.isArray(data.output)) {
      for (const item of data.output) {
        if (item.type === 'message' && Array.isArray(item.content)) {
          const textPart = item.content.find((c) => c.type === 'output_text' || c.text);
          if (textPart?.text) {
            rawText = textPart.text;
            break;
          }
        }
      }
    }

    const score = JSON.parse(rawText);
    score.cues.sort((a, b) => a.time - b.time);
    res.json({ score, model: 'gpt-6.3-astra' });
  } catch (err) {
    console.error('[astra-direct] error:', err);
    res.status(500).json({ error: err.message || 'Failed to analyze audio with GPT-6.3 Astra.' });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[ASTRA // EDIFICE] Director API listening on http://127.0.0.1:${PORT}`);
});
