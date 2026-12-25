# Unreleased • V2 core

- R4: keep road/car/barrier 3D; restore selected garages and grandstands as 3D and remove the distant skyline. Add owner-authorized optional imported 3D vehicle assets and Spa 1992 preview, preserving all 12 built-in vehicles and original tracks. F1 onboard uses original recorded slices with native-rate playback. See docs/ASSET-PACK-R4.md for limitations.

- Add selectable steering response, standard-mapped analog gamepad input, 10-lap option, actual event label, live sector split and qualifying track limits/invalid lap retry. Improve Pro wet braking and rear clearance, merge wheel surface/height lookup and cap HUD updates to 30 Hz while preserving physics/render rates. No vehicle-model or audio changes.

- Add car-specific light signatures, exhaust/diffuser details and Formula body details; merge rigid untextured meshes without merging wheel pivots. Add bounded aero and brake balance settings, Pro traffic anticipation and passing commitment, AI pedal-state audio and 2D scenery colour variation. Default car setup and Normal/Rookie pace remain unchanged.

- Restore Phase 12 perspective 3D road, car and barrier rendering, while replacing built-in off-track scenery with illustrated 2D billboards. Keep all V2 race features and explicit opt-in 2D compatibility mode.

- Make index.html enter the Albert Park 2D garage; use Canvas 2D for every circuit, including projected Club and imported surfaces. Keep the original test lab separately at lab.html.

- Prepare a complete static Pages build, including the no-Jekyll marker, local Three.js runtime and mapped-circuit license.

- Added Albert Park Canvas 2D racing and five camera settings using shared track data.
- Separated pit and verge surfaces and corrected inverted bend boundaries.
- Interpolated timing gates and synchronized speed after contact.
- Added optional local driving diagnostics and regression checks.
- Cached the static minimap route and added a repeatable browser benchmark.
- Redesigned the pre-race garage with a live circuit outline, clearer car/track/setup controls, a direct solo practice action and compact mobile layouts. Moved GLB import to settings.
- Tuned AI pace and geometry-based racing lines, anticipatory traffic braking and clear-lane overtaking. Added race-only tyre response tuning to reduce cornering slide without increasing peak grip.
- Added class-matched GT3/Formula four-car grids with independent opponent entries, an optional original mixed grid, persistent grid selection and entry identifiers on results.
- Expanded the built-in race roster to 12 original designs (nine GT3, three Formula), adding eight distinct fictional simcade setups and sculpted race meshes while leaving the physics lab intact. Keep active grids at four entries.
- Added Rookie, Normal and Pro AI pace settings, with bounded speed plans and no catch-up boosts.
- Added the Monza and Silverstone mapped 2D circuits, shared geometry/contact ribbons and original illustrative scenery.
- Added single flying-lap qualifying, simulated isolated AI qualifying, ordered starting grids, and a three-round Championship with qualifying before each race and points after AI finish.
