# Phase 1 test log — 2026-12-23 (Asia/Bangkok)

Environment: local Container / File Runtime, Node.js v24.24.0.

- `npm test`: 8 passed / 0 failed. Covers stationary braking, acceleration/automatic gears, coast and braking, mirrored steering, fixed-step determinism at 30/60/120 FPS, approximate grip budget, invalid inputs/catch-up limit, and reset.
- `node --check main.js`, `node --check src/physics/engine.js`, `node --check src/input/controls.js`, `node --check src/renderer/webgl.js`: passed.
- Example straight-line model output (full throttle, generic parameters, no grade or wind): 0 to 100 km/h in 3.84 simulated seconds; 254.94 km/h at 20 simulated seconds; 100 km/h to standstill with full braking in 27.37 simulated metres (2.01 simulated seconds). These are numerical-model outputs, not real-world measurements or validated performance targets.
- Attempted browser smoke test using Playwright and system Chromium: blocked before page launch because `/usr/lib/chromium/chromium` was not found (exit code 127). Rendering, DOM controls and real mobile behavior remain unverified.
- GitHub Actions, deployments, backup jobs and paid services: not enabled or invoked.
