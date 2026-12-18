export function calculateGearRatio({ engineRpm, wheelRpm }) {
    if (!Number.isFinite(engineRpm) || !Number.isFinite(wheelRpm) || engineRpm <= 0 || wheelRpm <= 0) return null;
    return engineRpm / wheelRpm;
}

export function calculateWheelRpm({ vehicleSpeedKmh, tyreDiameterM }) {
    if (!Number.isFinite(vehicleSpeedKmh) || !Number.isFinite(tyreDiameterM) || vehicleSpeedKmh < 0 || tyreDiameterM <= 0) return null;
    const speedMs = vehicleSpeedKmh / 3.6;
    return (speedMs / (Math.PI * tyreDiameterM)) * 60;
}

export function calculateVehicleSpeed({ engineRpm, gearRatio, finalDriveRatio, tyreDiameterM }) {
    if (![engineRpm, gearRatio, finalDriveRatio, tyreDiameterM].every(Number.isFinite) || engineRpm < 0 || gearRatio <= 0 || finalDriveRatio <= 0 || tyreDiameterM <= 0) return null;
    const wheelRpm = engineRpm / (gearRatio * finalDriveRatio);
    return wheelRpm * Math.PI * tyreDiameterM / 60 * 3.6;
}

export function calculateInflationLayer({ velocity, lengthScale, viscosity, density, targetYPlus, layers }) {
    if (![velocity, lengthScale, viscosity, density, targetYPlus, layers].every(Number.isFinite) || velocity <= 0 || lengthScale <= 0 || viscosity <= 0 || density <= 0 || targetYPlus <= 0 || layers < 2) return null;
    const Re = density * velocity * lengthScale / viscosity;
    const cf = Math.pow(2 * Math.log10(Re) - 0.65, -2.3);
    const tauW = 0.5 * density * velocity * velocity * cf;
    const uTau = Math.sqrt(tauW / density);
    const yP = targetYPlus * viscosity / (uTau * density);
    const firstLayer = 2 * yP;
    const delta99 = Re < 5e5 ? 4.91 * lengthScale / Math.sqrt(Re) : 0.38 * lengthScale / Math.pow(Re, 0.2);
    const ratioTarget = delta99 / firstLayer;
    const N = Math.round(layers);
    const f = r => Math.pow(r, N) - r * ratioTarget + (ratioTarget - 1);
    const df = r => N * Math.pow(r, N - 1) - ratioTarget;
    let r = 5;
    for (let i = 0; i < 50; i++) {
        const derivative = df(r);
        if (!Number.isFinite(derivative) || Math.abs(derivative) < 1e-12) break;
        const next = r - f(r) / derivative;
        if (!Number.isFinite(next) || next <= 1) break;
        if (Math.abs(next - r) < 1e-10) { r = next; break; }
        r = next;
    }
    if (!(r > 1 && Number.isFinite(r))) r = 1.01;
    return { Re, firstLayer, finalLayer: firstLayer * Math.pow(r, N - 1), delta99, growthRatio: r };
}

export function calculateInletTurbulence({ velocity, intensityPercent, lengthScale }) {
    if (![velocity, intensityPercent, lengthScale].every(Number.isFinite) || velocity <= 0 || intensityPercent < 0 || intensityPercent > 100 || lengthScale <= 0) return null;
    if (intensityPercent === 0) return { k: 0, epsilon: 0, omega: 0, turbulentViscosity: 0 };
    const I = intensityPercent / 100, Cmu = 0.09;
    const k = 1.5 * velocity * velocity * I * I;
    const epsilon = Cmu * Math.pow(k, 1.5) / lengthScale;
    const omega = epsilon / (Cmu * k);
    return { k, epsilon, omega, turbulentViscosity: k / omega };
}

