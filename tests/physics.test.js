import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR, STEP, createPhysics } from '../src/physics/engine.js';
function run(engine, seconds, input, hz = 60) {
  for (let i = 0; i < seconds * hz; i++) engine.advance(1 / hz, input);
  return engine.state;
}
test('stationary and brake at rest', () => {
  const engine = createPhysics();
  assert.equal(run(engine, 2, { brake: 1 }).speed, 0);
  assert.equal(engine.state.distance, 0);
});
test('throttle accelerates and shifts gears', () => {
  const engine = createPhysics();
  const state = run(engine, 12, { throttle: 1 });
  assert.ok(state.speed * 3.6 > 100);
  assert.ok(state.gear > 1 && state.gear <= 6);
  assert.ok(state.rpm <= CAR.redlineRPM);
  assert.ok(state.drag > 0 && state.downforce > 0);
  assert.ok(state.z < 0);
});
test('coasting loses speed and braking stops without reverse', () => {
  const engine = createPhysics();
  run(engine, 5, { throttle: 1 });
  const start = engine.state.speed;
  run(engine, 2, {});
  assert.ok(engine.state.speed < start);
  run(engine, 12, { brake: 1, throttle: 1 });
  assert.equal(engine.state.speed, 0);
  assert.equal(engine.state.driveForce, 0);
  assert.equal(engine.state.gear, 1);
});
test('turns in both directions and preserves finite coordinates', () => {
  const right = createPhysics(), left = createPhysics();
  run(right, 3, { throttle: 1 }); run(left, 3, { throttle: 1 });
  run(right, 1, { throttle: .5, steer: 1 }); run(left, 1, { throttle: .5, steer: -1 });
  assert.ok(right.state.x > 0 && left.state.x < 0);
  assert.ok(Math.abs(right.state.x + left.state.x) < 1e-8);
  assert.ok(Math.abs(right.state.z - left.state.z) < 1e-8);
  assert.ok(Math.abs(right.state.heading + left.state.heading) < 1e-8);
});
test('fixed step gives equivalent simulation at 30/60/120 FPS', () => {
  const states = [30, 60, 120].map(hz => {
    const p = createPhysics();
    run(p, 10, { throttle: .85, steer: .2 }, hz);
    assert.equal(p.state.steps, 1200);
    return { ...p.state };
  });
  assert.deepEqual(states[0], states[1]);
  assert.deepEqual(states[1], states[2]);
});
test('forces obey approximate combined grip budget', () => {
  const engine = createPhysics();
  run(engine, 8, { throttle: 1, steer: 1 });
  const s = engine.state;
  const limit = CAR.grip * (CAR.mass * CAR.gravity + s.downforce);
  assert.ok(Math.hypot(s.driveForce, s.lateralAccel * CAR.mass) <= limit + 1e-8);
  assert.ok(Math.abs(s.steerAngle) <= CAR.maxSteer);
});
test('invalid time and controls remain finite; long frame is bounded', () => {
  const engine = createPhysics();
  engine.advance(NaN, { throttle: NaN });
  engine.advance(-10, { throttle: 1 });
  assert.equal(engine.state.steps, 0);
  engine.advance(99, { throttle: Infinity, steer: -99, brake: NaN });
  assert.equal(engine.state.steps, 30);
  for (const value of Object.values(engine.state)) assert.ok(Number.isFinite(value));
});
test('reset clears state and accumulated time', () => {
  const engine = createPhysics();
  run(engine, 2, { throttle: 1, steer: .5 });
  engine.advance(STEP / 2);
  engine.reset();
  assert.deepEqual(engine.state, createPhysics().state);
  engine.advance(STEP / 2);
  assert.equal(engine.state.steps, 0);
});
