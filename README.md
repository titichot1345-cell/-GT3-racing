# GT3 Racing
A new, original web-native GT3-inspired racing simulator. Three.js r180 / WebGL 2 handles rendering; JavaScript implements the simulation independently. No legacy game code or proprietary game engine.

## Phase 1 — Vehicle Physics Lab
The initial interactive test uses a procedural placeholder car and an infinite-looking grid. No production circuit or licensed vehicle is included.

- Start a local HTTP server (for example `python3 -m http.server 8000`) and open `http://localhost:8000`.
- A WebGL 2 browser and internet access to the version-pinned Three.js CDN are required.
- W/up = throttle; S/down = brake; A/D or left/right = steer; R = reset. Touch controls are on screen.
- Run the dependency-free physics tests with Node.js 24 and `npm test`.

See [vehicle physics](docs/VEHICLE_PHYSICS.md), [roadmap](docs/ROADMAP.md), [tooling policy](TOOLING_POLICY.md), and [QA results](docs/QA_LOG.md).

This is a simplified prototype, not a validated real GT3 simulator. Android/iOS GPU and touch compatibility still need device testing. Do not enable paid services or automated workflows without the required quota checks.
