const $ = (id) => document.getElementById(id);
let thermalChart = null;

const INPUTS = [
  ["thMass", "Vehicle mass", 100, 1500],
  ["thSpeed", "Reference speed", 5, 250],
  ["thDecel", "Braking deceleration", 0.1, 3],
  ["thBrakeInterval", "Brake interval", 5, 180],
  ["thBrakeDuration", "Brake duration", 0.5, 12],
  ["thFrontShare", "Front brake share", 30, 85],
  ["thDuration", "Simulation duration", 1, 60],
  ["thAmbient", "Ambient temperature", -10, 50],
  ["thMotorLoss", "Motor losses", 0, 30],
  ["thBatteryLoss", "Battery losses", 0, 15],
  ["thTyreHeat", "Tyre heat", 0, 5],
  ["thRadiatorUA", "Radiator UA", 10, 1500],
  ["thCoolantMass", "Coolant mass", 0.5, 20],
  ["thRotorMass", "Rotor mass", 1, 15],
  ["thFrontLimit", "Front rotor limit", 100, 1200],
  ["thRearLimit", "Rear rotor limit", 100, 1200],
  ["thMotorLimit", "Motor limit", 60, 250],
  ["thBatteryLimit", "Battery limit", 30, 100],
  ["thCoolantLimit", "Coolant limit", 40, 150],
  ["thTyreLimit", "Tyre limit", 40, 180]
];

const COMPONENTS = [
  { key: "frontRotor", label: "Front brake rotor", limit: "thFrontLimit" },
  { key: "rearRotor", label: "Rear brake rotor", limit: "thRearLimit" },
  { key: "motor", label: "Motor bulk temperature", limit: "thMotorLimit" },
  { key: "battery", label: "Battery pack", limit: "thBatteryLimit" },
  { key: "coolant", label: "Coolant", limit: "thCoolantLimit" },
  { key: "tyre", label: "Tyre", limit: "thTyreLimit" }
];

function readInputs() {
  const values = {};
  for (const [id, label, min, max] of INPUTS) {
    const el = $(id);
    const value = el ? Number(el.value) : NaN;
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new Error(`${label} must be between ${min} and ${max}.`);
    }
    values[id] = value;
  }
  if (values.thBrakeDuration >= values.thBrakeInterval) {
    throw new Error("Brake event duration must be shorter than its interval.");
  }
  return values;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const celsiusToKelvin = (c) => c + 273.15;
const radiation = (temperatureC, ambientC, area, emissivity = 0.8) => {
  const sigma = 5.670374419e-8;
  return emissivity * sigma * area *
    (Math.pow(celsiusToKelvin(temperatureC), 4) - Math.pow(celsiusToKelvin(ambientC), 4));
};