export function calculateParticleSettling({ diameter, particleDensity, fluidDensity, fluidViscosity }) {
    if (![diameter, particleDensity, fluidDensity, fluidViscosity].every(Number.isFinite) || diameter <= 0 || particleDensity <= fluidDensity || fluidDensity <= 0 || fluidViscosity <= 0) return null;
    const g = 9.81;
    let velocity = g * diameter * diameter * (particleDensity - fluidDensity) / (18 * fluidViscosity);
    let reynolds = 0, dragCoefficient = 24;
    for (let i = 0; i < 100; i++) {
        reynolds = fluidDensity * velocity * diameter / fluidViscosity;
        dragCoefficient = reynolds < 1000 ? (reynolds > 0 ? 24 / reynolds * (1 + 0.15 * Math.pow(reynolds, 0.687)) : Infinity) : 0.44;
        const dragFunction = dragCoefficient * reynolds / 24;
        const updatedVelocity = g * diameter * diameter * (particleDensity - fluidDensity) / (18 * fluidViscosity * dragFunction);
        const relaxedVelocity = 0.5 * velocity + 0.5 * updatedVelocity;
        if (Math.abs(relaxedVelocity - velocity) < 1e-10) { velocity = relaxedVelocity; break; }
        velocity = relaxedVelocity;
    }
    reynolds = fluidDensity * velocity * diameter / fluidViscosity;
    dragCoefficient = reynolds < 1000 ? 24 / reynolds * (1 + 0.15 * Math.pow(reynolds, 0.687)) : 0.44;
    return { reynolds, dragCoefficient, velocity };
}

export function calculateHumidity({ temperatureC, pressurePa, relativeHumidity }) {
    if (![temperatureC, pressurePa, relativeHumidity].every(Number.isFinite) || temperatureC <= -273.15 || pressurePa <= 0 || relativeHumidity < 0 || relativeHumidity > 1) return null;
    const T = temperatureC;
    const saturationKPa = T >= 0
        ? 0.61121 * Math.exp((18.678 - T / 234.5) * (T / (T + 257.14)))
        : 0.61121 * Math.exp((23.036 - T / 333.7) * (T / (T + 279.82)));
    const saturationPressure = saturationKPa * 1000;
    const vapourPressure = relativeHumidity * saturationPressure;
    if (!Number.isFinite(vapourPressure) || vapourPressure >= pressurePa) return null;
    const specificHumidity = (18.01528 / 28.96546) * vapourPressure / (pressurePa - vapourPressure);
    const massFraction = specificHumidity / (1 + specificHumidity);
    const temperatureK = temperatureC + 273.15;
    const absoluteHumidityKgM3 = vapourPressure / (461.5 * temperatureK);
    if (![specificHumidity, massFraction, absoluteHumidityKgM3].every(Number.isFinite)) return null;
    return { saturationPressure, vapourPressure, specificHumidity, massFraction, absoluteHumidityKgM3 };
}

export function calculateBrakeBias({ mass, cgHeight, wheelbase, staticFrontPercent, decelerationG }) {
    if (![mass, cgHeight, wheelbase, staticFrontPercent, decelerationG].every(Number.isFinite) || mass <= 0 || cgHeight <= 0 || wheelbase <= 0 || staticFrontPercent <= 0 || staticFrontPercent >= 100 || decelerationG <= 0) return null;
    const g = 9.81;
    const weight = mass * g;
    const staticFrontLoad = weight * staticFrontPercent / 100;
    const staticRearLoad = weight - staticFrontLoad;
    const loadTransfer = mass * decelerationG * g * cgHeight / wheelbase;
    const frontLoad = staticFrontLoad + loadTransfer;
    const rearLoad = staticRearLoad - loadTransfer;
    if (rearLoad <= 0) return null;
    const frontBiasPercent = frontLoad / weight * 100;
    return { staticFrontLoad, staticRearLoad, loadTransfer, frontLoad, rearLoad, frontBiasPercent, rearBiasPercent: 100 - frontBiasPercent, totalBrakingForce: mass * decelerationG * g };
}

export function calculateStoppingDistance({ speedKmh, reactionTime, decelerationG }) {
    if (![speedKmh, reactionTime, decelerationG].every(Number.isFinite) || speedKmh < 0 || reactionTime < 0 || decelerationG <= 0) return null;
    const g = 9.81;
    const speedMs = speedKmh / 3.6;
    const reactionDistance = speedMs * reactionTime;
    const brakingDistance = speedMs * speedMs / (2 * decelerationG * g);
    return { speedMs, reactionDistance, brakingDistance, totalDistance: reactionDistance + brakingDistance };
}

export function calculateCorneringSpeed({ radius, frictionCoefficient }) {
    if (![radius, frictionCoefficient].every(Number.isFinite) || radius <= 0 || frictionCoefficient <= 0) return null;
    const g = 9.81;
    const speedMs = Math.sqrt(frictionCoefficient * g * radius);
    return { speedMs, speedKmh: speedMs * 3.6, lateralG: frictionCoefficient };
}

