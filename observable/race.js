// What New York Complains About - animated 311 bar chart race with a linked borough map.
// Built with D3 v7. Same code runs in the standalone page (index.html) and in the
// Observable notebook (see observable/README.md for the cells).
//
//   createRace({ d3, rows, geo }) -> HTMLElement
//   rows: [{month:"2023-01", area:"Citywide", complaint, agency, count, count_adj}]
//   geo:  NYC borough GeoJSON (features with properties.name)

function createRace({ d3, rows, geo }) {
  // ---------- data ----------
  const months = Array.from(new Set(rows.map(d => d.month))).sort();
  const areas = ["Citywide", "Bronx", "Brooklyn", "Manhattan", "Queens", "Staten Island"];
  const boroughs = areas.slice(1);
  const complaints = Array.from(new Set(rows.map(d => d.complaint)));
  const agencyOf = new Map(rows.map(d => [d.complaint, d.agency]));
  // value lookup: month -> area -> complaint -> {count, adj}
  const index = d3.group(rows, d => d.month, d => d.area);
  const valueAt = (m, a, c, adj) => {
    const r = (index.get(m)?.get(a) || []).find(d => d.complaint === c);
    return r ? +(adj ? r.count_adj : r.count) : 0;
  };

  // ---------- state ----------
  const state = { i: 0, f: 0, area: "Citywide", adjusted: true, playing: false, selected: "Heat / Hot Water", timer: null };
  const STEP_MS = 1100; // one month per 1.1 s -> 46 months in ~50 s
  const K = 10;          // interpolated frames between monthly keyframes (as in Bostock's bar chart race)

  // ---------- palette (validated categorical slots 1-5; color follows agency) ----------
  const agencyColor = d3.scaleOrdinal()
    .domain(["NYPD", "HPD", "DOT", "DEP", "DSNY"])
    .range(["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"]);
  const agencyName = { NYPD: "Police (NYPD)", HPD: "Housing (HPD)", DOT: "Transportation (DOT)", DEP: "Environmental Protection (DEP)", DSNY: "Sanitation (DSNY)" };
  const fmt = d3.format(",");
  const monthFmt = d3.timeFormat("%B %Y");
  const parseMonth = d3.timeParse("%Y-%m");

  // Annotations shown while the race passes these months.
  // [event shown everywhere, extra line shown only in the citywide race]
  const notes = {
    "2023-10": ["Oct 1: NYC heating season starts.", "Heat jumps from #15 to #3 in a single month."],
    "2024-10": ["Oct 1: heating season starts again.", "Heat leaps from #15 back to #3."],
    "2025-10": ["Oct 1: heating season starts.", "This winter Heat will hold #1 citywide for four straight months."],
    "2023-07": ["July 4 and long summer nights.", "Street Noise is now #3 citywide."],
    "2024-07": ["July 4 and long summer nights.", "Street Noise holds #3 citywide."],
    "2025-07": ["July 4 and long summer nights.", "Street Noise holds #3 citywide."],
    "2026-07": ["July 4 and long summer nights.", "Street Noise holds #3 citywide."],
    "2026-01": ["Jan 1, 2026: Mayor Zohran Mamdani takes office.", "Record month: 79,928 heat complaints citywide."],
    "2026-03": ["March 2026: potholes after a cold winter.", "Street Condition jumps to #4 citywide."],
  };
  const rawNote = "One Bronx building filed 45,387 residential-noise reports this month. Those reports alone push Residential Noise to #1 citywide.";

  // ---------- layout ----------
  const W = 980, H = 592;
  const race = { x: 20, y: 92, w: 600, h: 450 };
  const barH = race.h / complaints.length;
  const mapBox = { x: 660, y: 92, w: 300, h: 290 };

  const root = document.createElement("div");
  root.className = "nyc311";
  root.innerHTML = `
    <style>
      .nyc311 { font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #191919; max-width: ${W}px; position: relative; }
      .nyc311 .controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: 4px 0 8px; }
      .nyc311 button { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid #c7c7c7; background: #fff; cursor: pointer; min-width: 84px; }
      .nyc311 button:hover { background: #f3f3f3; }
      .nyc311 input[type=range] { flex: 1; min-width: 220px; accent-color: #257de0; }
      .nyc311 select { font: inherit; padding: 5px 8px; border-radius: 6px; border: 1px solid #c7c7c7; }
      .nyc311 label { color: #666; display: flex; align-items: center; gap: 6px; }
      .nyc311 .note { min-height: 2.8em; margin: 0 0 4px; padding: 6px 10px; border-left: 3px solid #f47230; background: #fdf3ec; color: #191919; transition: opacity .3s; }
      .nyc311 .note.empty { opacity: 0; }
      .nyc311 .tip { position: absolute; pointer-events: none; background: #fff; border: 1px solid #ddd; border-radius: 6px; padding: 8px 10px; box-shadow: 0 2px 8px rgba(0,0,0,.12); font-size: 13px; opacity: 0; transition: opacity .1s; max-width: 260px; }
      .nyc311 .tip b { display: block; margin-bottom: 2px; }
      .nyc311 svg text { font-family: inherit; }
      .nyc311 .bar { cursor: pointer; }
      .nyc311 .tick line { stroke: #ececec; }
      .nyc311 .tick text { fill: #666; }
      .nyc311 .domain { display: none; }
      .nyc311 .borough { cursor: pointer; }
    </style>
    <div class="controls">
      <button class="play">▶ Play</button>
      <input class="scrub" type="range" min="0" max="${months.length - 1}" step="1" value="0" aria-label="Month">
      <select class="area" aria-label="Area">${areas.map(a => `<option>${a}</option>`).join("")}</select>
      <label><input class="raw" type="checkbox"> include single-building noise reports</label>
    </div>
    <div class="note empty"></div>`;
  const playBtn = root.querySelector(".play");
  const scrub = root.querySelector(".scrub");
  const areaSel = root.querySelector(".area");
  const rawBox = root.querySelector(".raw");
  const noteEl = root.querySelector(".note");

  const svg = d3.create("svg").attr("viewBox", [0, 0, W, H]).attr("width", "100%").style("max-width", `${W}px`).style("height", "auto");
  root.append(svg.node());
  const tip = d3.select(root).append("div").attr("class", "tip");

  // Title block
  const title = svg.append("g");
  const monthLabel = title.append("text").attr("x", race.x).attr("y", 36).attr("font-size", 30).attr("font-weight", 700);
  const areaLabel = title.append("text").attr("x", race.x).attr("y", 58).attr("fill", "#666").attr("font-size", 14);
  const leaderLabel = title.append("text").attr("x", race.x + race.w).attr("y", 36).attr("text-anchor", "end").attr("font-size", 15).attr("font-weight", 600).attr("fill", "#191919");

  // Race scales
  const x = d3.scaleLinear().range([0, race.w - 150]);
  const y = r => race.y + (r - 1) * barH;
  const gAxis = svg.append("g").attr("transform", `translate(${race.x + 150},${race.y})`);
  const gBars = svg.append("g").attr("transform", `translate(${race.x + 150},0)`);

  // Agency legend
  const legend = svg.append("g").attr("transform", `translate(${mapBox.x},${mapBox.y + mapBox.h + 70})`);
  legend.append("text").attr("font-size", 12).attr("fill", "#666").text("Bar color = agency that handles it");
  Object.entries(agencyName).forEach(([k, v], i) => {
    const g = legend.append("g").attr("transform", `translate(0,${18 + i * 20})`);
    g.append("rect").attr("width", 12).attr("height", 12).attr("rx", 3).attr("fill", agencyColor(k));
    g.append("text").attr("x", 18).attr("y", 10).attr("font-size", 12).text(v);
  });

  // ---------- map ----------
  const proj = d3.geoMercator().fitSize([mapBox.w, mapBox.h], geo);
  const path = d3.geoPath(proj);
  const mapTitle = svg.append("text").attr("x", mapBox.x).attr("y", mapBox.y - 8).attr("font-size", 13).attr("font-weight", 600);
  const gMap = svg.append("g").attr("transform", `translate(${mapBox.x},${mapBox.y})`);
  const shareColor = d3.scaleSequential([0, 0.5], d3.interpolateRgb("#cce3fd", "#0e3d7e")).clamp(true);
  const mapNote = svg.append("text").attr("x", mapBox.x).attr("y", mapBox.y + mapBox.h + 22).attr("font-size", 12).attr("fill", "#666")
    .text("Click a bar to map it. Click a borough to race it.");
  const mapNote2 = svg.append("text").attr("x", mapBox.x).attr("y", mapBox.y + mapBox.h + 40).attr("font-size", 12).attr("fill", "#666")
    .text("Shade = borough's share of that complaint.");

  const boroughPaths = gMap.selectAll("path").data(geo.features, d => d.properties.name).join("path")
    .attr("class", "borough").attr("d", path).attr("stroke", "#fff").attr("stroke-width", 1.5)
    .on("click", (e, d) => { setArea(state.area === d.properties.name ? "Citywide" : d.properties.name); })
    .on("mousemove", (e, d) => {
      const m = months[state.i], c = state.selected;
      const v = valueAt(m, d.properties.name, c, state.adjusted), t = valueAt(m, "Citywide", c, state.adjusted);
      showTip(e, `<b>${d.properties.name}</b>${c}: ${fmt(v)} requests<br>${t ? d3.format(".0%")(v / t) : "-"} of the city's total in ${monthFmt(parseMonth(m))}`);
    })
    .on("mouseleave", hideTip);
  const boroughLabels = gMap.selectAll("text").data(geo.features).join("text")
    .attr("transform", d => `translate(${path.centroid(d)})`).attr("text-anchor", "middle").attr("font-size", 11)
    .attr("pointer-events", "none").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3);

  function showTip(e, html) {
    const r = root.getBoundingClientRect();
    tip.html(html).style("left", `${e.clientX - r.left + 14}px`).style("top", `${e.clientY - r.top + 10}px`).style("opacity", 1);
  }
  function hideTip() { tip.style("opacity", 0); }

  // ---------- frame ----------
  // Values at fractional position f (e.g. 3.4 = 40% of the way from month 3 to month 4).
  // Bars are re-ranked on every interpolated frame, so they only swap places
  // when their (interpolated) values actually cross.
  function frameData(f) {
    const i0 = Math.floor(f), i1 = Math.min(i0 + 1, months.length - 1), q = f - i0;
    const mi = Math.round(f);
    const prev = mi > 0 ? months[mi - 1] : null;
    const data = complaints.map(c => {
      const a = valueAt(months[i0], state.area, c, state.adjusted);
      const b = valueAt(months[i1], state.area, c, state.adjusted);
      return {
        complaint: c, agency: agencyOf.get(c),
        value: a + (b - a) * q,
        monthValue: valueAt(months[mi], state.area, c, state.adjusted),
        prevValue: prev ? valueAt(prev, state.area, c, state.adjusted) : null,
      };
    });
    data.sort((a, b) => d3.descending(a.value, b.value) || d3.ascending(a.complaint, b.complaint));
    data.forEach((d, k) => (d.rank = k + 1));
    return data;
  }

  let lastLeader = null;
  function render(f, duration) {
    const data = frameData(f);
    const i = Math.round(f);
    const m = months[i];
    const t = svg.transition().duration(duration).ease(d3.easeLinear);

    monthLabel.text(monthFmt(parseMonth(m)));
    areaLabel.text(`${state.area}: NYC's 15 most common 311 complaints, ranked by requests that month${state.adjusted ? "" : " (incl. single-building reports)"}`);

    x.domain([0, d3.max(data, d => d.value) * 1.05 || 1]);
    gAxis.transition(t).call(d3.axisTop(x).ticks(5).tickFormat(d3.format("~s")).tickSize(-race.h))
      .call(g => g.select(".domain").remove());

    // Data join keyed by complaint -> each bar is the same complaint in every frame.
    gBars.selectAll("g.bar").data(data, d => d.complaint).join(
      enter => {
        const g = enter.append("g").attr("class", "bar").attr("transform", d => `translate(0,${y(d.rank)})`);
        g.append("rect").attr("height", barH - 4).attr("y", 2).attr("rx", 4).attr("width", 0);
        g.append("text").attr("class", "name").attr("x", -8).attr("y", barH / 2 + 4).attr("text-anchor", "end").attr("font-size", 13);
        g.append("text").attr("class", "val").attr("y", barH / 2 + 4).attr("font-size", 12).attr("fill", "#666");
        g.on("click", (e, d) => { state.selected = d.complaint; render(state.f, 0); })
          .on("mousemove", (e, d) => {
            const ch = d.prevValue ? (d.monthValue - d.prevValue) / d.prevValue : null;
            showTip(e, `<b>${d.complaint}</b>#${d.rank} in ${state.area}, ${monthFmt(parseMonth(months[state.i]))}<br>${fmt(d.monthValue)} requests` +
              (ch === null ? "" : `<br>${ch >= 0 ? "+" : ""}${d3.format(".0%")(ch)} vs. previous month`) + `<br>Handled by ${agencyName[d.agency]}`);
          })
          .on("mouseleave", hideTip);
        return g;
      },
      update => update,
    )
      .call(g => g.select("rect").attr("fill", d => agencyColor(d.agency))
        .attr("stroke", d => d.complaint === state.selected ? "#191919" : "none").attr("stroke-width", 1.5))
      .call(g => g.select(".name").text(d => d.complaint).attr("font-weight", d => d.rank === 1 ? 700 : 400))
      .transition(t)
      .attr("transform", d => `translate(0,${y(d.rank)})`)
      .call(g => g.select("rect").attr("width", d => Math.max(0, x(d.value))))
      .call(g => g.select(".val").attr("x", d => x(d.value) + 6)
        .tween("text", function (d) {
          const from = +this.textContent.replace(/,/g, "") || 0, it = d3.interpolateRound(from, d.value);
          return tt => { this.textContent = fmt(it(tt)); };
        }));

    // Overtake call-out for the #1 spot
    const leader = data[0].complaint;
    leaderLabel.text(lastLeader && leader !== lastLeader && duration > 0 ? `New #1: ${leader}` : `#1: ${leader}`)
      .attr("fill", lastLeader && leader !== lastLeader && duration > 0 ? "#c4410f" : "#191919");
    lastLeader = leader;

    // Annotation
    let note = notes[m] ? notes[m][0] + (state.area === "Citywide" ? " " + notes[m][1] : "") : "";
    if (!state.adjusted && m === "2025-01") note = rawNote;
    noteEl.textContent = note;
    noteEl.classList.toggle("empty", !note);

    // Map: share of the selected complaint by borough this month
    const c = state.selected;
    const total = valueAt(m, "Citywide", c, state.adjusted);
    mapTitle.text(`Where: ${c}`);
    boroughPaths.transition(t)
      .attr("fill", d => total ? shareColor(valueAt(m, d.properties.name, c, state.adjusted) / total) : "#eee");
    boroughPaths.attr("stroke", d => d.properties.name === state.area ? "#191919" : "#fff")
      .attr("stroke-width", d => d.properties.name === state.area ? 2.5 : 1.5);
    boroughLabels.text(d => `${d.properties.name.replace("Staten Island", "S.I.")} ${total ? d3.format(".0%")(valueAt(m, d.properties.name, c, state.adjusted) / total) : ""}`);

    scrub.value = i;
    state.i = i;
  }

  // ---------- controls ----------
  function step() {
    if (state.f >= months.length - 1 - 1e-9) { state.f = months.length - 1; pause(); return; }
    state.f = Math.min(months.length - 1, Math.round((state.f + 1 / K) * K) / K);
    render(state.f, STEP_MS / K);
    state.timer = setTimeout(step, STEP_MS / K);
  }
  function play() {
    if (state.f >= months.length - 1) { state.f = 0; lastLeader = null; render(0, 0); }
    state.playing = true; playBtn.textContent = "❚❚ Pause";
    state.timer = setTimeout(step, 150);
  }
  function pause() {
    state.playing = false; playBtn.textContent = "▶ Play";
    clearTimeout(state.timer);
  }
  function goTo(i, duration) { state.f = i; render(i, duration); }
  function setArea(a) {
    state.area = a; areaSel.value = a; lastLeader = null;
    render(state.f, 600);
  }
  playBtn.addEventListener("click", () => (state.playing ? pause() : play()));
  scrub.addEventListener("input", () => { pause(); goTo(+scrub.value, 400); });
  areaSel.addEventListener("change", () => setArea(areaSel.value));
  rawBox.addEventListener("change", () => { state.adjusted = !rawBox.checked; render(state.f, 600); });
  root.addEventListener("keydown", e => { if (e.key === " ") { e.preventDefault(); state.playing ? pause() : play(); } });

  // Expose for scripted recording / testing
  root.race = { play, pause, setArea, months, goTo: (i, d = 0) => goTo(i, d), state };

  render(0, 0);
  return root;
}

if (typeof module !== "undefined") module.exports = { createRace };
