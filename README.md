# GT3 Racing
A new, original web-native GT3-inspired racing simulator. Three.js r180 / WebGL 2 handles rendering; JavaScript implements the simulation independently. No legacy game code or proprietary game engine.

## Phase 2 — Four-Wheel Tyre Lab
The approved Phase 1 foundation is retained as a regression reference. The active simulator now calculates longitudinal/lateral slip, contact forces, angular velocity and grip limits independently for FL, FR, RL and RR, integrating planar chassis motion and yaw. A live tyre table displays normal load, slip ratio, slip angle and grip utilisation. The test lab still uses a procedural placeholder car on a flat grid; no production circuit or licensed vehicle is included.

Using Node.js 24 and npm:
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
The first command runs numerical, input-event and local build/HTTP tests, including high-speed steering recovery, gear selection during wheelspin, braking and re-launch. The browser command runs actual headless WebGL 2 rendering and input checks using local Chromium and software GPU rendering. The compact layout test checks each wheel by comparing rendered pixels and verifies the HUD at rest, during acceleration to three digits and under braking. Browser installation may be restricted on some environments; set `GT3_CHROMIUM_PATH` to the path of a compatible installed Chromium executable if needed. No automated deployment or CI is activated by these commands.

See [four-wheel tyre physics](docs/FOUR_WHEEL_TYRES.md), [Phase 1 reference](docs/VEHICLE_PHYSICS.md), [roadmap](docs/ROADMAP.md), [tooling policy](TOOLING_POLICY.md), and [QA results](docs/QA_LOG.md).

This is a simplified prototype, not a validated real GT3 simulator. Phase 2 uses static axle load plus aerodynamic downforce, not suspension or dynamic load transfer, and a nominal friction-circle model rather than measured tyre curves. Headless desktop and mobile-emulated browser tests passed; real Android/iOS hardware performance and device-specific touch behavior still require testing. Do not enable paid services or automated workflows without the required quota checks.
