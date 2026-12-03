import { analyzeTelemetry } from "./telemetry-analysis-core.mjs";

const PANEL_ID = "telemetryAnalysisPanel";
const STYLE_ID = "telemetry-analysis-ui-styles";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}

function ensurePanel() {
  let panel = document.getElementById(PANEL_ID);
  if (panel) return panel;
  panel = node("section", "telemetry-analysis-panel");
  panel.id = PANEL_ID;
  panel.setAttribute("aria-live", "polite");
  panel.setAttribute("aria-label", "Telemetry intelligence report");
  const charts = document.getElementById("importedTelemetryCharts");
  if (charts) charts.after(panel);
  else document.getElementById("telemetryImportSummary")?.after(panel);
  if (!document.getElementById(STYLE_ID)) {
    const style = node("style");
    style.id = STYLE_ID;
    style.textContent = "#telemetryAnalysisPanel{margin-top:18px;padding:clamp(14px,2.5vw,22px);border:1px solid var(--border,#2b3440);border-radius:12px;background:#0d1116}#telemetryAnalysisPanel h3{margin:0 0 7px}#telemetryAnalysisPanel h4{margin:20px 0 9px}#telemetryAnalysisPanel .analysis-note{color:var(--muted,#8e9aaa);font-size:12px;line-height:1.55}#telemetryAnalysisPanel .analysis-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:14px 0}#telemetryAnalysisPanel .analysis-kpi{padding:11px;border:1px solid var(--border,#2b3440);border-radius:8px;background:var(--panel-2,#191f27);min-width:0}#telemetryAnalysisPanel .analysis-kpi span{display:block;color:var(--muted,#8e9aaa);font-size:11px}#telemetryAnalysisPanel .analysis-kpi strong{display:block;margin-top:5px;font-size:18px;overflow-wrap:anywhere}#telemetryAnalysisPanel .analysis-warning{padding:8px 10px;border-left:3px solid #d97706;background:rgba(217,119,6,.08);margin:6px 0;font-size:12px;line-height:1.5}#telemetryAnalysisPanel .analysis-table-wrap{overflow:auto;margin:10px 0}#telemetryAnalysisPanel table{border-collapse:collapse;width:100%;min-width:760px;font-size:12px}#telemetryAnalysisPanel th,#telemetryAnalysisPanel td{padding:9px;border-bottom:1px solid var(--border,#2b3440);text-align:left;white-space:nowrap}#telemetryAnalysisPanel th{color:var(--muted,#8e9aaa)}#telemetryAnalysisPanel .analysis-recommendation{padding:10px 12px;border-left:3px solid var(--accent,#ff6a00);background:var(--panel-2,#191f27);border-radius:6px;margin:7px 0;font-size:13px;line-height:1.5}#telemetryAnalysisPanel .analysis-recommendation strong{display:block;margin-bottom:3px}#telemetryAnalysisPanel .analysis-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}#telemetryAnalysisPanel .analysis-actions button{margin:0}@media(max-width:800px){#telemetryAnalysisPanel .analysis-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}";
    document.head.appendChild(style);
  }
  return panel;
}

function format(value, digits = 1, suffix = "") {
  return Number.isFinite(value) ? value.toFixed(digits) + suffix : "—";
}

function appendKpis(panel, analysis) {
  const best = analysis.bestLap;
  const grid = node("div", "analysis-kpis");
  const items = [
    ["Samples", analysis.validation.stats.samples],
    ["Recording span", format(analysis.validation.stats.durationSeconds, 2, " s")],
    ["Laps / segments", analysis.laps.length],
    ["Peak speed", best ? format(best.topSpeedKmh, 1, " km/h") : "—"],
    ["Average speed", best ? format(best.averageSpeedKmh, 1, " km/h") : "—"],
    ["Peak lateral G", best ? format(best.peakLateralG, 2, " g") : "—"],
    ["Peak brake", best ? format(best.peakBrakePercent, 1, "%") : "—"],
    ["Coasting samples", best ? format(best.coastingPercent, 1, "%") : "—"]
  ];
  for (const [label, value] of items) {
    const card = node("div", "analysis-kpi");
    card.append(node("span", "", label), node("strong", "", value));
    grid.append(card);
  }
  panel.append(grid);
}

