# What New York Complains About: 311 Calls from 2023 to 2026

**Elhadji Keita** · Final Project Report · December 2026

## 1. Question and Data

311 is how New Yorkers tell the city that something is wrong: no heat, a blocked driveway, a party upstairs at 3 a.m. I wanted to know which problems rise to the top, when they trade places, and whether each borough follows the same rhythm. I also wanted to see whether anything changed after Mayor Zohran Mamdani took office on January 1, 2026.

**Source.** The data is *311 Service Requests from 2010 to Present*, published by the City of New York on NYC Open Data (dataset `erm2-nwe9`) under the NYC Open Data Terms of Use. I did not use Kaggle's copy (*NY 311 Service Requests*) because it stopped updating in 2019 and cannot cover 2023–2026. NYC Open Data is the original source of that copy.

**Preparation.** The full dataset has tens of millions of rows and 44 columns, far too much for a browser. I did all of the heavy lifting on the server with the Socrata API (`prep/fetch_311.py`):

1. Count every request from January 1, 2023 to October 31, 2026, grouped by complaint type and agency, and keep the 15 most common types. Together they make up 8.65 million requests.
2. For those 15 types, count requests per month, with one column per borough. This is a single grouped query that returns 687 rows.
3. Merge a renamed category. In mid-2026 the Department of Environmental Protection replaced "Water System" with "Water Maintenance," so Water System appeared to drop to zero in August. I added the new label back in.
4. Handle one outlier (see Section 5). One apartment building in the northeast Bronx filed more than 167,000 "Noise – Residential" reports between September 2024 and December 2025. I kept the raw counts and also built an adjusted series without that building.

`prep/build_dataset.py` reshapes everything into `data/complaints_monthly.csv`: 46 months × 15 complaints × 6 areas (citywide plus five boroughs) = **4,140 rows**, about 200 KB. The Altair notebook and the D3 animation both read this exact file. I checked my processed totals against a separate API query of all-time totals per complaint type, and all 15 types match.

## 2. The Insight

**Illegal Parking is New York's default #1 complaint. It led the city in 38 of 46 months.** Heat / Hot Water is the only complaint that ever displaces it, and Heat swings from first place to dead last every year. Each June it drops to #15 of 15. Each October, when heating season begins, it jumps back to #2 or #3 in a single month, the fastest overtake in the data. Heat's reign at the top is also getting longer. Winter heat complaints grew **46%**, from 227,623 (October 2023 – April 2024) to **332,001** (October 2025 – April 2026). In that last winter, Heat held #1 citywide for **four straight months** (November 2025 – February 2026) and set a record of **79,928** complaints in January 2026.

The boroughs do not share this rhythm. **Queens' #1 complaint was Illegal Parking in all 46 months**, and Brooklyn's in 45. The **Bronx** and **Manhattan** trade leaders with the seasons. In the Bronx, Heat was #1 in 20 months and Street Noise in 10, and the Bronx files 34–39% of the city's heat complaints in every winter month.

My original hypothesis was partly wrong, and the animation showed me that. I expected Residential Noise to overtake Heat each summer. Instead, Residential Noise stays at #2 almost all the time, and the real summer climber is **Street Noise**, which climbs from between #9 and #14 in January to #3 by May every year. I also expected Heat to lead from October to March, but it only leads in the coldest months.

The mayoral transition shows no break in the pattern. January 2026 was a record month, but it was also the coldest stretch of a long heat season, and I did not control for temperature. The seasonal cycle continued exactly as before.

## 3. Static vs. Animated

I made three static Altair charts as a genuine best effort (`altair/static_charts.ipynb`).

![Bump chart](report/figures/bump_chart.png)
*Figure 1. Bump chart: citywide rank of each complaint, with four complaints highlighted.*

![Leader heatmap](report/figures/leader_heatmap.png)
*Figure 2. The #1 complaint per month in each area.*

![Volume lines](report/figures/volume_lines.png)
*Figure 3. Monthly volumes of the four key complaints, with heating seasons shaded.*

<div class="pair">
<figure><img src="report/figures/anim_2026-01_citywide.png" alt="Animation, January 2026"><figcaption>Figure 4. The D3 animation at January 2026 (citywide). The map shows where heat complaints come from.</figcaption></figure>
<figure><img src="report/figures/anim_2024-07_bronx.png" alt="Animation, Bronx July 2024"><figcaption>Figure 5. The same animation switched to the Bronx, July 2024: Street Noise leads and Heat has fallen to #11.</figcaption></figure>
</div>

**What the static charts do better.** Being honest: the bump chart is a good chart. It shows that Heat falls to #15 every summer, and you can see the whole 46-month period at once, which an animation never shows. The volume chart is the best way to see that winter heat complaints keep growing, because you can compare peak heights side by side. The heatmap is the clearest single view of *where* the leader changes. Someone who studies these three charts carefully can find most of the insight.

