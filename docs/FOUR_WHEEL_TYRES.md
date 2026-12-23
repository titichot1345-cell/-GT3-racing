# Phase 2 — Four-wheel tyre physics

## Model and interfaces
The active engine is `src/physics/engine.js`; the independent tyre contact and wheel-spin model is `src/physics/tyre.js`. Phase 1's approved implementation is preserved unchanged in `src/physics/phase1-reference.js`, with its original regression tests maintained separately. The new model retains Phase 1's nominal dimensions, mass, grip, powertrain, aerodynamic constants and 120 Hz public clock. An outer step uses eight equal substeps (960 Hz integration) to reduce stiffness-related numerical instability. An accumulator limits catch-up to 250 ms per render frame, as in Phase 1.

The world is the X/Z plane: heading zero faces -Z, positive yaw/steering turns right. Body-frame u is forward and v is right. Wheel positions relative to the centre of mass are (a,b) in forward/right metres. All calculations use SI units, radians and seconds; UI slip ratios are percentages, slip angles are degrees and speed is km/h.

| Added parameter | Nominal value |
| --- | --- |
| Front / rear track | 1.62 m / 1.62 m |
| Yaw moment of inertia | 2,100 kg m² |
| Front static / rear static load | 45% / 55% |
| Front / rear share of downforce | 50% / 50% |
| Front / rear brake torque share | 60% / 40% |
| Longitudinal stiffness per tyre | 65,000 N per unit slip ratio |
| Cornering stiffness per tyre | 45,000 N/rad |
| Regularisation speed | 3.5 m/s |
| Rotating inertia per wheel | 2.2 kg m² |

## Per-wheel calculation
1. Compute contact-point body velocity from chassis velocity and yaw rate r: (u - r b, v + r a). Rotate these components into the steered wheel frame (only front wheels steer).
2. Compute normal load Fz = (static axle weight + allocated aerodynamic downforce) / 2. Left and right loads are equal on each axle; downforce is proportional to speed squared.
3. Let longitudinal/lateral wheel-frame velocities be U,V, angular velocity be omega, radius be R and the regularisation speed be U0. Slip ratio is (omega R - U) / max(U0, abs(U), abs(omega R)); slip angle is atan2(V, max(U0, abs(U))). Positive slip typically means driven-wheel overspeed; the regularisation is not a measured low-speed tyre law.
4. Unsaturated demand is (longitudinal stiffness × slip ratio, -cornering stiffness × slip angle). Scale both components together by min(1, mu Fz / demand magnitude) for nonzero demand. Each tyre therefore satisfies sqrt(Fx² + Fy²) <= mu Fz; braking and cornering compete for grip.
5. Integrate wheel angular velocity using drive torque minus R × Fx, then apply passive braking torque up to the available angular momentum. Rear wheel torque is split equally; brake demand is shared 60/40 front/rear. Wheel angle is integrated for visual rotation.
6. Rotate the tyre forces back into the body frame, add all four, subtract drag and rolling resistance, and integrate world velocity. Yaw moment is the sum of a × right force - b × forward force for all wheels; yaw acceleration is moment divided by yaw inertia.

The existing powertrain uses an automatic six-forward-gear approximation, engine speed inferred from the driven wheels, and brake priority over throttle. Steering magnitude reduces with speed. A small explicitly flagged standstill correction settles very slow near-rest motion; it is not physical static friction. No reverse gear exists; the chassis can nonetheless slide backwards under signed planar velocity.

## Telemetry contract
The wheel array always indexes FL, FR, RL, RR. Each wheel exposes `normalLoad` (N), `omega` (rad/s), `angle` and `steerAngle` (rad), `slipRatio`, `slipAngle` (rad), `longitudinalSpeed` and `lateralSpeed` (m/s), `fx`, `fy`, `gripLimit` (N), `utilization` (0–1), `driveTorque`, `brakeTorqueRequested` and `brakeTorqueApplied` (N m). Contact forces/slip are sampled for the final internal integration substep before updating wheel omega. The renderer consumes the state, not the reverse.
- `netForceX` and `netForceZ`: mean applied continuous world force across the outer step; these match the change in momentum unless `stopCorrection` is true.
- `tireForceForward`, `tireForceRight`, `yawMoment`: sums for the last internal substep.
- `brakeRequest`: equivalent unsaturated pedal force demand; not actual contact force. `brakeForce`: sum of wheel-frame longitudinal contact-force components opposing travel while the brake is active. `driveForce`: sum of positive body-forward components from driven tyres when throttle is active. These are diagnostic contact-force summaries, not actuator torques.
- `accel`: speed change / outer step. Signed `longitudinalAccel`/`lateralAccel` are the continuous averaged world force projected onto the final body orientation and divided by mass.

## Scope and limits
Parameters are original generic GT3-inspired assumptions, not manufacturer or measured tyre data. This is a linear slip model saturated by an isotropic friction circle, not Pacejka/Magic Formula or a calibrated combined-slip model. There is no load sensitivity, camber, temperature, pressure, wear, transient relaxation, suspension, pitch/roll, dynamic load transfer, surface variation, collision handling, differential locking, ABS or TC. Equal front steering angles are not Ackermann geometry. Drivetrain and low-speed settlement are deliberately simplified. The planar vehicle is not constrained by a circuit; performance outputs are numerical-model results only.

See [QA log](QA_LOG.md) for regression, stress and headless browser results. Real Android/iOS hardware performance, tyre calibration and lap dynamics must be verified before any production realism claim.
