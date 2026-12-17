# Vehicle Thermal Lab — model notes

## What it simulates

The Thermal Lab is a browser-side transient, lumped-parameter thermal network. It predicts bulk temperatures for:
- One representative front brake rotor and one rear brake rotor (per wheel).
- Motor bulk thermal mass (not a winding hot-spot model).
- Battery pack.
- Coolant loop and radiator.
- One representative tyre (the four tyres are treated identically).

The user supplies vehicle mass, reference speed, braking deceleration and pulse duty cycle, front brake energy share, motor and battery losses, tyre heat input, radiator UA, coolant mass, ambient temperature, simulation duration and component temperature limits.

## Governing energy balance

Each component follows a lumped energy balance:

`m c_p dT/dt = Q_in - Q_out`

The rotor and tyre nodes reject heat by speed-dependent convection and thermal radiation. Brake heating is estimated from longitudinal braking power:

`P_brake,per-rotor = m_vehicle a v * brake_share * eta_heat / 2`

where the factor of two distributes each axle's heat to its two rotors. Motor and battery losses are split between ambient rejection and heat transfer to the coolant. The coolant rejects heat through a radiator UA term with a simple vehicle-speed airflow multiplier. The equations are integrated explicitly at a 0.25 s time step.

## Default thermal parameters

| Parameter | Default |
|---|---:|
| Rotor specific heat | 460 J/(kg K) |
| Rotor exposed area | 0.22 m² |
| Tyre thermal mass | 10 kg |
| Tyre specific heat | 1,800 J/(kg K) |
| Motor thermal capacity | 6,000 J/K |
| Battery thermal capacity | 31,500 J/K |
| Motor-to-coolant UA | 105 W/K |
| Battery-to-coolant UA | 48 W/K |
| Motor-to-ambient UA | 12 W/K |
| Battery-to-ambient UA | 7 W/K |

These are initial generic assumptions, not measured properties of a specific car. Replace them with supplier data, CAD-derived masses/areas, dyno measurements and cooling-system test data before using results for design decisions.

## Important limitations

- This is a 0D lumped model. It does not resolve spatial gradients, local hot spots, contact resistance, pad/disc interfaces, tyre tread/ carcass layers, coolant flow distribution or component geometry.
- Braking is represented as periodic constant-power pulses at the entered reference speed, not as a speed trace or a full track lap.
- Motor and battery losses and tyre heat are constant average loads over the run.
- The radiator airflow multiplier is an approximation, not a fan curve or validated heat-exchanger map.
- Temperature limits are user-editable screening thresholds, not certified material or supplier limits.
- The model is not a substitute for conjugate heat transfer CFD, transient thermal FEA, brake dynamometer testing, battery abuse testing or vehicle validation.

## Regression tests

Run:

`node --experimental-default-type=module --test tests/*.test.js`

The tests check numerical finiteness, final-time sampling, zero-input equilibrium, brake-bias heating trends, radiator-cooling trends and motor-loss sensitivity.
