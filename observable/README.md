# Observable notebook

- **`index.html`**: the finished animation, exported as one self-contained HTML file (D3, data and map are inlined). Open it in any browser; no server needed.
- **`notebook/`**: the Observable notebook as a file you can upload or open in Observable: `nyc-311-race.html` (Observable Notebooks 2.0 format) plus its two data files.
- **`race.js`**: the D3 code for the animation. The same `createRace()` function runs in the HTML export and in the Observable notebook.
- **Published notebook:** [https://observablehq.com/@bruhclient123/nyc-311-complaints](https://observablehq.com/@bruhclient123/nyc-311-complaints)

## Opening the notebook file

`notebook/nyc-311-race.html` uses Observable's open notebook file format (one `<script>` element per cell). Keep the three files in `notebook/` together, because the notebook loads the CSV and GeoJSON by file name.

- **Observable Desktop:** open `nyc-311-race.html`, then publish it to your workspace on observablehq.com.
- **Preview as a web page:** `npx @observablehq/notebook-kit preview --root observable/notebook`

## Notebook cells (to rebuild it by hand on observablehq.com)

The published notebook has these cells, in order. Attach `data/complaints_monthly.csv` and `data/nyc_boroughs.geojson` as file attachments (paperclip icon in the right sidebar).

**1. Title (Markdown)**

```md
# What New York Complains About
311 service requests, January 2023 to October 2026. Press play, drag the scrubber, pick a borough, hover or click bars.
```

**2. Data**

```js
rows = FileAttachment("complaints_monthly.csv").csv({ typed: true })
```

```js
geo = FileAttachment("nyc_boroughs.geojson").json()
```

**3. The animation**: paste the whole `function createRace({ d3, rows, geo }) { ... }` from `race.js` into one cell (leave out the last `module.exports` line). Then add one more cell:

```js
viz = createRace({ d3, rows, geo })
```

Observable's standard library already provides `d3` (version 7), so no import is needed.

## How the animation meets the requirements

| Requirement | Where in `race.js` |
| --- | --- |
| D3 SVG, not Plot | `d3.create("svg")`, bars are `<g><rect>` groups |
| Key function / object constancy | `.data(data, d => d.complaint)`: each bar is the same complaint in every frame |
| Transitions with sensible easing | `svg.transition().duration(...).ease(d3.easeLinear)`: linear because time drives the race |
| Keyframe interpolation | `frameData(f)`: 10 interpolated frames per month, re-ranked every frame |
| Viewer control | Play/pause button (or spacebar) and a month scrubber |
| More interaction | Borough dropdown, clickable borough map, click-a-bar to map it, tooltips on bars and boroughs, toggle for the single-building noise reports |
