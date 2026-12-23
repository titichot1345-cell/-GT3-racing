# Roadmap
1. Phase 1 — Three.js 0.180.0 / WebGL 2 and vehicle physics foundation: 120 Hz stepping, generic powertrain, braking, steering, limited grip, drag and downforce; keyboard/touch test lab, reproducible local build and regression/browser tests.
2. Phase 2 — Refine the physical model: individual wheels, slip, suspension, load transfer, differential, ABS/TC and telemetry calibration.
3. Original cars and tracks.
4. Racing AI and race management.
5. Web Audio and mobile optimization.
6. CI, build, deploy, release, security, backup and AI review after compatibility and quota checks.

Phase 1 passes local numerical, input, build and headless WebGL 2 tests. The car is a geometric placeholder on a grid. Three.js is bundled into dist/ from the version-locked npm dependency; no runtime CDN is required. Real mobile hardware validation remains pending. Phase 2 has not started.
