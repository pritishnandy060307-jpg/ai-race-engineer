# Engineering calculator model conventions

Run the browser-independent regression suite with Node.js 22:

```bash
node --experimental-default-type=module --test tests/*.test.js
```

## Humidity
- Humidity ratio (`specificHumidity`) is kg water vapour per kg dry air.
- Water-vapour mass fraction (`massFraction`) is kg water vapour per kg moist air.
- Absolute humidity (`absoluteHumidityKgM3`) is vapour density in kg/m³ from `rho_v = p_v/(R_v T)`, using `R_v = 461.5 J/(kg K)`.

## Lateral load transfer
For each axle, `axleTransfer` means outside wheel load minus inside wheel load. Moment equilibrium gives `F_out - F_in = 2 m a_y h / t`; each wheel therefore deviates by half the axle difference. Front/rear allocation uses the supplied front roll-stiffness percentage. This first-order model omits suspension geometry, roll centres, unsprung mass, tyre compliance, aero platform and transient effects.

## Aerodynamic coefficient convention
The downforce calculator accepts a non-negative downforce-coefficient magnitude (`C_DF`). A positive value produces a positive downforce magnitude; it is not a signed lift coefficient. Convert the sign explicitly when using a force-axis convention where downforce is negative.

## Suspension motion ratio
The UI defines motion ratio as wheel travel divided by spring travel. With that convention, `wheelRate = springRate / motionRatio²`. Results are reported in N/mm and N/m.

## Session telemetry storage
The session JSON export includes the current sample and a rolling history of up to 50,000 samples per channel. The on-screen charts intentionally retain a shorter display window. Demo samples are recorded by the telemetry generator once; the track display must not append a second copy.

These estimates do not replace vehicle-specific multibody models, measured tyre data, suspension kinematics or physical validation.
