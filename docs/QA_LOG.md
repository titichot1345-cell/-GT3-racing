# GT3 Racing — QA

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

## Phase 2 — Four-wheel tyre engine — 2026-12-23 (Asia/Bangkok)
- Started from the verified PR #1 merge commit `9054f029d76164239be3bb47f4f2d36b86271493`. New branch: `phase-2-four-wheel-tyres`. Phase 1 reference preserved with all 13 original physics checks.
- Offline `npm ci --ignore-scripts --no-audit --no-fund --offline` passed with the existing populated local cache; package versions and lockfile unchanged.
- `npm test`: **36/36 passed** (18 existing regression/control/build tests, 12 new four-wheel engine tests, 6 new tyre-unit tests). Four-wheel checks include equal left/right static load, aerodynamic load sum, combined grip, rear drive, brake bias and rest, spin differentiation, mirrored turns, force–momentum consistency outside the explicitly flagged stop correction, bounded inputs, reset, identical mixed inputs at 30/60/120 render FPS, 72,000 randomized outer steps (600 simulated seconds), and 14,400 sustained steps (120 simulated seconds).
- All app/build/test JS syntax checks passed. `npm audit --audit-level=high` reported zero known vulnerabilities at scan time; not a security guarantee.
- `GT3_CHROMIUM_PATH=/tmp/chromium npm run test:browser`: **3/3 passed** on Chromium 158.0.8127.0 with software-rendered WebGL 2. Desktop 960×640 keyboard acceleration, steering/live slip-angle telemetry, braking and reset; mobile-emulated 390×844 simultaneous touch and reset; mobile-emulated 844×390 landscape layout. Across all scenarios: four positive normal-load cells, no panel/HUD/control overlaps or viewport overflow, no external requests, no page errors or failed requests.
- Example straight-line model outputs: 0–100 km/h in 3.975 simulated seconds; 247.31 km/h after 20 simulated seconds; braking from the first fixed step crossing 100 km/h took 2.317 simulated seconds and 31.82 simulated metres. These outputs are not measured GT3 results or acceptance targets.
- Scope limitations: simplified nominal tyres, static axle load plus aero, equal rear torque split, no ABS/TC, suspension or dynamic load transfer. Real Android/iOS device performance, tyre data calibration and circuit dynamics remain unvalidated. No Actions, deployments or paid services enabled. Phase 2 is ready for owner review within its prototype scope, not for production release.

## PR #2 review fixes — 2026-12-23 (Asia/Bangkok)

Reproduced all four review findings on `f57e8c253` with the original standalone review script. Four new handling tests also failed before the physics changes. Phase 1 reference, locked dependencies and the 120 Hz clock remain unchanged.

| Regression | Before | After |
| --- | --- | --- |
| At 240 km/h, release throttle and apply a single 1/120 s full steering command. Observe 10 seconds, including the pulse. | 223.38° change of heading, slide backwards | 0.14° change, stays forward and settles in both directions |
| Straight launch at 80% throttle, first 3 s | 13 gear changes between first and second | 0 changes, then second at 81.81 km/h at 3.27 s |
| Independent wheel rotation at a fixed pose with wheels pointing straight | Default camera showed zero pixel change | The two inspection views expose each wheel. A quarter turn changed 102–267 pixels per wheel at 480×320 |
| Compact 480×320 HUD at 100 km/h | Overlap width 14.59 CSS px | 0 px at rest, 10 and 100 km/h |

The steering comparison holds the input command fixed. The new speed-sensitive travel changes peak road-wheel angle from 1.05° to 0.72° at 240 km/h. A separate test injects 0.5 m/s sideways motion at 240 km/h with no steering to isolate the axle stiffness fix. Other cases exercise 200 ms steering presses under throttle and on lift-off up to 280 km/h. These are prototype regression checks, not vehicle calibration. The 75–85% throttle cases use the engine API. On-screen throttle is digital.

### Verification
- Node.js 24.24.0, clean offline `npm ci` using a populated cache, syntax checks, local build and HTTP test passed. `npm audit` reported 0 known dependency vulnerabilities at scan time.
- `npm test` passed **44/44**. The 36 earlier checks are joined by six handling and shift tests, a tyre stiffness test and a camera input test. The suite retains 72,000 randomized and 14,400 sustained steps on the active engine.
- `npm run test:browser` passed **4/4** with local Chromium 158.0.8127.0 and software WebGL 2. Desktop 960×640, emulated touch portrait 390×844, landscape 844×390 and compact landscape 480×320. No failed requests, external requests or page errors. Checked keyboard and touch view switching, moving telemetry, wheel pixel differences, acceleration, braking and reset.
- Standalone review script (outside this repository) passed **6/6** groups, including all 14 steering scenarios. Separate Chromium layout probes at 40 viewport sizes found no overlapping or off-screen control and telemetry rectangles with stationary and synthetic wide-number values.
- Straight-line model recheck: 0–100 km/h in 3.992 s, 248.58 km/h at 20 s. Full braking from the first tick reaching 100 km/h took 2.325 s and 31.90 m.
- Ready for another owner review. This was local QA. Physical Android/iOS devices and real-car data remain untested. No deployment or GitHub Actions changes.