export function calculateLateralG({ speedKmh, radius }) {
    if (![speedKmh, radius].every(Number.isFinite) || speedKmh < 0 || radius <= 0) return null;
    const speedMs = speedKmh / 3.6;
    const lateralAcceleration = (speedMs * speedMs) / radius;
    return { speedMs, lateralAcceleration, lateralG: lateralAcceleration / 9.81 };
}

export function calculateDownforce({ speedKmh, airDensity, downforceCoefficient, referenceArea }) {
    if (![speedKmh, airDensity, downforceCoefficient, referenceArea].every(Number.isFinite) || speedKmh < 0 || airDensity <= 0 || downforceCoefficient < 0 || referenceArea <= 0) return null;
    const speedMs = speedKmh / 3.6;
    const dynamicPressure = 0.5 * airDensity * speedMs * speedMs;
    const downforceN = dynamicPressure * downforceCoefficient * referenceArea;
    return { speedMs, dynamicPressure, downforceN, downforceKgf: downforceN / 9.81 };
}

export function calculateWeightTransfer({ mass, cgHeight, wheelbase, trackWidth, longitudinalAccelG, lateralAccelG, staticFrontPercent }) {
    if (![mass, cgHeight, wheelbase, trackWidth, longitudinalAccelG, lateralAccelG, staticFrontPercent].every(Number.isFinite) || mass <= 0 || cgHeight <= 0 || wheelbase <= 0 || trackWidth <= 0 || staticFrontPercent <= 0 || staticFrontPercent >= 100) return null;
    const g = 9.81, weight = mass * g;
    const longitudinalTransfer = mass * Math.abs(longitudinalAccelG) * g * cgHeight / wheelbase;
    // Outside-minus-inside axle load difference is twice the amount shifted.
    const lateralTransfer = 2 * mass * Math.abs(lateralAccelG) * g * cgHeight / trackWidth;
    const staticFront = weight * staticFrontPercent / 100, staticRear = weight - staticFront;
    const longitudinalDelta = longitudinalAccelG * mass * g * cgHeight / wheelbase;
    const frontLoad = staticFront - longitudinalDelta, rearLoad = staticRear + longitudinalDelta;
    const insideLoad = weight / 2 - lateralTransfer / 2, outsideLoad = weight / 2 + lateralTransfer / 2;
    if ([frontLoad, rearLoad, insideLoad, outsideLoad].some(load => load < 0)) return null;
    return { weight, longitudinalTransfer, lateralTransfer, frontLoad, rearLoad, insideLoad, outsideLoad };
}

export function calculateTyreLoadTransfer({ mass, cgHeight, trackWidth, lateralAccelG, staticFrontPercent, frontRollStiffnessPercent }) {
    if (![mass, cgHeight, trackWidth, lateralAccelG, staticFrontPercent, frontRollStiffnessPercent].every(Number.isFinite) || mass <= 0 || cgHeight <= 0 || trackWidth <= 0 || lateralAccelG < 0 || staticFrontPercent <= 0 || staticFrontPercent >= 100 || frontRollStiffnessPercent < 0 || frontRollStiffnessPercent > 100) return null;
    const g = 9.81, weight = mass * g;
    // Moment equilibrium: (Foutside - Finside) * track/2 = m * ay * h.
    const totalAxleTransfer = 2 * mass * lateralAccelG * g * cgHeight / trackWidth;
    const frontTransfer = totalAxleTransfer * frontRollStiffnessPercent / 100;
    const rearTransfer = totalAxleTransfer - frontTransfer;
    const frontAxleLoad = weight * staticFrontPercent / 100, rearAxleLoad = weight - frontAxleLoad;
    const frontInside = frontAxleLoad / 2 - frontTransfer / 2;
    const frontOutside = frontAxleLoad / 2 + frontTransfer / 2;
    const rearInside = rearAxleLoad / 2 - rearTransfer / 2;
    const rearOutside = rearAxleLoad / 2 + rearTransfer / 2;
    if ([frontInside, rearInside].some(load => load < 0)) return null;
    return { totalAxleTransfer, frontTransfer, rearTransfer, frontInside, frontOutside, rearInside, rearOutside };
}

