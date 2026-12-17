import test from "node:test";
import assert from "node:assert/strict";

globalThis.document = {
  readyState: "loading",
  addEventListener() {}
};

const { simulateThermalCycle } = await import("../js/thermal-lab.js");

const base = {
  thMass: 300, thSpeed: 80, thDecel: 1.2,
  thBrakeInterval: 35, thBrakeDuration: 3, thFrontShare: 60,
  thDuration: 5, thAmbient: 30, thMotorLoss: 2,
  thBatteryLoss: 0.8, thTyreHeat: 0.25, thRadiatorUA: 220,
  thCoolantMass: 4, thRotorMass: 4.5,
  thFrontLimit: 650, thRearLimit: 600, thMotorLimit: 150,
  thBatteryLimit: 60, thCoolantLimit: 110, thTyreLimit: 100
};

test("thermal solver produces finite component histories and includes the final time", () => {
  const result = simulateThermalCycle(base);
  for (const key of ["frontRotor", "rearRotor", "motor", "battery", "coolant", "tyre"]) {
    assert.ok(result.samples[key].length > 2);
    assert.ok(result.samples[key].every(Number.isFinite));
    assert.ok(result.peaks[key].temperature >= base.thAmbient);
  }
  assert.equal(result.samples.time.at(-1), base.thDuration);
});

test("zero heat input keeps every component at ambient temperature", () => {
  const result = simulateThermalCycle({
    ...base, thMotorLoss: 0, thBatteryLoss: 0, thTyreHeat: 0,
    thBrakeDuration: 0.5, thBrakeInterval: 35, thSpeed: 5,
    thDecel: 0.1
  });
  for (const key of ["frontRotor", "rearRotor", "motor", "battery", "coolant", "tyre"]) {
    assert.ok(Math.abs(result.peaks[key].temperature - base.thAmbient) < 1e-8);
  }
});

test("front brake bias shifts brake heating toward the front rotors", () => {
  const balanced = simulateThermalCycle({ ...base, thFrontShare: 50 });
  const frontBiased = simulateThermalCycle({ ...base, thFrontShare: 70 });
  assert.ok(frontBiased.peaks.frontRotor.temperature > balanced.peaks.frontRotor.temperature);
  assert.ok(frontBiased.peaks.rearRotor.temperature < balanced.peaks.rearRotor.temperature);
});

test("stronger radiator cooling reduces coolant peak temperature", () => {
  const weakCooling = simulateThermalCycle({ ...base, thRadiatorUA: 80 });
  const strongCooling = simulateThermalCycle({ ...base, thRadiatorUA: 600 });
  assert.ok(strongCooling.peaks.coolant.temperature < weakCooling.peaks.coolant.temperature);
});

test("higher motor losses increase predicted motor temperature", () => {
  const lowLoss = simulateThermalCycle({ ...base, thMotorLoss: 0.5 });
  const highLoss = simulateThermalCycle({ ...base, thMotorLoss: 4 });
  assert.ok(highLoss.peaks.motor.temperature > lowLoss.peaks.motor.temperature);
});
