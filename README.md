# EDIFICE // ASTRA 6.3

Interactive daylight 3D architectural maquette studio with real-time cast shadows, exploded-axonometric assembly, live 3D section-cut slicing, animated reflecting pools, and **GPT-6.3 Astra** (`v1/responses`) architectural brief & audio direction.

## Features

- **Four Parametric Architectural Studies:**
  - *Study 01 — Reflecting Water Pavilion* (cantilevered travertine roof with oculus, rhythmic colonnade, 32 kinetic bronze louvers)
  - *Study 02 — Cantilevered Concrete Gallery* (stacked board-formed concrete volumes, monolithic exterior staircase, deep cantilever over water)
  - *Study 03 — Vals Quartzite Cloister* (four-sided peristyle arcade, floating water sanctuary, overhead kinetic skylight louvers)
  - *Study 04 — Helical Concrete Belvedere* (14 progressively rotated concrete floor plates with cantilevered viewing decks)
- **Architectural Diagram Tools:**
  - **Exploded Axonometric (`E`) & Assembly Replay:** Separates structural layers vertically or drops every layer into place piece by piece.
  - **Live 3D Section-Cut Slicer:** Hardware clipping plane slices through slabs, colonnades, and interiors in real time.
  - **Solar Time & Materiality:** Scrub solar time (`06:30 – 18:50`) across Roman travertine, board-formed concrete, and Vals quartzite.
- **GPT-6.3 Astra Integration:**
  - `POST /api/astra-design` — sends an architectural brief to `gpt-6.3-astra` with strict JSON schema output (falls back to a local parametric interpreter when running statically without an API key).
  - `POST /api/astra-direct` — sends uploaded audio (`input_audio`) to `gpt-6.3-astra` to choreograph solar angle, louvers, and materiality.

## Run Locally

```bash
npm install
OPENAI_API_KEY=sk-... npm run server   # optional: live GPT-6.3 Astra backend on :3001
npm run dev                            # Vite studio on :5173
```
