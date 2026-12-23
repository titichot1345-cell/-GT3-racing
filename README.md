# GT3 Racing
A new, original web-native GT3-inspired racing simulator. Three.js r180 / WebGL 2 handles rendering; JavaScript implements the simulation independently. No legacy game code or proprietary game engine.

## Phase 3 — Suspension and dynamic load transfer

The four tyres now react to independent spring and damper forces. Accelerate to load the rear, brake to load the front or turn to load the outside tyres. Each wheel's available grip follows its own normal load. The shell pitches, rolls and moves vertically relative to the hubs on the flat test grid.

### Try a single-wheel bump

Tap **FR** under **Bump** while parked in the default right-side view. A test pad lifts the front right hub by 30 mm and returns it over 0.8 s. Watch **Pitch**, **Roll** and all four **Load N** readings as the body settles. **Travel mm** shows compression in green (+) and extension in amber (−) relative to rest. Body movement means this reading can differ from the pad height. Try **FL**, **RL** or **RR** separately or overlap different pads. You can also trigger them while driving. Reset cancels every cycle.

### Run locally

Run these commands with Node.js 24 and npm.
```sh
npm ci
npm run build
npm run serve
```
Open `http://127.0.0.1:8000` in a WebGL 2 browser. Initial dependency installation needs internet access; the generated `dist/` contains version-locked Three.js r180 (including its MIT license) and requires no CDN or external connection during gameplay. Serve the contents of `dist/` via HTTP; do not open the source HTML directly or publish unbuilt source.

Drive with **W / ↑** for throttle, **S / ↓** for brakes, **A / D** or **← / →** to steer and **R** to reset. Touch controls are on screen. Reset and focus loss clear active inputs. Release held keys and press again to resume.

Press **C** or tap **View** to cycle **Right → Rear → Left**. The default right-side view shows FR and RR. Use the left-side view to inspect FL and RL. Each wheel has a yellow index mark to make rotation visible. Rear restores the centred chase camera. Reset keeps the selected view.

## Tests
```sh
npm test
npx playwright install chromium --only-shell
npm run test:browser
```
The first command runs numerical, input-event and local build/HTTP tests, including suspension equilibrium, dynamic transfer, wheel unloading, individual bump inputs, high-speed steering recovery, gear selection during wheelspin, braking and re-launch. The browser command runs actual headless WebGL 2 rendering and input checks using local Chromium and software GPU rendering. The compact layout test checks each wheel by comparing rendered pixels and verifies the HUD at rest, during acceleration to three digits and under braking. Browser installation may be restricted on some environments; set `GT3_CHROMIUM_PATH` to the path of a compatible installed Chromium executable if needed. No automated deployment or CI is activated by these commands.

See [suspension physics](docs/SUSPENSION.md), [Phase 2 tyre physics](docs/FOUR_WHEEL_TYRES.md), [Phase 1 reference](docs/VEHICLE_PHYSICS.md), [roadmap](docs/ROADMAP.md), [tooling policy](TOOLING_POLICY.md), and [QA results](docs/QA_LOG.md).

This prototype uses nominal values and a vertical force balance with pitch and roll inertia. It omits wheel hop, detailed linkage kinematics and measured tyre curves. Real GT3 calibration and physical Android/iOS performance remain unverified. Keep paid services and automated workflows disabled pending the required checks.
