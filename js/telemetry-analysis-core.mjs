const DEFAULT_LIMITS = {
  speedKmh: [0, 500],
  rpm: [0, 30000],
  throttlePercent: [0, 100],
  brakePercent: [0, 100],
  gear: [0, 20],
  lateralG: [-8, 8],
  longitudinalG: [-8, 8],
  steeringDeg: [-1080, 1080]
};

const finite = value => value !== null && value !== undefined && String(value).trim() !== "" && Number.isFinite(Number(value));
const numeric = value => finite(value) ? Number(value) : null;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const max = values => values.length ? Math.max(...values) : null;
const min = values => values.length ? Math.min(...values) : null;
const percentile = (values, p) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
};

export function validateTelemetryRows(rows) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(rows) || rows.length < 2) {
    return { valid: false, errors: ["At least two telemetry samples are required."], warnings, stats: {} };
  }
  const times = rows.map(row => numeric(row.timeSeconds));
  if (times.some(value => value === null || value < 0)) errors.push("Every sample must have a non-negative time value.");
  const speeds = rows.map(row => numeric(row.speedKmh));
  if (speeds.some(value => value === null || value < 0 || value > 500)) errors.push("Speed contains missing or implausible values (expected 0–500 km/h).");
  const validTimes = times.filter(value => value !== null);
  const deltas = [];
  for (let i = 1; i < validTimes.length; i++) deltas.push(validTimes[i] - validTimes[i - 1]);
  const duplicates = deltas.filter(delta => delta === 0).length;
  const outOfOrder = deltas.filter(delta => delta < 0).length;
  const gaps = deltas.filter(delta => delta > 2).length;
  if (duplicates) warnings.push(`${duplicates} duplicate timestamp(s) detected.`);
  if (outOfOrder) warnings.push(`${outOfOrder} out-of-order timestamp(s) detected.`);
  if (gaps) warnings.push(`${gaps} time gap(s) greater than 2 seconds detected.`);
  for (const [field, [low, high]] of Object.entries(DEFAULT_LIMITS)) {
    const values = rows.map(row => numeric(row[field])).filter(value => value !== null);
    const invalid = values.filter(value => value < low || value > high).length;
    if (invalid) warnings.push(`${invalid} ${field} sample(s) fall outside the expected range ${low} to ${high}.`);
  }
  const intervals = deltas.filter(delta => delta > 0);
  const medianInterval = percentile(intervals, 0.5);
  if (medianInterval !== null && medianInterval > 1) warnings.push("Sampling interval exceeds 1 second; short driver inputs and braking events may be missed.");
  if (!rows.some(row => finite(row.throttlePercent)) || !rows.some(row => finite(row.brakePercent))) {
    warnings.push("Throttle and/or brake channels are missing; pedal-transition analysis will be limited.");
  }
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      samples: rows.length,
      durationSeconds: validTimes.length ? Math.max(...validTimes) - Math.min(...validTimes) : null,
      medianSampleIntervalSeconds: medianInterval,
      duplicateTimestamps: duplicates,
      outOfOrderTimestamps: outOfOrder,
      gapsOverTwoSeconds: gaps
    }
  };
}

export function segmentTelemetryLaps(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const hasLapNumbers = rows.some(row => finite(row.lapNumber));
  if (hasLapNumbers) {
    const groups = new Map();
    for (const row of rows) {
      if (!finite(row.lapNumber)) continue;
      const key = Number(row.lapNumber);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([lapNumber, samples]) => ({
      lapNumber,
      source: "explicit lap channel",
      samples: samples.sort((a, b) => a.timeSeconds - b.timeSeconds)
    })).filter(lap => lap.samples.length >= 3);
  }

  const hasDistance = rows.some(row => finite(row.distanceM));
  if (!hasDistance) return [{
    lapNumber: 1,
    source: "whole recording (no lap channel or distance reset)",
    samples: [...rows].sort((a, b) => a.timeSeconds - b.timeSeconds)
  }];

  const laps = [];
  let current = [];
  let previousDistance = null;
  let lapNumber = 1;
  for (const row of [...rows].sort((a, b) => a.timeSeconds - b.timeSeconds)) {
    const distance = numeric(row.distanceM);
    if (distance !== null && previousDistance !== null && distance < previousDistance - 5 && current.length >= 3) {
      laps.push({ lapNumber, source: "distance reset heuristic", samples: current });
      lapNumber++;
      current = [];
    }
    current.push(row);
    if (distance !== null) previousDistance = distance;
  }
  if (current.length >= 3) laps.push({ lapNumber, source: "distance reset heuristic", samples: current });
  return laps.length ? laps : [{
    lapNumber: 1,
    source: "whole recording (distance reset not detected)",
    samples: [...rows].sort((a, b) => a.timeSeconds - b.timeSeconds)
  }];
}

