import test from 'node:test';
import assert from 'node:assert/strict';
import { getSnapshot, publishSnapshot, subscribe } from '../src/app/adapters/telemetryStore.js';
import { dispatchGameCommand, registerGameCommand } from '../src/app/adapters/gameCommands.js';

test('telemetry store publishes immutable snapshots and notifies subscribers', () => {
  const events = [];
  const stop = subscribe(() => events.push(getSnapshot()));
  const input = { speedKmh: 123, tyres: { compound: 'medium' } };
  const result = publishSnapshot(input);
  stop();
  assert.equal(events.length, 1);
  assert.equal(result.speedKmh, 123);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.tyres), true);
  assert.notEqual(result, input);
  assert.throws(() => { result.speedKmh = 0; }, TypeError);
});

test('telemetry store rejects invalid snapshots', () => {
  assert.throws(() => publishSnapshot(null), /plain object/);
  assert.throws(() => publishSnapshot([]), /plain object/);
});

test('game commands require explicit registration and dispatch', () => {
  assert.throws(() => dispatchGameCommand('race.start'), /Unknown game command/);
  let received;
  const unregister = registerGameCommand('race.start', payload => { received = payload; return 'accepted'; });
  assert.equal(dispatchGameCommand('race.start', { grid: 1 }), 'accepted');
  assert.deepEqual(received, { grid: 1 });
  unregister();
  assert.throws(() => dispatchGameCommand('race.start'), /Unknown game command/);
});
