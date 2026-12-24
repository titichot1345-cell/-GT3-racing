# V2 • Core stabilization — in progress

## Scope and use

Start the built site at index.html; the Albert Park hybrid 3D garage opens directly.
Roads, barriers and race cars use the original perspective Three.js renderer.
Built-in scenery is illustrated 2D billboard art, not volumetric trees or buildings.
Physics and track contact geometries are unchanged. The 2D renderer remains
an explicit compatibility option, not the default; WebGL 2 is required for 3D.
Imported GLB scenery depends on the supplied assets. See [map sources and limitations](ALBERT-PARK.md).

Choose the camera button for follow, distant follow, hood, front bumper and side views.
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
is under settings. The existing physics lab at lab.html and driving HUD stay
unchanged. Layout tests cover compact portrait and landscape viewports.

## Racecraft and simcade handling update

Rival pace factors are now bounded at 94/96/98% of the existing per-car
track speed plan (from 82.5/87/91.5% for a three-rival grid). Acceleration
is limited by each vehicle's power and driven-axle grip, braking by its brake
force and grip. Lane targets follow upcoming curvature, not a sine-wave weave;
rivals look at available space, hold room alongside other cars and brake
progressively if blocked. The opponent model remains a lightweight route
follower, not a second full four-wheel physics simulation. No rubber-banding
or artificial catch-up boost is added. At actual AI contact, bounded positional
separation remains a collision fallback.

Race mode alone raises front/rear cornering stiffness by 18%/22% respectively;
the tyre friction circle, surface multipliers, mass, drivetrain, inertia,
steering lock and physics lab settings are unchanged. This is an illustrative
simcade tune, not a calibrated real-car tyre parameter.

Deterministic first flying lap at Albert Park, four equal Porsche-2024
profiles, three-lap session, full throttle, default steering assist and no
stint setup; simulation time rather than real-time FPS:

| Driver | Before (s) | After (s) |
| --- | ---: | ---: |
| Player | 163.368 | 159.816 |
| Rival 1 | 176.935 | 163.741 |
| Rival 2 | 170.415 | 161.542 |
| Rival 3 | 164.865 | 159.634 |

No player contacts in either run. In isolated Porsche testing, acceleration to
160 km/h followed by an 0.8-second 85% steering command with 60% throttle
and then lift-off reduced peak absolute body lateral speed from 1.686 to
1.301 m/s (22.8%); velocity did not snap to heading. Automated checks cover
Porsche, AMG and Formula at 100, 160 and 220 km/h, grip budgets, wet/dry
AI limits, clear/blocked passing lanes, bounded rival contacts and the
Albert Park lap comparison. Human difficulty and physical-device handling
remain to be evaluated.

## Class-matched race entries

The selectable roster remains the original four built-in choices (three GT3
profiles and one Formula profile). Default same-class races contain four
entries from the selected class; the existing mixed grid remains selectable.
Missing entries are filled from available same-class cars with independent
body and wheel nodes. Clones are not new car designs, and imported liveries
are preserved. Imported copies share static geometry and LOD meshes' buffers.
Single-car practice still uses one driver. The mode is saved locally and
retained on retry, exit and track changes.

The new garage grid control selects the field rather than changing vehicle
performance. Formula opponents use the existing Formula physics and engine
voice, not a GT3 powertrain with an artificially raised speed. Rendering
continues to hide inactive entries, and finish classification includes an
entry number to distinguish repeat models. No track geometry or lab physics
changes are included. Physical-device performance and user difficulty
feedback remain pending.

A deterministic assisted Albert Park run (full throttle, no stint settings,
three-lap session) completed first flying laps in 161.48–163.88 simulated
seconds for the four-entry GT3 group, and 128.15–131.64 s for the Formula
group. Both recorded zero player contacts. These are model-level checks,
not measured real-car lap times or human playtest difficulty.

## Racing expansion — difficulty, roster, mapped tracks and events

