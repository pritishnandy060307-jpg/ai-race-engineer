import test from "node:test";
import assert from "node:assert/strict";

// calculators.js also wires a small browser navigation listener at module load.
globalThis.document = { addEventListener() {}, querySelector(selector) { return selector === "#tyreLoadTransferSection" ? {} : null; } };
const {
  calculateHumidity,
  calculateTyreLoadTransfer,
  calculateDownforce,
  calculateBrakeBias
} = await import("../js/calculators.js");

test("humidity returns humidity ratio, mass fraction and absolute humidity with distinct units", () => {
  const result = calculateHumidity({ temperatureC: 25, pressurePa: 101325, relativeHumidity: 0.6 });
  assert.ok(result);
  assert.ok(result.specificHumidity > 0);
  assert.ok(result.massFraction > 0 && result.massFraction < result.specificHumidity);
  assert.ok(result.absoluteHumidityKgM3 > 0.01 && result.absoluteHumidityKgM3 < 0.02);
  assert.ok(Math.abs(result.absoluteHumidityKgM3 - result.vapourPressure / (461.5 * 298.15)) < 1e-12);
});

test("humidity rejects temperatures at or below absolute zero", () => {
  assert.equal(calculateHumidity({ temperatureC: -273.15, pressurePa: 101325, relativeHumidity: 0.5 }), null);
});

test("tyre load transfer conserves each axle's vertical load", () => {
  const result = calculateTyreLoadTransfer({
    mass: 250, cgHeight: 0.3, trackWidth: 1.2,
    lateralAccelG: 1.2, staticFrontPercent: 45,
    frontRollStiffnessPercent: 50
  });
  assert.ok(result);
  const frontStatic = 250 * 9.81 * 0.45;
  const rearStatic = 250 * 9.81 * 0.55;
  assert.ok(Math.abs(result.frontInside + result.frontOutside - frontStatic) < 1e-9);
  assert.ok(Math.abs(result.rearInside + result.rearOutside - rearStatic) < 1e-9);
  assert.ok(Math.abs((result.frontOutside - result.frontInside) - result.frontTransfer) < 1e-9);
  assert.ok(Math.abs((result.rearOutside - result.rearInside) - result.rearTransfer) < 1e-9);
});

test("tyre load transfer is zero and symmetric at zero lateral acceleration", () => {
  const result = calculateTyreLoadTransfer({
    mass: 250, cgHeight: 0.3, trackWidth: 1.2,
    lateralAccelG: 0, staticFrontPercent: 45,
    frontRollStiffnessPercent: 50
  });
  assert.ok(result);
  assert.equal(result.frontInside, result.frontOutside);
  assert.equal(result.rearInside, result.rearOutside);
});

test("downforce scales with velocity squared", () => {
  const base = calculateDownforce({ speedKmh: 60, airDensity: 1.225, liftCoefficient: 2, referenceArea: 1 });
  const double = calculateDownforce({ speedKmh: 120, airDensity: 1.225, liftCoefficient: 2, referenceArea: 1 });
  assert.ok(Math.abs(double.downforceN / base.downforceN - 4) < 1e-12);
});

test("brake bias rejects a braking case that unloads the rear axle", () => {
  assert.equal(calculateBrakeBias({
    mass: 250, cgHeight: 0.8, wheelbase: 1.2,
    staticFrontPercent: 45, decelerationG: 2
  }), null);
});
