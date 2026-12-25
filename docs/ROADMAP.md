# Roadmap
1. Phase 1 — Three.js 0.180.0 / WebGL 2 and vehicle physics foundation: merged via PR #1 into `phase-1-foundation`. Local regression and headless WebGL 2 checks passed.
2. Phase 2 — Four-wheel tyre physics: independent wheel rotation, contact slip and forces, combined grip, yaw dynamics, static axle loads plus downforce, and live per-wheel telemetry. Merged via PR #2 into `phase-1-foundation` at `0aee91f1`.
3. Phase 3 — [Suspension and dynamic load transfer](SUSPENSION.md). Four independent spring/damper reactions, pitch, roll, constrained heave, per-wheel bump pads and live travel telemetry. Merged via PR #3 into `phase-1-foundation` at `e7665654`.
4. Phase 4 — [Powertrain and driver aids](POWERTRAIN.md). Crank inertia, clutch, limited-slip rear differential, ABS, TC, a tyre force curve and dry/wet/split grip profiles merged via PR #4 at `f7ab8dd4`. Settings are tuned against simulator tests. Measured car calibration remains open.
5. Phase 5 — [Sprint race](SPRINT.md). Original practice circuit, local GLB packs, driving assist, AI opponents, simplified contact and a timed one-lap finish merged via PR #5 at `11b3fd3a`.
6. Phase 6 — [Race audio and performance](AUDIO.md). Three engine profiles, optional local recordings, stereo rivals and surface audio, graphics presets and live telemetry merged via PR #6 at `10353175`. Physical-device validation remains open.
7. Phase 7 — [Vehicle-specific physics](VEHICLES.md). Three sprint profiles, per-car shift schedules, gear and torque displays, assisted corner speeds and a solo comparison lap. Merged via PR #7 at `04b3ec9b`.
8. Phase 8 — Track lighting and car shadows. Three sky presets, material-specific reflections and scalable shadows merged via PR #8 at `6cdc0572`. The Spa route, runoff collision and cartoon circuit update merged via PR #9 at `e4868b05`.
9. Phase 9 — Multi-lap races, sector clocks, session best laps and finish classification. Merged via PR #10.
10. Phase 10 — [Albert Park and race dynamics](ALBERT-PARK.md). Modern mapped circuit with original scenery, four independent terrain contacts, grade effects, Ackermann steering and five camera modes. Merged via PR #11.
11. Phase 11 — [Stint management](STINT.md). Independent tyre temperature/wear, wet and dry compounds, fuel consumption and mass, configurable pre-race setup and live HUD. Merged via PR #12.
12. Phase 12 — [Formula onboard audio](AUDIO.md). Add a dedicated eight-speed V6 recording bank, preserve both recorded profiles and route playback through race telemetry.

CI, build automation, deployment, releases, security, backups and AI review remain deferred pending compatibility and quota checks.

The physics lab remains available alongside the sprint. Three.js is bundled into dist/ from a version-locked npm dependency; no runtime CDN is required. Real mobile hardware validation and real-car model calibration remain pending. Future stages are proposals, not activated features.

## V2 development

1. Core stabilization **in progress** — [Albert Park 2D and regression report](CORE-V2.md).
   Phase 12 dual-bank import already landed via PR #16.
2. Next verify frame pacing and camera behavior under sustained load, then validate
   track widths, pit transitions and sector locations against additional survey data.
3. Follow with handling, sound, racecraft, race management, graphics, performance and release QA.

### V2 hybrid — follow-up
- Hybrid 3D road/car/barrier with 2D scenery shipped via PR #27; Pages via #28.
  User reported successful play on a real phone after that release.
- Current iteration: distinct original car details and rigid-mesh batching,
  pre-race aerodynamic and brake balance settings, Pro passing decisions,
  illustrated scenery variation, and pedal-responsive rival audio.
- Still open: full four-wheel AI physics, real car data/license validation,
  calibrated engine recordings, more circuit-specific scenery and measured
  sustained hardware FPS. Keep the hybrid rendering direction.


### V2 Hybrid R3 — handling, rules and responsiveness
- Add gamepad input and an optional smooth steering response. Preserve the
  original default and the existing simulation grip limits.
- Validate qualifying laps using four wheel contacts and recovery state,
  add split HUD and 10-lap selection; race-limit violations are warnings.
- Improve Pro wet anticipation and rear-gap checks, combined surface lookup,
  rank calculation and HUD update budget. No car-model or sound changes.
- Open: full AI physics, circuit survey validation, real hardware FPS, and
  more race procedures (pit/damage/flags/penalties).

R3 local numerical QA: 164 unit tests passed. A 10-lap Club run with a mixed
GT3/Formula four-car field completed all entries at 344.93 simulated seconds
(player); 22.40 L remained, zero collision events, four non-penalized track-limit
warnings. This is a numerical endurance run, not a physical device FPS test.
Six strict assisted flying laps (GT3/Formula on three mapped circuits) all
completed with zero invalid laps or collision events.

- R4 asset integration: selectable imported 3D cars, Spa 1992 preview, and native-rate F1 onboard audio. Spa 2022 source ZIP failed CRC; awaiting intact file. Additional vehicle calibration, verified historical route scale, endurance and physical phone checks remain open.
