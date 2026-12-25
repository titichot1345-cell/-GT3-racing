# React Foundation — Phase A

## Goal

Introduce React as the owner of presentation and application navigation while keeping the existing simulation runtime independent. This phase is deliberately additive: it must not replace the current vanilla-JavaScript race entry points or alter physics, AI, input, audio, track data, or Three.js rendering.

## Repository baseline

- The current application is JavaScript ES modules, not React.
- `index.html` boots the powertrain lab through `main.js`.
- `race.html` boots the race through `src/race/main.js`.
- Three.js 0.180.0 is pinned and locally bundled by `scripts/build.mjs`; runtime CDNs are prohibited.
- Existing build and test contracts are defined by `package.json`, `scripts/build.mjs`, and `tests/build.test.js`.

## Target boundary

React will own:
- Garage and vehicle-selection presentation.
- Settings panels and accessible form controls.
- Race HUD presentation and results screens.
- Navigation between application screens.

The existing runtime will continue to own:
- Physics stepping and vehicle state.
- AI, race progression, qualifying and championship rules.
- Three.js/WebGL scene lifecycle and rendering.
- Input sampling, audio playback, tyre and fuel simulation.

## Integration contract

1. React must not run the physics loop or render at the simulation tick rate.
2. The simulation publishes immutable, low-frequency UI snapshots through a small telemetry/state adapter.
3. React sends user intents to the runtime through explicit commands; it does not mutate physics state directly.
4. The Three.js renderer owns its canvas and WebGL context. React may mount/unmount its host element but must not recreate the renderer on ordinary UI updates.
5. All runtime dependencies must be pinned, installed from the lockfile, and bundled locally. No CDN imports.
6. Existing vanilla entry points remain functional until the React route has parity and its tests pass.

## Proposed source layout

```text
src/app/
  App.jsx
  mount.jsx
  app.css
  components/
    Garage/
    HUD/
    Settings/
    Results/
  adapters/
    gameCommands.js
    telemetryStore.js
```

## Phase A implementation sequence

1. Add pinned React and React DOM runtime dependencies plus a pinned local JSX bundler; update the lockfile with npm.
2. Add a React mount point and a minimal application shell without changing either existing entry point.
3. Add an adapter interface with subscribe/getSnapshot and command methods; do not connect it to high-frequency physics state yet.
4. Extend the build to bundle the React shell into local assets while preserving the existing Three.js vendor bundle and both existing HTML pages.
5. Add tests for mounting, snapshot subscription, command boundaries, build output, and preservation of existing routes.
6. Run `npm ci`, `npm test`, and `npm run test:browser`; record exact results and any environment limitations.

## Acceptance criteria

- Existing powertrain lab and race pages still load.
- React shell mounts without errors and does not own the simulation loop.
- No physics, AI, input, audio, or renderer behavior changes in this phase.
- Build output contains local React and Three.js bundles; no runtime CDN requests.
- All existing tests and new foundation tests pass.
- No deployment, CI workflow, paid service, or scheduled job is enabled by this phase.

## Current status

- Planning and repository-boundary review completed.
- Added `src/app/adapters/telemetryStore.js`: immutable snapshot publication and subscription API.
- Added `src/app/adapters/gameCommands.js`: explicit command registration and dispatch boundary.
- Added `tests/app-adapters.test.js` for snapshot immutability, notifications, validation, and command dispatch.
- Existing simulation systems and both HTML entry points are unchanged.
- React/React DOM dependencies, JSX bundling, lockfile updates, and browser mounting tests are still pending. The React mount source now exists but is not wired into the build or HTML entry points. The execution environment could not reach the npm registry, so dependency metadata was not fabricated.

- Added an isolated React presentation shell in `src/app/App.jsx`, `src/app/mount.jsx`, and `src/app/app.css`. It provides Garage, HUD, Settings, and Results navigation; HUD/Results read immutable telemetry snapshots only.
- The React shell is source-only at this point: it is not yet referenced by either HTML entry point or the production build. React dependencies, JSX bundling, lockfile, and browser mounting tests remain blocked until npm registry access is restored.
- Tests have been added but have not yet been executed in this environment.


## Adapter hardening update

- Telemetry snapshots now reject circular references, non-plain objects, and non-finite numeric values before publication.
- Snapshot trees are deeply frozen after cloning; subscribers receive notifications only after a complete snapshot is ready.
- Game command names are normalized, and unregister callbacks are idempotent and only remove the handler they registered.
- Added regression coverage for these validation and lifecycle cases.
- A local isolated Node.js run of the adapter test cases completed with **6 passed, 0 failed**. This is not a full repository test run; project dependencies, production build, and browser smoke tests remain unverified because npm registry access is unavailable.
