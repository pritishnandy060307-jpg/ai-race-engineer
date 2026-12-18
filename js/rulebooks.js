const RULEBOOKS = [
  {id:"fs",series:"Formula Student UK",title:"Formula Student UK 2027 Rules",version:"2027 • Official event hub",description:"2027 Formula Student UK regulations and supplementary event information. The 2027 ruleset was announced on 16 December 2026; use the event hub for the current downloadable revision.",tags:["T1–T14","EV","Aero","Scrutineering","Dynamic","2027"],url:"https://www.imeche.org/events/formula-student",official:"https://www.imeche.org/news/news-article/formula-student-2027-is-now-more-closely-aligned-with-european-competitions"},
  {id:"fsg",series:"Formula Student Germany",title:"Formula Student Germany 2027 Rules",version:"2027 • V1.1 · 25 Nov 2026",description:"Official Formula Student Germany 2027 rules and event documents. The organiser's rule page may require a team login; check subsequent revisions and event bulletins before design freeze.",tags:["EV","CV","Aero","Scrutineering","Dynamic","2027","V1.1"],url:"https://www.formulastudent.de/fsg/rules/tid/405",official:"https://www.formulastudent.de/fsg/rules"},
  {id:"f1",series:"Formula 1",title:"FIA Formula 1 Regulations",version:"2027 • Latest sections issued 10 Dec 2026",description:"Official FIA Formula One regulatory hub. Current 2027 Sections A–F are listed here; Section C (Technical) is Issue 05. Use the FIA hub to check the latest section and revision.",tags:["Sporting","Technical","2027","FIA"],url:"https://www.fia.com/regulation/category/110",official:"https://www.fia.com/regulation/category/110"},
  {id:"nascar",series:"NASCAR",title:"NASCAR Competition & Technical Information",version:"Official series hub • verify current event package",description:"NASCAR's official news and competition-information hub. Series-specific rulebooks and technical bulletins may be distributed through competitor channels; verify the applicable season, series and event package with officials.",tags:["Stock Car","Cup","Technical","Sporting","Competition"],url:"https://www.nascar.com/news-media/",official:"https://www.nascar.com/"},
  {id:"indycar",series:"INDYCAR",title:"NTT INDYCAR SERIES Rulebook (2026 archive)",version:"2026 • Archive; verify 2027 release",description:"Official 2026 NTT INDYCAR SERIES Rulebook archive. Do not treat this as the 2027 rulebook; check INDYCAR's current competitor publications for amendments and the next season's release.",tags:["Open Wheel","Technical","Aero","Hybrid","Archive"],url:"https://epaddock.indycar.com/docs/default-source/rules-regulations-and-policies/2026-indycar-rulebook.pdf?sfvrsn=56785b60_42",official:"https://www.indycar.com/Fan-Info/INDYCAR-101"},
  {id:"daytona",series:"Daytona",title:"Daytona International Speedway — Venue Reference",version:"Venue information • not a rulebook",description:"Official track and event reference for Daytona International Speedway. This is a venue page, not a competition rulebook; check NASCAR's applicable series/event technical package separately.",tags:["2.5 mi","Superspeedway","NASCAR","Venue"],url:"https://www.nascar.com/nascar-tracks/daytona-international-speedway/",official:"https://www.nascar.com/"},
  {id:"fe",series:"Formula E",title:"FIA Formula E Regulations",version:"2026–2027 • Season 13 · Technical V5 published 13 Dec 2026",description:"Official FIA Formula E regulatory hub. The latest listed 2026–2027 Technical Regulations are Version 5, published 13 December 2026; use the hub for sporting and technical revisions.",tags:["Sporting","Technical","2026–27","FIA","V5"],url:"https://www.fia.com/regulation/category/109",official:"https://www.fia.com/regulation/category/109"}
];