Three pace choices use bounded factors of the existing corner/braking plan:
Rookie is 88% of Normal, Pro is 105.5% of Normal capped at the plan itself.
The race engine applies the chosen setting to opponents, including their
isolated qualifying laps; it does not modify player mass, grip or power.
On Albert Park with equal Porsche profiles, the isolated flying-lap ranges
were 175.329–181.027 s (Rookie), 159.634–164.435 s (Normal), and
157.372–158.303 s (Pro).

The roster now has twelve built-in entries: the original four plus Apex
V8-R, Vortex R600, Falcon GT-R, Orion RS, Nyx GT3, Tempest GT3, Formula Helix
and Formula Zenith. Their fictional setups derive from existing illustrative
GT3/Formula profiles and retain power caps. A new sculpted procedural renderer
uses metric wheel positions, curved cross-section meshes, separate cabins,
lights, splitters, aero wings and Formula open wheels. Canvas cars use
matching design proportions and colors. The geometry is stylized and not
a licensed or photorealistic OEM model. Three.js remains race rendering only;
the physics lab model was not changed. LOD meshes are generated lazily for
visible cars, and the active field remains at most four cars. The existing
three audio profiles are reused; no new recording assets added.

New circuits are Monza (5,793 m; 11 turns) and Silverstone (5,891 m; 18 turns).
Centerlines were obtained from Tomislav Bacinger's MIT-licensed
[f1-circuits](https://github.com/bacinger/f1-circuits) repository:
`circuits/it-1922.geojson` and `circuits/gb-1948.geojson`. See the full
[license](ALBERT-PARK-DATA-LICENSE.md). Reference dimensions:
[Monza F1 guide](https://www.formula1.com/it-IT/latest/article/circuit-guide-everything-you-need-to-know-about-the-autodromo-nazionale-monza.51PKqBRlxNs0fzLWQzsnd0)
and [Silverstone F1 guide](https://www.formula1.com/it-IT/latest/article/circuit-guide-everything-you-need-to-know-about-silverstone-2026.5Sl0O8g393enBWVIkjRzOr).
The polyline is projected into metre coordinates, relaxed near acute map
vertices and resampled/normalized to reference length. This is not laser
survey data: real widths, camber, heights, pit layouts and scenery are not
verified. New tracks use flat elevation, illustrative width and original
2D scenery; no Albert lake or fabricated drivable pit lane is added.
Interior asphalt validation at 1 m increments, centre and ±85% half-width,
found zero non-road probes on both new tracks (35,052 probes combined).
No track artwork or proprietary game assets were copied.

In Qualifying the player completes one timed flying lap; AI separately
run the same lightweight course controller and gate clocks. The resulting
times rank the entries into actual start slots, while the player's physics
solver and model remain index zero. The following race uses the selected
lap count and qualified grid. The Championship rotates the three mapped
circuits beginning at the selected mapped circuit (Albert by default),
with qualifying before every round. Entries remain the same, the points
table awards 25/18/15/12 to finishers, and ties are broken by wins then
entry order. AI still racing after the player finishes complete their race
with the same controller and remaining time; the player's finish clock
isn't altered. Duplicate scoring is rejected. Exiting the event discards
the current in-memory season; save/resume across reload and multiplayer
are not implemented.

Deterministic full Championship check: four original GT3 variants, Normal,
auto fuel/slick, full throttle with default assistance, one race lap per
round. All twelve race entries completed:
| Circuit | Player qualifying | Grid | Race position | Player contacts |
| --- | ---: | ---: | ---: | ---: |
| Albert Park | 157.491 s | 1 | 2 | 0 |
| Monza | 143.799 s | 1 | 2 | 1 |
| Silverstone | 172.703 s | 1 | 2 | 0 |

Final points by entry: 54, 36, 45, 75; player second. These results are from
the deterministic simulation, not a physical-device or human difficulty
test. The one Monza contact is a remaining tuning observation, not a
critical crash. Browser smoke checks launch of both new circuits, difficulty
selection, qualifying and Championship; the full-season test above exercises
the simulation and scoring, not interactive completion of an entire season.
