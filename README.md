# What New York Complains About: 311 Calls from 2023 to 2026

**Elhadji Keita** (individual project)

**Insight:** Illegal Parking is NYC's #1 311 complaint in 38 of 46 months. Heat / Hot Water is the only complaint that beats it, swinging from last place (#15) every summer to the top three every October. That winter takeover keeps getting longer: heat complaints grew 46% from the 2023–24 to the 2025–26 heating season, and Heat held #1 citywide for four straight months (Nov 2025 – Feb 2026). Queens never changes leaders, while the Bronx and Manhattan swap between heat and street noise with the seasons.

- **Animation (exported HTML):** [`observable/index.html`](observable/index.html). Download and open it in any browser.
- **Published Observable notebook:** _add the link after you publish on observablehq.com_
- **Video presentation:** _add your YouTube (unlisted) link_
- **Report:** [`REPORT.pdf`](REPORT.pdf) · [`REPORT.md`](REPORT.md)
- **Slide deck:** [What New York Complains About](https://claude.ai/artifact/UvF8w3Knuf5WRmF7Ywc363) (see [Slide deck](#slide-deck) below)

![The animation in January 2026](report/figures/anim_2026-01_citywide.png)

## Repository layout

| Path | What it holds |
| --- | --- |
| `data/complaints_monthly.csv` | The processed data both visualizations use: 4,140 rows (46 months × 15 complaint types × citywide + 5 boroughs) |
| `data/nyc_boroughs.geojson` | Simplified NYC borough boundaries for the linked map |
| `data/raw/` | The aggregated API results the processed file is built from |
| `prep/fetch_311.py` | Downloads the aggregates from the NYC Open Data (Socrata) API; all grouping and counting happens on the server |
| `prep/build_dataset.py` | Merges renamed categories, reshapes to tidy rows, builds the adjusted series |
| `altair/static_charts.ipynb` | The static Altair charts: bump chart, "who's #1" heatmap, annotated volumes |
| `observable/race.js` | The D3 animation (bar chart race + linked borough map) |
| `observable/index.html` | The animation exported as one self-contained HTML file |
| `observable/race_animation.mp4` | A screen recording of the full animation |
| `REPORT.pdf`, `REPORT.md` | The project report (PDF and Markdown) |
| `report/figures/` | Figures used in the report |

## Slide deck

The [presentation deck](https://claude.ai/artifact/UvF8w3Knuf5WRmF7Ywc363) (10 slides, about 5 minutes) follows the video presentation's structure:

| # | Slide | What it covers |
| --- | --- | --- |
| 1 | What New York Complains About | Title |
| 2 | The question and the data | 8.65M requests, 46 months, 5 boroughs, 4,140 processed rows |
| 3 | Static attempt 1: bump chart | Citywide rank of every complaint; the audience is asked what they see |
| 4 | Static attempt 2: heatmap | The #1 complaint in every borough, every month |
| 5 | Why static isn't enough | Rank, place and time can't all be read from one static chart |
| 6 | Design decision | Key function (object constancy) and 10 interpolated frames per month with linear easing |
| 7 | A limitation | One Bronx building's 167,000+ noise reports; 311 counts reports, not problems |
| 8 | The animation | The full screen recording (`observable/race_animation.mp4`) |
| 9 | The insight | 38 of 46 months, #15 → #3 every October, +46% winter heat complaints, Queens vs. the Bronx |
| 10 | Live demo | Scrubber, borough switch, click-to-map, single-building toggle |

Every slide has speaker notes with a timed script.

## Reproduce

```bash
pip install pandas requests altair vl-convert-python jupyter
python prep/fetch_311.py        # ~1 minute; writes data/raw/
python prep/build_dataset.py    # writes data/complaints_monthly.csv
jupyter notebook altair/static_charts.ipynb
```

Then open `observable/index.html`, or paste `race.js` into an Observable notebook with the two data files attached (see [`observable/README.md`](observable/README.md)).

## Data

[311 Service Requests from 2010 to Present](https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9), City of New York, NYC Open Data (free and public under the NYC Open Data Terms of Use). I used NYC Open Data instead of Kaggle because the [Kaggle copy](https://www.kaggle.com/datasets/new-york-city/ny-311-service-requests) stopped updating in 2019. The data covers January 2023 – October 2026 and the 15 most common complaint types (8.65 million requests).

Two cleaning notes:

- DEP renamed "Water System" to "Water Maintenance" in mid-2026, so I merged the two.
- One Bronx apartment building filed 167,000+ residential-noise reports between Sep 2024 and Dec 2025. `count_adj` removes them, and the animation has a checkbox to put them back.
