export function calculateWheelRate({ springRateNPerMm, motionRatio }) {
    if (![springRateNPerMm, motionRatio].every(Number.isFinite) || springRateNPerMm <= 0 || motionRatio <= 0) return null;
    // UI convention: motion ratio = wheel travel / spring travel.
    const wheelRateNPerMm = springRateNPerMm / (motionRatio * motionRatio);
    return { wheelRateNPerMm, wheelRateNPerM: wheelRateNPerMm * 1000 };
}