function detectBrakingEvents(samples) {
  const events = [];
  let active = [];
  const finish = () => {
    if (!active.length) return;
    const speeds = active.map(row => numeric(row.speedKmh)).filter(value => value !== null);
    const brake = active.map(row => numeric(row.brakePercent)).filter(value => value !== null);
    const lateral = active.map(row => numeric(row.lateralG)).filter(value => value !== null).map(Math.abs);
    const start = active[0];
    const end = active[active.length - 1];
    events.push({
      index: events.length + 1,
      startTimeSeconds: start.timeSeconds,
      endTimeSeconds: end.timeSeconds,
      durationSeconds: Math.max(0, end.timeSeconds - start.timeSeconds),
      entrySpeedKmh: speeds[0] ?? null,
      minimumSpeedKmh: min(speeds),
      exitSpeedKmh: speeds[speeds.length - 1] ?? null,
      peakBrakePercent: max(brake),
      peakLateralG: max(lateral)
    });
    active = [];
  };
  for (const sample of samples) {
    const brake = numeric(sample.brakePercent);
    if (brake !== null && brake >= 20) active.push(sample);
    else finish();
  }
  finish();
  return events;
}

function enrichLap(lap) {
  const samples = [...lap.samples].sort((a, b) => a.timeSeconds - b.timeSeconds);
  const firstTime = samples[0]?.timeSeconds ?? 0;
  const lastTime = samples[samples.length - 1]?.timeSeconds ?? firstTime;
  const explicitLapTimes = samples.map(row => numeric(row.lapTimeSeconds)).filter(value => value !== null);
  const duration = explicitLapTimes.length ? max(explicitLapTimes) : lastTime - firstTime;
  const distances = samples.map(row => numeric(row.distanceM)).filter(value => value !== null);
  const distanceM = distances.length > 1 ? max(distances) - min(distances) : null;
  const speeds = samples.map(row => numeric(row.speedKmh)).filter(value => value !== null);
  const throttle = samples.map(row => numeric(row.throttlePercent)).filter(value => value !== null);
  const brake = samples.map(row => numeric(row.brakePercent)).filter(value => value !== null);
  const lateral = samples.map(row => numeric(row.lateralG)).filter(value => value !== null);
  const longitudinal = samples.map(row => numeric(row.longitudinalG)).filter(value => value !== null);
  const overlap = samples.filter(row => numeric(row.brakePercent) >= 20 && numeric(row.throttlePercent) >= 20).length;
  const coasting = samples.filter(row => numeric(row.brakePercent) !== null && numeric(row.brakePercent) < 5 && numeric(row.throttlePercent) !== null && numeric(row.throttlePercent) < 5 && numeric(row.speedKmh) > 10).length;
  const brakingEvents = detectBrakingEvents(samples);
  const startDistance = distances.length ? min(distances) : null;
  const endDistance = distances.length ? max(distances) : null;
  const sectors = [];
  const sectorCount = 5;
  for (let index = 0; index < sectorCount; index++) {
    const lower = index / sectorCount * 100;
    const upper = (index + 1) / sectorCount * 100;
    const sectorSamples = samples.filter(row => {
      const progress = explicitLapTimes.length && duration > 0
        ? (numeric(row.lapTimeSeconds) ?? 0) / duration * 100
        : (row.timeSeconds - firstTime) / Math.max(0.001, lastTime - firstTime) * 100;
      return progress >= lower && (index === sectorCount - 1 ? progress <= upper : progress < upper);
    });
    if (!sectorSamples.length) continue;
    const sectorSpeeds = sectorSamples.map(row => numeric(row.speedKmh)).filter(value => value !== null);
    const sectorBrake = sectorSamples.map(row => numeric(row.brakePercent)).filter(value => value !== null);
    const sectorThrottle = sectorSamples.map(row => numeric(row.throttlePercent)).filter(value => value !== null);
    const brakingSamples = sectorSamples.filter(row => numeric(row.brakePercent) >= 20);
    const brakingStart = brakingSamples[0];
    const throttlePickup = sectorSamples.find(row => numeric(row.throttlePercent) >= 80);
    sectors.push({
      index: index + 1,
      progressStart: lower,
      progressEnd: upper,
      sampleCount: sectorSamples.length,
      averageSpeedKmh: mean(sectorSpeeds),
      minimumSpeedKmh: min(sectorSpeeds),
      maximumSpeedKmh: max(sectorSpeeds),
      peakBrakePercent: max(sectorBrake),
      averageThrottlePercent: mean(sectorThrottle),
      brakingStartTimeSeconds: brakingStart ? brakingStart.timeSeconds - firstTime : null,
      throttlePickupTimeSeconds: throttlePickup ? throttlePickup.timeSeconds - firstTime : null,
      lateralGPeak: max(sectorSamples.map(row => Math.abs(numeric(row.lateralG) ?? 0))),
      longitudinalGMin: min(sectorSamples.map(row => numeric(row.longitudinalG)).filter(value => value !== null)),
      label: `Sector ${index + 1}`
    });
  }
  return {
    lapNumber: lap.lapNumber,
    source: lap.source,
    sampleCount: samples.length,
    durationSeconds: duration,
    distanceM: distanceM !== null && Number.isFinite(distanceM) ? distanceM : null,
    averageSpeedKmh: mean(speeds),
    topSpeedKmh: max(speeds),
    minimumSpeedKmh: min(speeds),
    p95SpeedKmh: percentile(speeds, 0.95),
    averageThrottlePercent: mean(throttle),
    peakBrakePercent: max(brake),
    peakLateralG: max(lateral.map(Math.abs)),
    peakLongitudinalG: max(longitudinal.map(Math.abs)),
    brakeThrottleOverlapPercent: samples.length ? overlap / samples.length * 100 : 0,
    coastingPercent: samples.length ? coasting / samples.length * 100 : 0,
    brakingEvents,
    startDistanceM: startDistance,
    endDistanceM: endDistance,
    sectors,
    samples
  };
}