// Browser-only navigation behavior is installed only when this module runs in a browser.
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("click", event => {
        const navButton = event.target.closest(".nav-button");
        if (!navButton) return;
        const category = navButton.dataset.category;
        const dashboardVisible = category === "all" || category === "dashboard";
        ["#sessionButton", ".status", ".timer"].forEach(selector => {
            const element = document.querySelector(selector);
            if (element) element.hidden = !dashboardVisible;
        });
    });
}


function ensureTyreLoadTransferSection() {
    if (document.querySelector("#tyreLoadTransferSection")) return;
    const section = document.createElement("section");
    section.id = "tyreLoadTransferSection";
    section.className = "calculator-section";
    section.setAttribute("aria-label", "Brake bias and tyre load transfer calculator");
    section.innerHTML = `<h2>Tyre Load Transfer Calculator</h2><p class="calculator-description">Estimate lateral load transfer and the resulting inside/outside tyre loads using front roll-stiffness distribution.</p><div class="calculator-grid"><label>Vehicle Mass (kg)<input id="tltMass" type="number" min="1" step="1" value="250"></label><label>CG Height (m)<input id="tltCgHeight" type="number" min="0.001" step="0.001" value="0.30"></label><label>Track Width (m)<input id="tltTrack" type="number" min="0.01" step="0.01" value="1.20"></label><label>Lateral Acceleration (g)<input id="tltLatG" type="number" min="0" step="0.01" value="1.20"></label><label>Static Front Weight (%)<input id="tltFrontPercent" type="number" min="0.1" max="99.9" step="0.1" value="45"></label><label>Front Roll Stiffness (%)<input id="tltRollPercent" type="number" min="0" max="100" step="1" value="50"></label></div><button id="calculateTyreLoadTransferButton" type="button">Calculate</button><div class="calculator-results calculator-results-6"><div class="result-card"><span>Total Outside–Inside Difference</span><strong id="tltTotal">—</strong></div><div class="result-card"><span>Front Axle Difference</span><strong id="tltFront">—</strong></div><div class="result-card"><span>Rear Axle Difference</span><strong id="tltRear">—</strong></div><div class="result-card"><span>Front Inside / Outside</span><strong id="tltFrontLoads">—</strong></div><div class="result-card"><span>Rear Inside / Outside</span><strong id="tltRearLoads">—</strong></div><div class="result-card"><span>Transfer Split</span><strong id="tltSplit">—</strong></div></div><p id="tltError" class="calculator-error" aria-live="polite"></p>`;
    document.querySelector("#weightTransferSection")?.after(section) || document.querySelector("main")?.appendChild(section);
    document.querySelector("#calculateTyreLoadTransferButton")?.addEventListener("click", () => {
        const result = calculateTyreLoadTransfer({ mass: Number.parseFloat(document.querySelector("#tltMass")?.value), cgHeight: Number.parseFloat(document.querySelector("#tltCgHeight")?.value), trackWidth: Number.parseFloat(document.querySelector("#tltTrack")?.value), lateralAccelG: Number.parseFloat(document.querySelector("#tltLatG")?.value), staticFrontPercent: Number.parseFloat(document.querySelector("#tltFrontPercent")?.value), frontRollStiffnessPercent: Number.parseFloat(document.querySelector("#tltRollPercent")?.value) });
        const show = (id, text) => { const el = document.querySelector(`#${id}`); if (el) el.textContent = text; };
        if (!result) { show("tltError", "Check the inputs. Inside tyre load cannot be negative."); return; }
        show("tltError", "");
        show("tltTotal", `${result.totalAxleTransfer.toFixed(1)} N`);
        show("tltFront", `${result.frontTransfer.toFixed(1)} N`);
        show("tltRear", `${result.rearTransfer.toFixed(1)} N`);
        show("tltFrontLoads", `${result.frontInside.toFixed(1)} / ${result.frontOutside.toFixed(1)} N`);
        show("tltRearLoads", `${result.rearInside.toFixed(1)} / ${result.rearOutside.toFixed(1)} N`);
        show("tltSplit", `${(result.frontTransfer / result.totalAxleTransfer * 100 || 0).toFixed(1)}% F / ${(result.rearTransfer / result.totalAxleTransfer * 100 || 0).toFixed(1)}% R`);
    });
}

if (typeof document !== "undefined" && typeof document.createElement === "function") ensureTyreLoadTransferSection();
