# Roadmap
1. Phase 1 — Three.js 0.180.0 / WebGL 2 and vehicle physics foundation: merged via PR #1 into `phase-1-foundation`. Local regression and headless WebGL 2 checks passed.
2. Phase 2 — Four-wheel tyre physics: independent wheel rotation, contact slip and forces, combined grip, yaw dynamics, static axle loads plus downforce, and live per-wheel telemetry. Merged via PR #2 into `phase-1-foundation` at `0aee91f1`.
3. Phase 3 — [Suspension and dynamic load transfer](SUSPENSION.md). Four independent spring/damper reactions, pitch, roll, constrained heave, per-wheel bump pads and live travel telemetry on `phase-3-suspension-load-transfer` for review.
4. Further vehicle development — powertrain inertia, clutch, differential, ABS/TC, tyre curves, variable surfaces and calibration.
5. Original cars, tracks, collisions and race management / racing AI.
6. Web Audio and physical-device mobile optimization.
7. CI, build, deploy, release, security, backup and AI review after compatibility and quota checks.

The current car remains a geometric placeholder on a flat grid. Three.js is bundled into dist/ from a version-locked npm dependency; no runtime CDN is required. Real mobile hardware validation and real-car model calibration remain pending. Future stages are proposals, not activated features.
