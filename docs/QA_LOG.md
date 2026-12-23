# GT3 Racing — Phase 1 QA

## Initial implementation and review — 2026-12-23 (Asia/Bangkok)
- Node.js v24.24.0: original 8/8 physics checks and JS syntax checks passed.
- Browser validation blocked by missing system Chromium (exit code 127).
- Review found R-key reset did not clear active controls, null input caused an exception, and brake telemetry at rest represented requested rather than applied force. Runtime CDN required internet.

## Pre-Phase 2 remediation — 2026-12-23 (Asia/Bangkok)
- Keyboard/touch reset share one handler, clear active inputs, and ignore key auto-repeat until a fresh press.
- Null/non-object inputs normalize to neutral. Force budget prevents excess braking/rolling resistance at rest and final stopping step. Brake request and applied force have separate telemetry.
- Three.js 0.180.0 and Playwright 1.62.1 are pinned in package.json and package-lock.json. Build bundles two Three.js modules and MIT license into dist/. Offline npm ci from populated cache passed. Runtime requests stay local.
- `npm test`: 18/18 passed (13 physics, 4 control-event, 1 build/HTTP test). 72,000 randomized fixed steps (600 simulated seconds), 14,400 sustained steps (120 simulated seconds), mixed-input 30/60/120 FPS determinism, and force-balance checks passed.
- All app/build/test JavaScript passed `node --check`.
- Standard Playwright browser download returned HTTP 403. A separate local test-only npm package @sparticuz/chromium 158.0.1 supplied Chromium 158.0.8127.0, which was not added to the game or committed. `GT3_CHROMIUM_PATH=/tmp/chromium npm run test:browser`: three browser scenarios passed:
  - Desktop 960×640: actual WebGL 2 context/rendering, keyboard acceleration, braking, reset.
  - Mobile-emulated portrait 390×844: actual WebGL 2 context/rendering, simultaneous touch control and reset.
  - Mobile-emulated landscape 844×390: actual WebGL 2 context/rendering and control layout.
  - All scenarios: no external requests; no page errors or failed requests. Controls visible without overflow. Inspected screenshots of all three layouts.
- `npm audit --audit-level=high`: reported 0 known vulnerabilities at the time of the scan; this is not a comprehensive security guarantee.
- Straight-line numerical-model outputs rechecked: 0–100 km/h 3.84 simulated seconds; 254.94 km/h at 20 simulated seconds; 100–0 km/h 27.37 simulated metres in 2.01 simulated seconds. These are not real-world vehicle measurements.
- Ready for code review and Phase 2 engineering based on local QA. Real Android/iOS hardware, frame performance and measured GT3 calibration remain unverified. No CI workflows, cloud deployment, paid services or Phase 2 code activated.
