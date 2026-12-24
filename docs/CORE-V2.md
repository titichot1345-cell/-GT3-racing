# V2 • Core stabilization — in progress

## Scope and use

Start the built site at index.html, follow GT3 • Race, then select Albert Park 2D.
Club Circuit, imported packs and the physics lab retain their existing renderers.
Albert uses Canvas 2D in the garage and race. The prior Three.js track data still
supplies geometry, contacts and walls. No new map or replacement physics engine
is required. See [map sources and limitations](ALBERT-PARK.md).

Choose the camera button for follow, wide, close, north-up and fixed-zone views.
In settings enable FPS statistics. After a drive, export the latest 120 records
from settings before restarting. Capture is local, approximately every 0.75 s
of active frames. Restart clears the buffer. Raw pedal and steering commands are
sampled before assistance. Speed is m/s, heading rates and wheel speeds are rad/s,
angles radians, loads N, offsets and unwrapped distance metres, accelerations m/s²,
heap bytes when available. Hz counts simulation ticks per wall-clock second,
including the initial countdown. It can fall below 120 with long frames.

## Defects, changes and checks

| Finding | Change | Validation |
| --- | --- | --- |
| The inside of a mapped bend near 4,095 m folded back over asphalt. | Relax high-curvature samples locally against a 13 m radius threshold before normalizing distance. Follow polyline vertices and refine heading changes. | The intermediate pre-relaxation scan had 28 non-road hits out of 52,780. The corrected scan has zero. Winding is consistent in each projected strip. |
| Grass extended under pit asphalt. The height query could choose a different triangle from the surface query. | End the verge at the pit strip. Paint scenery before asphalt, then markings and kerbs. | 326 pit probes include a deliberately low height reference. |
| Velocity changed during collision resolution but HUD speed could persist for one tick. | Refresh body velocities and speed before timing and HUD updates. | A controlled wall impulse produces 5 m/s immediately. |
| Gate times were quantized to the end of a physics tick. | Interpolate at each crossing and freeze the session at the player's crossing time. | Fractional crossing, reverse crossing, lap totals and frozen result tests. |

## QA record

- Node suite passed 131 tests. Run npm ci, npm test, then npm run test:browser with a compatible Chromium.
- In a separate headless simulation using assisted Porsche-2024 with three rivals,
  continuous throttle and no stint options, five laps completed in 769.542 simulated
  seconds over 92,346 ticks with zero contacts. This is a solver run, not an FPS benchmark.
- The centerline is normalized to 5,278 m. The 14-turn count is reference metadata.
  The smoothing threshold is a geometry safeguard, not a surveyed corner radius.
- Open checks include 10/30-lap endurance, physical hardware, memory trends,
  comparative frame times and handling. The initial headless browser run showed
  a low instantaneous FPS reading. No sustained 60 FPS claim is made.
- AI still follows speed plans, and sector gates still use thirds. New pit services,
  revised vehicle calibration, race modes and replay remain outside this patch.

## Rendering and diagnostics checks

The browser suite enters from index.html, selects Albert, accelerates, switches
camera, checks a local JSON download, then returns to Club. The pixel test uses
220 overlapping north-up views in the same Canvas renderer, without car sprites.
It checks three lateral positions per metre at the center and ±85% of half-width,
including the lap seam. No green was detected in 15,840 samples. This samples
the interior and does not prove every edge pixel at every zoom.

The minimap now caches the two strokes of the static route once per course.
Car markers are redrawn each frame. The table shows medians of ten consecutive
HUD windows after 12 km/h on the same 844×390 touch emulation, medium preset,
Albert Park, four cars, Chromium 158 with software SwiftShader. Both runs used
the new 2D track. The comparison isolates the minimap change, with one run
per configuration. Machine load and emulation affect the result.

| Route drawing | FPS | Frame ms | Observed physics ticks/s |
| --- | ---: | ---: | ---: |
| Every frame | 6.5 | 156.65 | 35.5 |
| Cached | 15.5 | 63.95 | 85.5 |

Use npm run build and node tests/albert-benchmark.mjs. Set GT3_CHROMIUM_PATH
to a local executable when needed. The optional --cpu-canvas flag disables
accelerated Canvas 2D only in the benchmark. The game keeps browser defaults.
The physics integrator still advances in 1/120 s steps. Long frames are capped
at 160 ms of catch-up, so simulation can lag wall time. Profile on mobile
before drawing conclusions about production performance.

## Garage UI update

The race setup screen uses a dark motorsport palette with a lime primary action.
Its circuit outline is projected from the active course points. The start marker
uses the same zero-distance point as the HUD. Track, laps, stint setup, car
selection, specifications and recording preview remain available. The direct
solo action invokes the existing one-car practice session. Local GLB import
is under settings. The existing index.html physics lab and driving HUD stay
unchanged. Layout tests cover compact portrait and landscape viewports.
