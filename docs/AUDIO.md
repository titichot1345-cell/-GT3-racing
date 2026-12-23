# Race audio and performance

## Listen and adjust

Open the sprint page after building and serving the project. Select a car and tap **ลองเสียง**. The same mixer used during racing plays a solo preview with simulated throttle, gear shifts and braking. Switching cars stops the preview. Starting a sprint activates the full field. Pausing or losing focus fades and suspends the audio context.

In **ตั้งค่า**, adjust master, engine, opponents and track effects independently. The last channel includes tyre noise, airflow and impacts. Browser storage retains these controls and graphics settings when permitted. Tap **เสร็จ** to close. Settings can also be opened from the pause menu.

### Optional recordings

Expand **นำเข้าเสียงเครื่องยนต์จริง**. Use steady engine recordings you have permission to use. Select WAV files on the local device. The game decodes the left channel and resamples to the output rate. It keeps these files in memory until reload. A new clip at the same profile and RPM replaces the old one.

| Profile | File example | Car selection |
| --- | --- | --- |
| V8 | `v8-3000.wav` | AMG and practice car 01 |
| Flat-six | `flat6-4500.wav` | Porsche variants and practice cars 02 and 03 |
| Turbo V6 | `hybrid-6000.wav` | Formula and practice car 04 |

Supply up to 12 clips, each 0.5–10 seconds, at 800–9,000 RPM and up to 6 MB. Use the simulated tachometer RPM for each filename. The mixer follows playback speed, overlaps loop boundaries and blends nearby clips by logarithmic RPM distance. Procedural sound covers gaps. The local recordings affect the player only.

## Sound model

- The player feeds engine torque, RPM, gear, limiter, individual tyre slip, speed and relative impacts into the mixer. The three voices vary bank order, resonant delays, harmonics and motor speed scaling. Drive ratios and dynamics remain those of the generic simulation.
- Engine events excite two filtered exhaust paths plus intake and chassis resonances. The signal includes gearbox whine, upshift cuts, downshift blips, overrun crackles and turbo noise on the hybrid profile. These are designed effects without measured manufacturer calibration.
- Opponents use estimated geared RPM, distance attenuation, radial Doppler shift, listener-relative panning and high-frequency damping. The Spa pit straight has a stronger stereo reflection zone. There is no ray-traced acoustic model.
- Wheel shoulders sample a spatial index of tagged surface triangles. Kerbs, grass and gravel have distinct sounds when the corresponding mesh is reached inside the existing collision corridor. Grip remains under the existing physics model.
- The audio worklet uses the device sample rate and a stereo soft limiter. A short queued PCM path handles browsers where the worklet cannot load. This fallback is more sensitive to rendering stalls. The app makes no network request for audio.

## Graphics

| Preset | Render scale | Texture edge cap | Camera range | Requested MSAA |
| --- | --- | --- | --- | --- |
| Low | 60% | 512 px | 410 m | Off |
| Medium | 80% | 1,024 px | 590 m | 2× |
| High | 100% | 2,048 px | 900 m | 4× |

Scale applies after the screen pixel budget. Hardware limits can lower MSAA. Automatic mode starts at medium for coarse pointers and high otherwise. It measures sustained frame time and adjusts render scale between 55% and 100%. Below 75% it disables MSAA, shortens the horizon and reduces opponent detail. Its 45/60 FPS control targets are tuning values.

Geometry batching partitions large track meshes and billboard batches into cells for frustum culling. The player keeps the full model. Four simplified opponent meshes use vertex colours, a single draw each and fixed wheels. The closest cars retain animated wheels. The game keeps the original texture sources available in memory for switching quality. The forest remains billboard-based at every setting.

## Validation

Run `npm test` and `npm run test:browser` with local Chromium. Automated coverage includes stereo bounds at 44.1, 48 and 96 kHz, deterministic rendering, mute, sample looping, spatial motion, surface lookup, detail reduction, automatic scaling and browser controls.

For a physical-device check, enable **แสดง FPS และภาระการเรนเดอร์**. Run the four-car field in landscape, then portrait. Record FPS, frame time, triangle and draw counts, texture count, internal render dimensions and asset preparation time. JS heap, if exposed, covers JavaScript memory only. Compare auto and fixed settings at the same point on the course. Repeat after 15 minutes to check heating, audio interruptions, controls, focus loss and recovery. Browser emulation does not establish phone frame rates or thermal stability.