function appendWarnings(panel, analysis, duplicateTimes, outOfOrderRows) {
  const warnings = [...analysis.validation.warnings];
  if (duplicateTimes) warnings.unshift(duplicateTimes + " duplicate timestamp(s) were removed; the latest row at each timestamp was retained.");
  if (outOfOrderRows) warnings.unshift(outOfOrderRows + " out-of-order row(s) were sorted by elapsed time before analysis.");
  if (!warnings.length) {
    panel.append(node("p", "analysis-note", "No basic data-quality warnings were detected."));
    return;
  }
  for (const warning of warnings) panel.append(node("div", "analysis-warning", warning));
}

function appendSectorTable(panel, lap) {
  panel.append(node("h4", "", "Progress-sector review"));
  panel.append(node("p", "analysis-note", "Sectors divide the lap or recording into five equal time-progress windows. They are useful for comparing trace behaviour, but are not physical corner numbers. A mapped circuit and GPS/distance alignment are required for true corner-by-corner attribution."));
  const wrap = node("div", "analysis-table-wrap");
  const table = node("table");
  const head = node("thead");
  const header = node("tr");
  ["Segment", "Progress", "Samples", "Avg speed", "Min speed", "Peak brake", "Avg throttle", "Peak |lat G|"].forEach(label => header.append(node("th", "", label)));
  head.append(header);
  const body = node("tbody");
  for (const sector of lap?.sectors ?? []) {
    const row = node("tr");
    [
      sector.label,
      sector.progressStart + "–" + sector.progressEnd + "%",
      sector.sampleCount,
      format(sector.averageSpeedKmh, 1, " km/h"),
      format(sector.minimumSpeedKmh, 1, " km/h"),
      format(sector.peakBrakePercent, 1, "%"),
      format(sector.averageThrottlePercent, 1, "%"),
      format(sector.lateralGPeak, 2, " g")
    ].forEach(value => row.append(node("td", "", value)));
    body.append(row);
  }
  if (!body.children.length) {
    const row = node("tr");
    const cell = node("td", "", "Not enough samples for sector analysis.");
    cell.colSpan = 8;
    row.append(cell);
    body.append(row);
  }
  table.append(head, body);
  wrap.append(table);
  panel.append(wrap);
}

function appendBrakingEvents(panel, lap) {
  const events = lap?.brakingEvents ?? [];
  panel.append(node("h4", "", "Detected braking events"));
  panel.append(node("p", "analysis-note", "Events are contiguous samples at or above 20% brake input. The threshold is a configurable analysis convention, not a universal definition of a braking zone."));
  const wrap = node("div", "analysis-table-wrap");
  const table = node("table");
  const head = node("thead");
  const header = node("tr");
  ["Event", "Start time", "Duration", "Entry speed", "Minimum speed", "Exit speed", "Peak brake", "Peak |lat G|"].forEach(label => header.append(node("th", "", label)));
  head.append(header);
  const body = node("tbody");
  for (const event of events) {
    const row = node("tr");
    [
      "B" + event.index,
      format(event.startTimeSeconds, 2, " s"),
      format(event.durationSeconds, 2, " s"),
      format(event.entrySpeedKmh, 1, " km/h"),
      format(event.minimumSpeedKmh, 1, " km/h"),
      format(event.exitSpeedKmh, 1, " km/h"),
      format(event.peakBrakePercent, 1, "%"),
      format(event.peakLateralG, 2, " g")
    ].forEach(value => row.append(node("td", "", value)));
    body.append(row);
  }
  if (!events.length) {
    const row = node("tr");
    const cell = node("td", "", "No braking events detected, or brake channel is unavailable.");
    cell.colSpan = 8;
    row.append(cell);
    body.append(row);
  }
  table.append(head, body);
  wrap.append(table);
  panel.append(wrap);
}

function appendLapComparison(panel, laps) {
  const ranked = laps.filter(lap => Number.isFinite(lap.durationSeconds) && lap.durationSeconds > 0).sort((a, b) => a.durationSeconds - b.durationSeconds);
  if (ranked.length < 2) return;
  panel.append(node("h4", "", "Lap time comparison"));
  const list = node("div", "analysis-recommendation");
  list.append(node("strong", "", "Fastest vs next-fastest"));
  list.append(node("span", "", "Lap " + ranked[0].lapNumber + " is " + Math.abs(ranked[1].durationSeconds - ranked[0].durationSeconds).toFixed(3) + " s " + (ranked[1].durationSeconds >= ranked[0].durationSeconds ? "faster than" : "slower than") + " Lap " + ranked[1].lapNumber + ". Only compare laps recorded with the same timing reference and lap-boundary definition."));
  panel.append(list);
}

