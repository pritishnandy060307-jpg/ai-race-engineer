import test from "node:test";
import assert from "node:assert/strict";
import { analyzeTelemetry, compareTelemetryLaps, segmentTelemetryLaps, validateTelemetryRows } from "../js/telemetry-analysis-core.mjs";

function sample(timeSeconds, speedKmh, extra = {}) {
  return { timeSeconds, speedKmh, throttlePercent: 60, brakePercent: 0, lateralG: 0.8, longitudinalG: 0.2, ...extra };
}

test("validates usable telemetry and reports sampling gaps", () => {
  const rows = [sample(0, 10), sample(0.5, 20), sample(3, 30)];
  const result = validateTelemetryRows(rows);
  assert.equal(result.valid, true);
  assert.equal(result.stats.samples, 3);
  assert.equal(result.stats.gapsOverTwoSeconds, 1);
  assert.ok(result.warnings.some(message => message.includes("time gap")));
});

test("rejects missing time and implausible speed", () => {
  const result = validateTelemetryRows([sample(0, 10), { timeSeconds: 1, speedKmh: 900 }]);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
});

test("segments explicit lap channel and computes five progress sectors", () => {
  const rows = [];
  for (let lap = 1; lap <= 2; lap++) {
    for (let i = 0; i < 20; i++) rows.push(sample((lap - 1) * 10 + i * 0.5, 100 + i, { lapNumber: lap, lapTimeSeconds: i * 0.5 }));
  }
  const segments = segmentTelemetryLaps(rows);
  assert.equal(segments.length, 2);
  const result = analyzeTelemetry(rows);
  assert.equal(result.laps.length, 2);
  assert.equal(result.laps[0].sectors.length, 5);
  assert.equal(result.bestLap.lapNumber, 1);
});

test("detects distance resets when lap number is unavailable", () => {
  const rows = [];
  for (let lap = 0; lap < 2; lap++) {
    for (let i = 0; i < 10; i++) rows.push(sample(lap * 10 + i, 80 + i, { distanceM: i * 100 }));
  }
  assert.equal(segmentTelemetryLaps(rows).length, 2);
});

test("compares lap duration and sector metrics", () => {
  const rows = [];
  for (let lap = 1; lap <= 2; lap++) {
    for (let i = 0; i < 20; i++) rows.push(sample((lap - 1) * 10 + i * 0.5, 100 + i - lap, { lapNumber: lap, lapTimeSeconds: i * (lap === 1 ? 0.5 : 0.52) }));
  }
  const result = analyzeTelemetry(rows);
  const comparison = compareTelemetryLaps(result.laps[0], result.laps[1]);
  assert.ok(comparison.lapTimeDeltaSeconds > 0);
  assert.equal(comparison.sectorDeltas.length, 5);
});

test("does not classify missing pedal channels as coasting", () => {
  const rows = [sample(0, 30, { throttlePercent: undefined, brakePercent: undefined }), sample(1, 40, { throttlePercent: undefined, brakePercent: undefined }), sample(2, 50, { throttlePercent: undefined, brakePercent: undefined })];
  const result = analyzeTelemetry(rows);
  assert.equal(result.laps[0].coastingPercent, 0);
  assert.ok(result.validation.warnings.some(message => message.includes("channels are missing")));
});

test("detects contiguous braking events and reports entry/minimum speed", () => {
  const rows = [
    sample(0, 120, { brakePercent: 0 }),
    sample(0.5, 110, { brakePercent: 30 }),
    sample(1, 80, { brakePercent: 75 }),
    sample(1.5, 65, { brakePercent: 55 }),
    sample(2, 70, { brakePercent: 0 }),
    sample(2.5, 85, { brakePercent: 0 })
  ];
  const result = analyzeTelemetry(rows);
  assert.equal(result.laps[0].brakingEvents.length, 1);
  assert.equal(result.laps[0].brakingEvents[0].entrySpeedKmh, 110);
  assert.equal(result.laps[0].brakingEvents[0].minimumSpeedKmh, 65);
  assert.equal(result.laps[0].brakingEvents[0].peakBrakePercent, 75);
});