export function simulateThermalCycle(p) {
  const dt = 0.25;
  const duration = p.thDuration * 60;
  const steps = Math.ceil(duration / dt);
  const ambient = p.thAmbient;
  const speed = p.thSpeed / 3.6;
  const deceleration = p.thDecel * 9.81;
  const frontShare = p.thFrontShare / 100;
  const rearShare = 1 - frontShare;
  const brakeActive = p.thBrakeDuration;
  const brakeInterval = p.thBrakeInterval;
  const rotorMass = p.thRotorMass;
  const rotorCp = 460;
  const rotorArea = 0.22;
  const tyreMass = 10;
  const tyreCp = 1800;
  const tyreArea = 0.48;
  const motorCapacity = 12 * 500;
  const batteryCapacity = 35 * 900;
  const coolantCapacity = p.thCoolantMass * 3800;
  const motorCoolantUA = 105;
  const batteryCoolantUA = 48;
  const motorAmbientUA = 12;
  const batteryAmbientUA = 7;
  const airSpeedFactor = 0.25 + 0.75 * clamp(p.thSpeed / 80, 0.1, 1.5);
  const radiatorUA = p.thRadiatorUA * airSpeedFactor;
  const frontBrakePower = p.thMass * deceleration * speed * frontShare * 0.90 / 2;
  const rearBrakePower = p.thMass * deceleration * speed * rearShare * 0.90 / 2;
  const motorHeat = p.thMotorLoss * 1000;
  const batteryHeat = p.thBatteryLoss * 1000;
  const tyreHeat = p.thTyreHeat * 1000;

  const state = {
    frontRotor: ambient, rearRotor: ambient, motor: ambient,
    battery: ambient, coolant: ambient, tyre: ambient
  };
  const peaks = Object.fromEntries(Object.keys(state).map(key => [key, { temperature: ambient, time: 0 }]));
  const firstLimitCrossing = {};
  const samples = { time: [], frontRotor: [], rearRotor: [], motor: [], battery: [], coolant: [], tyre: [] };
  const sampleEvery = Math.max(1, Math.round(2 / dt));

  for (let i = 0; i <= steps; i++) {
    const time = i * dt;
    const cycleTime = time % brakeInterval;
    const braking = cycleTime < brakeActive;
    const qFront = braking ? frontBrakePower : 0;
    const qRear = braking ? rearBrakePower : 0;

    const frontH = 32 + 4.8 * speed;
    const rearH = 32 + 4.8 * speed;
    const tyreH = 20 + 3.2 * speed;
    const frontLoss = frontH * rotorArea * (state.frontRotor - ambient) +
      radiation(state.frontRotor, ambient, rotorArea);
    const rearLoss = rearH * rotorArea * (state.rearRotor - ambient) +
      radiation(state.rearRotor, ambient, rotorArea);
    const tyreLoss = tyreH * tyreArea * (state.tyre - ambient) +
      radiation(state.tyre, ambient, tyreArea, 0.92);

    const motorToCoolant = motorCoolantUA * (state.motor - state.coolant);
    const batteryToCoolant = batteryCoolantUA * (state.battery - state.coolant);
    const motorToAmbient = motorAmbientUA * (state.motor - ambient);
    const batteryToAmbient = batteryAmbientUA * (state.battery - ambient);
    const radiatorLoss = radiatorUA * (state.coolant - ambient);

    const rates = {
      frontRotor: (qFront - frontLoss) / (rotorMass * rotorCp),
      rearRotor: (qRear - rearLoss) / (rotorMass * rotorCp),
      tyre: (tyreHeat - tyreLoss) / (tyreMass * tyreCp),
      motor: (motorHeat - motorToCoolant - motorToAmbient) / motorCapacity,
      battery: (batteryHeat - batteryToCoolant - batteryToAmbient) / batteryCapacity,
      coolant: (motorToCoolant + batteryToCoolant - radiatorLoss) / coolantCapacity
    };

    if (i === steps) {
      samples.time.push(Number((time / 60).toFixed(3)));
      for (const key of Object.keys(state)) samples[key].push(Number(state[key].toFixed(2)));
      break;
    }
    for (const key of Object.keys(state)) {
      state[key] += rates[key] * dt;
      if (!Number.isFinite(state[key])) throw new Error("The model became numerically unstable. Check the input values.");
    }

    const nextTime = time + dt;
    for (const component of COMPONENTS) {
      const value = state[component.key];
      if (value > peaks[component.key].temperature) {
        peaks[component.key] = { temperature: value, time: nextTime };
      }
      const limit = p[component.limit];
      if (firstLimitCrossing[component.key] === undefined && value >= limit) {
        firstLimitCrossing[component.key] = nextTime;
      }
    }

    if (i % sampleEvery === 0 || i === steps - 1) {
      samples.time.push(Number((nextTime / 60).toFixed(3)));
      for (const key of Object.keys(state)) samples[key].push(Number(state[key].toFixed(2)));
    }
  }

  return { samples, peaks, firstLimitCrossing, durationMinutes: p.thDuration, assumptions: {
    timeStepSeconds: dt, rotorSpecificHeat: rotorCp, tyreSpecificHeat: tyreCp,
    motorThermalCapacityJPerK: motorCapacity, batteryThermalCapacityJPerK: batteryCapacity,
    motorToCoolantUA: motorCoolantUA, batteryToCoolantUA: batteryCoolantUA,
    radiatorUAAtReferenceAirflow: p.thRadiatorUA
  }};
}