export function analyzeTelemetry(rows) {
  const validation = validateTelemetryRows(rows);
  if (!validation.valid) return { validation, laps: [], recommendations: [] };
  const laps = segmentTelemetryLaps(rows).map(enrichLap);
  const recommendations = [];
  const bestLap = laps.filter(lap => lap.durationSeconds > 0).sort((a, b) => a.durationSeconds - b.durationSeconds)[0] ?? null;
  const overlap = laps.reduce((sum, lap) => sum + lap.brakeThrottleOverlapPercent, 0) / Math.max(1, laps.length);
  const coast = laps.reduce((sum, lap) => sum + lap.coastingPercent, 0) / Math.max(1, laps.length);
  if (overlap > 5) recommendations.push({
    severity: "review",
    title: "Brake/throttle overlap detected",
    detail: `Brake and throttle are both above 20% in approximately ${overlap.toFixed(1)}% of samples. Inspect the trace before changing setup; this can be intentional in some driving phases.`
  });
  if (coast > 12) recommendations.push({
    severity: "review",
    title: "Extended coasting detected",
    detail: `Approximately ${coast.toFixed(1)}% of samples have both pedals below 5% while speed exceeds 10 km/h. Review these zones for avoidable coast time.`
  });
  const highLateral = max(laps.map(lap => lap.peakLateralG).filter(value => value !== null));
  if (highLateral !== null && highLateral > 2.5) recommendations.push({
    severity: "check",
    title: "High lateral acceleration sample",
    detail: `Peak measured lateral acceleration is ${highLateral.toFixed(2)} g. Verify sensor calibration, axis convention and tyre/load assumptions.`
  });
  if (!recommendations.length) recommendations.push({
    severity: "info",
    title: "No high-confidence issue identified",
    detail: "The available channels do not show a strong rule-based warning. This is not proof that the setup or driving is optimal."
  });
  return { validation, laps, bestLap, recommendations };
}

export function compareTelemetryLaps(lapA, lapB) {
  if (!lapA || !lapB) return null;
  const delta = lapB.durationSeconds - lapA.durationSeconds;
  const fields = ["topSpeedKmh", "averageSpeedKmh", "peakBrakePercent", "peakLateralG"];
  const metrics = Object.fromEntries(fields.map(field => [
    field,
    Number.isFinite(lapA[field]) && Number.isFinite(lapB[field]) ? lapB[field] - lapA[field] : null
  ]));
  const sectorDeltas = lapA.sectors.map((sectorA, index) => {
    const sectorB = lapB.sectors[index];
    return sectorB ? {
      sector: sectorA.index,
      averageSpeedDeltaKmh: Number.isFinite(sectorA.averageSpeedKmh) && Number.isFinite(sectorB.averageSpeedKmh)
        ? sectorB.averageSpeedKmh - sectorA.averageSpeedKmh : null,
      minimumSpeedDeltaKmh: Number.isFinite(sectorA.minimumSpeedKmh) && Number.isFinite(sectorB.minimumSpeedKmh)
        ? sectorB.minimumSpeedKmh - sectorA.minimumSpeedKmh : null
    } : null;
  }).filter(Boolean);
  return { lapTimeDeltaSeconds: delta, metrics, sectorDeltas };
}