**Why the animation still wins.** The insight is about *rank swaps in a specific place at a specific time*, and no static chart carries all three at once:

- In the bump chart, following one complaint means tracing a line through 14 others. Answering "in which month did Street Noise pass Blocked Driveway?" takes real effort. In the race, each overtake is a single visible event: one bar slides past another.
- The heatmap shows only the #1 spot. Street Noise climbing from #14 to #3 in 2024, or Street Condition jumping to #4 after the March 2026 pothole surge, does not appear in it at all.
- Comparing boroughs statically requires five more bump charts and then comparing crossing points across panels. In the animation, the viewer switches the borough dropdown, or clicks a borough on the map, and watches the same bars re-sort. Watching Queens (nothing moves at the top) right after the Bronx (the leader changes three times a year) makes the contrast obvious.
- Timing is felt rather than read. The October jump of Heat from the bottom of the list to the top three takes one second on screen and is hard to miss. In the bump chart it is one steep line segment among many.

## 4. Design Decisions

**Encoding.** Bar length = number of 311 requests that month. Vertical position = rank, so position and length agree. Color = the agency that handles the complaint (NYPD, HPD, DOT, DEP, DSNY). That way the race also shows that summer belongs to police-handled complaints and winter to housing ones. The five colors are the first five slots of a palette validated for color-vision deficiency, and every bar is also directly labeled with its name and value, so color is never the only cue. The selected complaint gets a dark outline.

**Key.** The data join is keyed on the complaint name (`d => d.complaint`). Each bar therefore represents the same complaint in every frame, which is object constancy. A key by rank or array index would repaint bars instead of moving them and would hide exactly the overtakes I want to show.

**Speed and easing.** One month lasts 1.1 seconds, so the full 46 months play in about 50 seconds. That is short enough to watch twice, and slow enough to read the top three. Following Bostock's bar chart race, each month is split into 10 interpolated frames, and the bars are re-ranked on every frame. This way two bars swap places at the moment their values actually cross, rather than all jumping at once at the start of a month. I used linear easing because time drives the animation, and any ease-in/ease-out would make some months look faster than others.

**Interaction.** Play/pause (button or spacebar) and a month scrubber, so no one is stuck waiting. A borough dropdown re-runs the race for one borough. A linked borough map shows each borough's share of the selected complaint. Clicking a bar changes which complaint the map shows, and clicking a borough races that borough. Tooltips give the exact count, the rank and the change from the previous month. Annotations appear at the moments that matter: October 1 (heating season), July 4, January 1, 2026, and March 2026 (potholes). A checkbox brings back the single building's reports, so viewers can see the distortion for themselves rather than taking my word for it.

## 5. Limitations

- **Interpolation invents values.** Between keyframes the bars show made-up in-between numbers, and a swap that appears mid-month may really have happened at any point in that month. The tooltips always report the real monthly count.
- **Fast scenes hide changes.** Lower ranks can shuffle several places in one second. That is why the scrubber, the annotations and the static charts matter.
- **311 measures reporting, not problems.** A complaint type rises when people report more, which depends on awareness, the app and individual persistence. The clearest example: one Bronx building filed 45,387 residential-noise reports in January 2025 alone. That briefly made Residential Noise #1 citywide (70,837 reports). The adjusted series removes that building, but I can only remove outliers I find, and smaller repeat reporters remain.
- **Categories change.** "Water System" became "Water Maintenance" in 2026. I merged the two, but other renames could hide in types outside the top 15.
- **Top 15 only.** Choosing the 15 most common types over the whole period means a complaint that surged briefly but is rare overall does not appear.
- **No causal claims.** The mayoral transition overlaps a very cold January. Without weather data I cannot separate the two, so I make no claim about the new administration.

**With more time,** I would add daily temperature from NOAA to test how much of the heat swing is weather, normalize counts per 100,000 residents so boroughs compare fairly, and add a toggle between ranks and per-capita rates.

## 6. References

- City of New York. *311 Service Requests from 2010 to Present* (`erm2-nwe9`). NYC Open Data. https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9
- City of New York. *NY 311 Service Requests* (Kaggle copy, last updated 2019). https://www.kaggle.com/datasets/new-york-city/ny-311-service-requests
- Bostock, M. *Bar Chart Race*. Observable D3 gallery. https://observablehq.com/@d3/bar-chart-race
- Lecture 18 (course): Gapminder bubble chart and the Big Mac bar chart race; object constancy.
- NYC borough boundaries GeoJSON, via Code for Germany's *click_that_hood* project. https://github.com/codeforgermany/click_that_hood
- Bostock, M. *D3.js* v7. https://d3js.org · VanderPlas, J. et al. *Vega-Altair*. https://altair-viz.github.io
