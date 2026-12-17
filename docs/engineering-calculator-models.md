# Engineering calculator validation

Run the browser-independent calculation regression tests with Node.js 20 or newer:

```bash
node --experimental-default-type=module --test tests/*.test.js
```

## Model conventions

- **Humidity ratio** (`specificHumidity`) is kg water vapour per kg dry air.
- **Water-vapour mass fraction** (`massFraction`) is kg water vapour per kg moist air.
- **Absolute humidity** (`absoluteHumidityKgM3`) is water-vapour density in kg/m³, calculated with the ideal-gas relation `rho_v = p_v / (R_v T)`, using `R_v = 461.5 J/(kg K)`.
- **Tyre load transfer** reports the outside-minus-inside wheel-load difference for each axle. Each tyre load is therefore its static half-axle load plus or minus half the axle transfer. The front/rear split is allocated using the supplied front roll-stiffness percentage.

These are first-order engineering models. They do not replace a vehicle-specific multibody model, tyre data, suspension kinematics, aerodynamic load distribution or validation against measured data.