function appendRecommendations(panel, analysis) {
  panel.append(node("h4", "", "Engineering observations"));
  for (const item of analysis.recommendations) {
    const card = node("div", "analysis-recommendation");
    card.append(node("strong", "", item.title), node("span", "", item.detail));
    panel.append(card);
  }
}

function exportCleanCsv(rows) {
  const fields = ["timeSeconds", "speedKmh", "rpm", "throttlePercent", "brakePercent", "gear", "steeringDeg", "lateralG", "longitudinalG", "distanceM", "latitude", "longitude", "lapNumber", "lapTimeSeconds"];
  const lines = [fields.join(",")];
  for (const row of rows) {
    lines.push(fields.map(field => {
      const value = row[field] ?? "";
      const text = String(value);
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    }).join(","));
  }
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = node("a");
  link.href = url;
  link.download = "ai-race-engineer-cleaned-telemetry.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function updateLapComparison(analysis) {
  const validLaps = analysis.laps.filter(lap => !lap.source.startsWith("whole recording"));
  if (!validLaps.length) {
    window.clearImportedLapData?.();
    return;
  }
  const records = validLaps.map((lap, index) => {
    const firstTime = lap.samples[0]?.timeSeconds ?? 0;
    const samples = lap.samples.map((sample, sampleIndex) => {
      const lapTimeSeconds = Number.isFinite(sample.lapTimeSeconds) ? sample.lapTimeSeconds : Math.max(0, sample.timeSeconds - firstTime);
      return {
        ...sample,
        lapTimeSeconds,
        progressPercent: lap.durationSeconds > 0 ? Math.max(0, Math.min(100, lapTimeSeconds / lap.durationSeconds * 100)) : sampleIndex / Math.max(1, lap.samples.length - 1) * 100,
        brakePercent: sample.brakePercent ?? 0,
        throttlePercent: sample.throttlePercent ?? 0,
        rpm: sample.rpm ?? 0,
        gear: sample.gear ?? 0,
        steeringDeg: sample.steeringDeg ?? 0,
        lateralG: sample.lateralG ?? 0,
        longitudinalG: sample.longitudinalG ?? 0
      };
    });
    return {
      number: lap.lapNumber ?? index + 1,
      timeSeconds: lap.durationSeconds,
      samples,
      topSpeedKmh: lap.topSpeedKmh,
      averageSpeedKmh: lap.averageSpeedKmh,
      peakBrakePercent: lap.peakBrakePercent,
      sampleCount: samples.length,
      source: "imported"
    };
  });
  window.loadImportedLapData?.(records);
}

function render(detail) {
  const rows = detail?.rows;
  const panel = ensurePanel();
  panel.replaceChildren();
  panel.hidden = false;
  const analysis = analyzeTelemetry(rows);
  panel.append(node("h3", "", "Telemetry Intelligence Report"));
  panel.append(node("p", "analysis-note", "Source: " + (detail.fileName || "Imported CSV") + ". This is a transparent, rule-based analysis of measured channels; it does not infer setup faults without sufficient evidence."));
  if (!analysis.validation.valid) {
    for (const error of analysis.validation.errors) panel.append(node("div", "analysis-warning", error));
    return;
  }
  appendKpis(panel, analysis);
  appendWarnings(panel, analysis, detail.duplicateTimes || 0, detail.outOfOrderRows || 0);
  const best = analysis.bestLap;
  if (best) {
    appendSectorTable(panel, best);
    appendBrakingEvents(panel, best);
  }
  appendLapComparison(panel, analysis.laps);
  appendRecommendations(panel, analysis);
  updateLapComparison(analysis);
  const actions = node("div", "analysis-actions");
  const button = node("button", "", "Export cleaned telemetry CSV");
  button.type = "button";
  button.addEventListener("click", () => exportCleanCsv(rows));
  actions.append(button);
  panel.append(actions);
  window.telemetryAnalysisResults = analysis;
}

window.addEventListener("telemetry-dataset-loaded", event => render(event.detail));
window.addEventListener("telemetry-dataset-cleared", () => {
  const panel = document.getElementById(PANEL_ID);
  if (panel) {
    panel.replaceChildren();
    panel.hidden = true;
  }
  delete window.telemetryAnalysisResults;
  window.clearImportedLapData?.();
});