const TOOLBOX = [
  {category:"Vehicle Dynamics",icon:"🚗",tools:[["Power-to-Weight","Compare power against vehicle mass.","powerToWeightSection"],["Acceleration","Estimate acceleration from power, drag and rolling resistance.","accelerationSection"],["Lap Time","Estimate lap time from track length and average speed.","lapTimeSection"],["Lap Delta","Compare current and reference lap times.","lapDeltaSection"],["Weight Transfer","Analyze longitudinal and lateral load transfer.","weightTransferSection"],["Cornering Speed","Estimate theoretical cornering speed from radius and tyre friction.","corneringSpeedSection"],["Lateral G","Calculate lateral acceleration from speed and radius.","lateralGSection"]]},
  {category:"Aerodynamics",icon:"🌬️",tools:[["Downforce","Calculate aerodynamic downforce and dynamic pressure.","downforceSection"],["Inflation Layer","Estimate first-layer height, boundary-layer thickness and growth ratio.","inflationLayerSection"],["Inlet Turbulence","Calculate k, ω, ε and turbulent viscosity from inlet conditions.","inletTurbulenceSection"]]},
  {category:"Fluid & CFD",icon:"💧",tools:[["Particle Settling","Estimate terminal settling velocity with drag correction.","particleSettlingSection"],["Humidity","Calculate humidity ratio, vapour mass fraction and absolute humidity.","humiditySection"]]},
  {category:"Brakes & Tyres",icon:"🛞",tools:[["Brake Bias","Estimate front/rear braking-force distribution and load transfer.","brakeBiasSection"],["Stopping Distance","Calculate reaction, braking and total stopping distance.","stoppingDistanceSection"],["Tyre Load Transfer","Estimate front/rear lateral wheel loads using roll-stiffness distribution.","tyreLoadTransferSection"],["Tyre Temperature","Analyze inside/middle/outside tread temperature balance.","tyreTemperatureSection"]]},
  {category:"Suspension",icon:"🔩",tools:[["Spring Rate","Calculate wheel rate from spring rate and motion ratio.","springRateSection"],["Wheel Rate","Calculate wheel rate from spring rate and motion ratio.","wheelRateSection"],["Ride Frequency","Estimate suspension natural frequency.","rideFrequencySection"],["Damper","Estimate critical and target damping coefficients.","damperSection"],["Roll Stiffness","Estimate axle and total roll stiffness.","rollStiffnessSection"],["CG Height","Estimate CG height from measured load transfer.","cgHeightSection"],["Weight Distribution","Convert static front/rear weight distribution into axle loads.","weightDistributionSection"]]},
  {category:"Powertrain",icon:"⚙️",tools:[["Gear Ratio","Calculate wheel RPM and theoretical vehicle speed.","gearRatioSection"],["Fuel Consumption","Estimate fuel per lap, session use and remaining fuel.","fuelConsumptionSection"]]},
  {category:"Telemetry & Race Analysis",icon:"📡",tools:[["Speed Telemetry","View the speed trace from the active session.","speedTelemetry"],["Lap Comparison","Compare current lap, best lap and delta.","lapComparisonPanel"],["Performance Analysis","Review completed laps, average, fastest lap and consistency.","performanceAnalysis"],["Race Insights","Live rule-based interpretation of vehicle telemetry.","raceInsights"],["AI Race Engineer","Receive telemetry-based engineering guidance.","aiRaceEngineerPanel"]]}
];
let activeToolCategory = "All";


/*
 * This is a topic/metadata index, not a full-text transcription of external
 * rulebooks. Open the official source for exact, applicable rule wording.
 */
const RULEBOOK_TOPIC_INDEX = {
  fs: ["brake","brakes","braking","brake pedal","brake system","brake test","master cylinder","caliper","rotor","disc","suspension","steering","tyre","tire","wheel","aerodynamics","aero","downforce","accumulator","battery","tractive system","electrical","ev","scrutineering","chassis","frame","cockpit","driver","safety","rain","noise","powertrain","motor","shutdown","insulation","ground clearance","cost","design","endurance","skidpad","autocross","efficiency"],
  fsg: ["brake","brakes","braking","brake pedal","brake system","master cylinder","caliper","rotor","disc","suspension","steering","tyre","tire","wheel","aerodynamics","aero","downforce","accumulator","battery","tractive system","electrical","ev","scrutineering","chassis","frame","cockpit","driver","safety","powertrain","motor","shutdown","ground clearance","design","endurance","skidpad","autocross"],
  f1: ["brake","brakes","braking","brake system","brake-by-wire","suspension","steering","tyre","tire","wheel","aerodynamics","aero","downforce","drag","floor","wing","power unit","engine","ers","energy recovery","fuel","safety","crash","halo","cockpit","sporting","technical","parc ferme","pit lane","penalty","qualifying"],
  nascar: ["brake","brakes","braking","brake system","suspension","steering","tyre","tire","wheel","aerodynamics","aero","downforce","engine","powertrain","safety","roll cage","stock car","competition","technical","pit road","inspection"],
  indycar: ["brake","brakes","braking","brake system","suspension","steering","tyre","tire","wheel","aerodynamics","aero","downforce","engine","hybrid","powertrain","safety","chassis","cockpit","technical","sporting","pit lane"],
  daytona: ["brake","brakes","braking","aerodynamics","aero","downforce","drag","drafting","superspeedway","nascar","safety","stock car","technical","competition","tyre","tire","engine"],
  fe: ["brake","brakes","braking","brake-by-wire","suspension","steering","tyre","tire","aerodynamics","aero","downforce","battery","accumulator","energy","regeneration","regen","motor","powertrain","inverter","safety","technical","sporting","charging","attack mode"]
};

function rulebookEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}

function renderRulebooks() {
  const grid = document.getElementById("rulebookGrid");
  const searchInput = document.getElementById("rulebookSearch");
  const seriesInput = document.getElementById("rulebookSeries");
  if (!grid || !searchInput || !seriesInput) return;

  const query = searchInput.value.trim().toLowerCase();
  const tokens = query.split(/\s+/).filter(Boolean);
  const selectedSeries = seriesInput.value;
  const matches = RULEBOOKS.filter(book => {
    if (selectedSeries !== "all" && book.id !== selectedSeries) return false;
    const corpus = [
      book.series, book.title, book.version, book.description,
      ...(book.tags || []), ...(RULEBOOK_TOPIC_INDEX[book.id] || [])
    ].join(" ").toLowerCase();
    return tokens.every(token => corpus.includes(token));
  });

  let status = document.getElementById("rulebookResultsStatus");
  if (!status) {
    status = document.createElement("p");
    status.id = "rulebookResultsStatus";
    status.className = "rulebook-note";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    grid.before(status);
  }

  status.textContent = query
    ? matches.length + " source " + (matches.length === 1 ? "document" : "documents") +
      " matched “" + searchInput.value.trim() + "”. Search covers indexed topics and document metadata, not the full text of linked regulations."
    : matches.length + " official source " + (matches.length === 1 ? "document" : "documents") +
      " available. Search by topic to find relevant source documents.";

  if (!matches.length) {
    grid.innerHTML = '<div class="rulebook-empty">No source documents matched that search. Try a broader term such as brake, safety, aero, battery or suspension.</div>';
    return;
  }

  grid.innerHTML = matches.map(book =>
    '<article class="rulebook-card">' +
      '<span class="series">' + rulebookEscape(book.series) + '</span>' +
      '<h3>' + rulebookEscape(book.title) + '</h3>' +
      '<p>' + rulebookEscape(book.description) + '</p>' +
      '<div class="rulebook-meta"><span class="rulebook-tag">' + rulebookEscape(book.version) + '</span>' +
      (book.tags || []).map(tag => '<span class="rulebook-tag">' + rulebookEscape(tag) + '</span>').join("") +
      '</div><div class="rulebook-actions">' +
      '<a href="' + rulebookEscape(book.url) + '" target="_blank" rel="noopener noreferrer">Open regulation</a>' +
      '<a class="secondary" href="' + rulebookEscape(book.official) + '" target="_blank" rel="noopener noreferrer">Official hub</a>' +
      '</div></article>'
  ).join("");
}

function renderToolbox() {
  const grid = document.getElementById("allToolsGrid");
  const search = document.getElementById("allToolsSearch");
  const chips = document.getElementById("toolCategoryChips");
  const count = document.getElementById("allToolsCount");
  if (!grid || !search || !chips || !count) return;

  const categories = ["All", ...TOOLBOX.map(group => group.category)];
  chips.innerHTML = categories.map(category =>
    '<button type="button" class="tool-chip' + (activeToolCategory === category ? " active" : "") +
    '" data-tool-category="' + rulebookEscape(category) + '">' + rulebookEscape(category) + '</button>'
  ).join("");

  const query = search.value.trim().toLowerCase();
  const visible = TOOLBOX.flatMap(group => {
    if (activeToolCategory !== "All" && group.category !== activeToolCategory) return [];
    return group.tools
      .filter(([name, description]) => (name + " " + description + " " + group.category).toLowerCase().includes(query))
      .map(([name, description, target]) => ({name, description, target, category:group.category, icon:group.icon}));
  });

  count.textContent = visible.length + " TOOL" + (visible.length === 1 ? "" : "S");
  grid.innerHTML = visible.length ? visible.map(tool =>
    '<article class="tool-card"><div class="tool-card-top"><span class="tool-card-category">' +
    rulebookEscape(tool.category) + '</span><span>' + tool.icon + '</span></div><h3>' +
    rulebookEscape(tool.name) + '</h3><p>' + rulebookEscape(tool.description) +
    '</p><button type="button" class="open-tool-button" data-tool-target="' +
    rulebookEscape(tool.target) + '">Open tool</button></article>'
  ).join("") : '<div class="tool-empty">No tools match this search. Try another term or choose All.</div>';
}