function renderResults(result, p) {
  const ids = {
    frontRotor: "thPeakFront", rearRotor: "thPeakRear", motor: "thPeakMotor",
    battery: "thPeakBattery", coolant: "thPeakCoolant", tyre: "thPeakTyre"
  };
  const warnings = [];
  for (const component of COMPONENTS) {
    const peak = result.peaks[component.key];
    const limit = p[component.limit];
    $(ids[component.key]).textContent = `${peak.temperature.toFixed(1)} °C`;
    const crossedAt = result.firstLimitCrossing[component.key];
    if (crossedAt !== undefined) {
      warnings.push(`${component.label}: exceeded ${limit} °C at ${(crossedAt / 60).toFixed(1)} min (peak ${peak.temperature.toFixed(1)} °C).`);
    } else {
      warnings.push(`${component.label}: within limit; ${(limit - peak.temperature).toFixed(1)} °C peak margin.`);
    }
  }

  const exceeded = COMPONENTS.filter(c => result.firstLimitCrossing[c.key] !== undefined);
  const warningsEl = $("thermalWarnings");
  warningsEl.replaceChildren();
  for (const message of warnings) {
    const line = document.createElement("p");
    line.textContent = message;
    line.className = exceeded.some(c => message.startsWith(c.label)) ? "thermal-warning-line is-hot" : "thermal-warning-line";
    warningsEl.appendChild(line);
  }
  const badge = $("thermalRunBadge");
  badge.textContent = exceeded.length ? `${exceeded.length} LIMIT ALERT${exceeded.length > 1 ? "S" : ""}` : "ALL LIMITS MET";
  badge.dataset.state = exceeded.length ? "warning" : "success";
  $("thermalStatus").textContent = `Completed ${result.durationMinutes}-minute transient simulation at ${result.assumptions.timeStepSeconds} s time steps. This is a lumped-parameter estimate, not CFD/FEA.`;
  $("thermalStatus").dataset.state = exceeded.length ? "warning" : "success";

  if (thermalChart) thermalChart.destroy();
  const canvas = $("thermalTemperatureChart");
  if (typeof Chart === "undefined") {
    $("thermalStatus").textContent += " Chart.js is unavailable; numerical results are still shown.";
    return;
  }
  thermalChart = new Chart(canvas, {
    type: "line",
    data: {
      labels: result.samples.time,
      datasets: [
        ["Front rotor", "frontRotor"], ["Rear rotor", "rearRotor"],
        ["Motor bulk", "motor"], ["Battery pack", "battery"],
        ["Coolant", "coolant"], ["Tyre", "tyre"]
      ].map(([label, key]) => ({
        label, data: result.samples[key], borderWidth: 2,
        pointRadius: 0, tension: 0.16, fill: false
      }))
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { labels: { color: "#cbd5e1", usePointStyle: true } } },
      scales: {
        x: { title: { display: true, text: "Time (min)", color: "#9aa6b5" }, ticks: { color: "#9aa6b5", maxTicksLimit: 10 }, grid: { color: "rgba(142,154,170,.12)" } },
        y: { title: { display: true, text: "Temperature (°C)", color: "#9aa6b5" }, ticks: { color: "#9aa6b5" }, grid: { color: "rgba(142,154,170,.12)" } }
      }
    }
  });
}

function run() {
  const status = $("thermalStatus");
  try {
    status.textContent = "Running transient thermal model…";
    status.dataset.state = "running";
    const inputs = readInputs();
    const result = simulateThermalCycle(inputs);
    renderResults(result, inputs);
  } catch (error) {
    status.textContent = error.message || "Could not run the thermal simulation.";
    status.dataset.state = "error";
  }
}

function init() {
  const tab = $("openThermalLab");
  const section = $("thermalLabSection");
  if (!tab || !section) return;
  tab.addEventListener("click", () => {
    section.hidden = false;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("runThermalSimulation")?.addEventListener("click", run);
  run();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
else init();
