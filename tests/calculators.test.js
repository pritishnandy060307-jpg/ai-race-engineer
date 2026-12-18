import test from "node:test";
import assert from "node:assert/strict";

globalThis.document = { addEventListener() {}, querySelector() { return null; } };
const { calculateHumidity, calculateTyreLoadTransfer, calculateDownforce, calculateBrakeBias, calculateInletTurbulence, calculateWeightTransfer } = await import("../js/calculators.js");
const { calculateWheelRate } = await import("../js/engineering-models.js");

test("humidity keeps humidity ratio, mass fraction and absolute humidity distinct", () => {
 const r=calculateHumidity({temperatureC:25,pressurePa:101325,relativeHumidity:0.6});
 assert.ok(r && r.specificHumidity>r.massFraction && r.massFraction>0);
 assert.ok(r.absoluteHumidityKgM3>0.01 && r.absoluteHumidityKgM3<0.02);
 assert.ok(Math.abs(r.absoluteHumidityKgM3-r.vapourPressure/(461.5*298.15))<1e-12);
});
test("humidity rejects absolute-zero and impossible vapour-pressure states", () => {
 assert.equal(calculateHumidity({temperatureC:-273.15,pressurePa:101325,relativeHumidity:0.5}),null);
 assert.equal(calculateHumidity({temperatureC:25,pressurePa:100,relativeHumidity:1}),null);
});
test("tyre load transfer conserves axle loads and satisfies moment equilibrium", () => {
 const m=250, ay=1.2, h=0.3, track=1.2;
 const r=calculateTyreLoadTransfer({mass:m,cgHeight:h,trackWidth:track,lateralAccelG:ay,staticFrontPercent:45,frontRollStiffnessPercent:50});
 assert.ok(r);
 const frontStatic=m*9.81*0.45,rearStatic=m*9.81*0.55;
 assert.ok(Math.abs(r.frontInside+r.frontOutside-frontStatic)<1e-9);
 assert.ok(Math.abs(r.rearInside+r.rearOutside-rearStatic)<1e-9);
 assert.ok(Math.abs(r.frontOutside-r.frontInside-r.frontTransfer)<1e-9);
 assert.ok(Math.abs(r.rearOutside-r.rearInside-r.rearTransfer)<1e-9);
 assert.ok(Math.abs(r.totalAxleTransfer-2*m*ay*9.81*h/track)<1e-9);
});
test("tyre load transfer is symmetric at zero lateral acceleration and rejects wheel lift", () => {
 const r=calculateTyreLoadTransfer({mass:250,cgHeight:0.3,trackWidth:1.2,lateralAccelG:0,staticFrontPercent:45,frontRollStiffnessPercent:50});
 assert.ok(r); assert.equal(r.frontInside,r.frontOutside); assert.equal(r.rearInside,r.rearOutside);
 assert.equal(calculateTyreLoadTransfer({mass:250,cgHeight:0.8,trackWidth:1,lateralAccelG:2.5,staticFrontPercent:45,frontRollStiffnessPercent:50}),null);
});
test("downforce coefficient is a non-negative magnitude", () => {
 assert.equal(calculateDownforce({speedKmh:60,airDensity:1.225,downforceCoefficient:-2,referenceArea:1}),null);
});
test("downforce scales with speed squared", () => {
 const a=calculateDownforce({speedKmh:60,airDensity:1.225,downforceCoefficient:2,referenceArea:1});
 const b=calculateDownforce({speedKmh:120,airDensity:1.225,downforceCoefficient:2,referenceArea:1});
 assert.ok(Math.abs(b.downforceN/a.downforceN-4)<1e-12);
});
test("brake bias rejects a case that unloads the rear axle", () => {
 assert.equal(calculateBrakeBias({mass:250,cgHeight:0.8,wheelbase:1.2,staticFrontPercent:45,decelerationG:2}),null);
});
test("zero turbulence intensity returns finite zero turbulence quantities", () => {
 assert.deepEqual(calculateInletTurbulence({velocity:15,intensityPercent:0,lengthScale:0.1}),{k:0,epsilon:0,omega:0,turbulentViscosity:0});
});
test("weight transfer rejects axle or side lift-off states", () => {
 assert.equal(calculateWeightTransfer({mass:250,cgHeight:0.8,wheelbase:1.2,trackWidth:1,longitudinalAccelG:-2,lateralAccelG:0,staticFrontPercent:45}),null);
 assert.equal(calculateWeightTransfer({mass:250,cgHeight:0.8,wheelbase:1.6,trackWidth:1,longitudinalAccelG:0,lateralAccelG:2,staticFrontPercent:45}),null);
});
test("suspension motion ratio convention gives wheel rate = spring rate / MR squared", () => {
 const r=calculateWheelRate({springRateNPerMm:50,motionRatio:0.8});
 assert.ok(r); assert.ok(Math.abs(r.wheelRateNPerMm-78.125)<1e-12); assert.ok(Math.abs(r.wheelRateNPerM-78125)<1e-8);
 assert.equal(calculateWheelRate({springRateNPerMm:50,motionRatio:0}),null);
});
