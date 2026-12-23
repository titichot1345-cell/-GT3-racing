# GT3 Racing
A new, original web-native GT3-inspired racing simulator. Three.js r180 / WebGL 2 handles rendering; JavaScript implements the simulation independently. No legacy game code or proprietary game engine.

## Phase 1 — Vehicle Physics Lab
The initial interactive test uses a procedural placeholder car and a grid. No production circuit or licensed vehicle is included.

Using Node.js 24 and npm:
```sh
npm ci
npm run build
npm run serve
```
Open `http://127.0.0.1:8000` in a WebGL 2 browser. Initial dependency installation needs internet access; the generated `dist/` contains version-locked Three.js r180 (including its MIT license) and requires no CDN or external connection during gameplay. Serve the contents of `dist/` via HTTP; do not open the source HTML directly or publish unbuilt source.

W/up = throttle; S/down = brake; A/D or left/right = steer; R = reset. Touch controls are on screen. Reset/focus loss clears active controls; held keys must be released and pressed again.

## Tests
```sh
npm test
npx playwright install chromium --only-shell
npm run test:browser
```
The first command runs numerical, input-event, and local build/HTTP tests. The browser command runs actual headless WebGL 2 rendering and input checks using local Chromium and software GPU rendering. Browser installation may be restricted on some environments; set `GT3_CHROMIUM_PATH` to the path of a compatible installed Chromium executable if needed. No automated deployment or CI is activated by these commands.

See [vehicle physics](docs/VEHICLE_PHYSICS.md), [roadmap](docs/ROADMAP.md), [tooling policy](TOOLING_POLICY.md), and [QA results](docs/QA_LOG.md).

This is a simplified prototype, not a validated real GT3 simulator. Headless desktop and mobile-emulated browser tests passed; real Android/iOS hardware performance and device-specific touch behavior still require testing. Do not enable paid services or automated workflows without the required quota checks.