function setMainView(view) {
  const allTools = document.getElementById("allToolsSection");
  const rulebook = document.getElementById("rulebookSection");
  const paddock = document.getElementById("paddockNewsSection");
  const cards = document.querySelector(".cards");
  const sessionControls = document.querySelector(".session-controls");
  const toolNavigation = document.querySelector("#toolNavigation");
  const mainContent = document.querySelectorAll(".cards, .telemetry-section, .calculator-section, .status, .timer, #sessionButton, .session-controls, .engineering-upgrades, .tool-category-title, #paddockNewsSection, #aeroLabSection, #telemetryImportPanel");

  mainContent.forEach(el => { el.hidden = true; });
  document.querySelectorAll(".engineering-upgrades > .upgrade-panel").forEach(el => { el.hidden = true; });
  if (allTools) allTools.hidden = true;
  if (rulebook) rulebook.hidden = true;
  if (paddock) paddock.hidden = true;
  if (toolNavigation) toolNavigation.hidden = true;

  if (view === "dashboard") {
    if (cards) cards.hidden = false;
    if (sessionControls) sessionControls.hidden = false;
    document.getElementById("phase2Dashboard")?.removeAttribute("hidden");
  }

  if (view === "setup") {
    document.getElementById("telemetrySourcePanel")?.removeAttribute("hidden");
    document.getElementById("setupManagerPanel")?.removeAttribute("hidden");
    document.getElementById("integratedModelPanel")?.removeAttribute("hidden");
    document.querySelector(".engineering-upgrades")?.removeAttribute("hidden");
    if (sessionControls) sessionControls.hidden = false;
  }

  if (view === "telemetry") {
    document.querySelectorAll(".telemetry-section").forEach(el => { el.hidden = false; });
    document.getElementById("telemetrySourcePanel")?.removeAttribute("hidden");
    document.querySelector(".engineering-upgrades")?.removeAttribute("hidden");
  }

  if (view === "analysis") {
    ["trackAnalysisPanel", "lapComparisonPanel", "performanceAnalysis", "raceInsights", "aiRaceEngineerPanel"].forEach(id => {
      document.getElementById(id)?.removeAttribute("hidden");
    });
    document.querySelector(".engineering-upgrades")?.removeAttribute("hidden");
    document.querySelectorAll(".insights-section, .performance-analysis-section, .lap-comparison-section, .ai-race-engineer-section").forEach(el => { el.hidden = false; });
  }

  if (view === "engineering-tools") {
    if (allTools) allTools.hidden = false;
    if (toolNavigation) toolNavigation.hidden = false;
    renderToolbox();
  }

  if (view === "rulebooks") {
    if (rulebook) rulebook.hidden = false;
  }

  if (view === "import") {
    const panel = document.getElementById("telemetryImportPanel");
    if (panel) { panel.hidden = false; panel.scrollIntoView({behavior:"smooth",block:"start"}); }
  }

  if (view === "aero") {
    const section = document.getElementById("aeroLabSection");
    if (section) { section.hidden = false; section.scrollIntoView({behavior:"smooth",block:"start"}); }
  }

  if (view === "paddock") {
    if (paddock) paddock.hidden = false;
    window.initPaddockNews?.();
  }

  document.querySelectorAll(".main-tab").forEach(tab => tab.classList.toggle("active", tab.dataset.view === view));
  window.scrollTo({top:0, behavior:"smooth"});
}

function openTool(target) { showEngineeringTool(target); }

function showEngineeringTool(target) {
  setMainView("engineering-tools");
  const allTools = document.getElementById("allToolsSection");
  if (allTools) allTools.hidden = true;
  document.querySelectorAll(".calculator-section, .telemetry-section").forEach(el => { el.hidden = true; });
  document.querySelectorAll(".tool-category-title").forEach(el => el.remove());
  const section = target === "speedTelemetry"
    ? document.getElementById("speedChart")?.closest(".telemetry-section")
    : document.getElementById(target);
  if (!section) return;
  section.hidden = false;
  section.scrollIntoView({behavior:"smooth", block:"start"});
}

window.setMainView = setMainView;

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("rulebookSection")?.setAttribute("hidden", "");
  document.querySelectorAll(".main-tab").forEach(tab => tab.addEventListener("click", () => setMainView(tab.dataset.view)));
  renderRulebooks();
  requestAnimationFrame(() => setMainView("dashboard"));
  document.getElementById("rulebookSearch")?.addEventListener("input", renderRulebooks);
  document.getElementById("rulebookSeries")?.addEventListener("change", renderRulebooks);
  document.getElementById("allToolsSearch")?.addEventListener("input", renderToolbox);
  document.getElementById("toolCategoryChips")?.addEventListener("click", event => { const chip=event.target.closest("[data-tool-category]"); if (!chip) return; activeToolCategory=chip.dataset.toolCategory; renderToolbox(); });
  document.getElementById("allToolsGrid")?.addEventListener("click", event => { const button=event.target.closest("[data-tool-target]"); if (button) openTool(button.dataset.toolTarget); });
});