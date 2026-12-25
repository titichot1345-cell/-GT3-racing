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

test('telemetry store rejects invalid snapshot roots and non-plain values', () => {
  assert.throws(() => publishSnapshot(null), /plain object/);
  assert.throws(() => publishSnapshot([]), /plain object/);
  assert.throws(() => publishSnapshot({ updatedAt: new Date() }), /plain objects or arrays/);
  assert.throws(() => publishSnapshot({ speedKmh: Number.NaN }), /finite/);
});

test('telemetry store rejects circular snapshots', () => {
  const circular = {};
  circular.self = circular;
  assert.throws(() => publishSnapshot(circular), /circular references/);
});

test('telemetry store rejects accessors without invoking them', () => {
  let invoked = false;
  const snapshot = {};
  Object.defineProperty(snapshot, 'speedKmh', {
    enumerable: true,
    get() {
      invoked = true;
      return 123;
    },
  });

  assert.throws(() => publishSnapshot(snapshot), /accessors are not supported/);
  assert.equal(invoked, false);
});

test('telemetry store rejects symbol and hidden properties', () => {
  const symbolSnapshot = { speedKmh: 123, [Symbol('internal')]: 'hidden' };
  const hiddenSnapshot = { speedKmh: 123 };
  Object.defineProperty(hiddenSnapshot, 'internal', { value: 'hidden' });

  assert.throws(() => publishSnapshot(symbolSnapshot), /symbol properties/);
  assert.throws(() => publishSnapshot(hiddenSnapshot), /must be enumerable/);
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

test('game command names are normalized and unregister is idempotent', () => {
  const handler = () => 'ok';
  const unregister = registerGameCommand(' race.pause ', handler);
  assert.equal(dispatchGameCommand('race.pause'), 'ok');
  assert.throws(() => registerGameCommand('race.pause', handler), /already registered/);
  unregister();
  unregister();
  assert.throws(() => dispatchGameCommand('race.pause'), /Unknown game command/);
});

test('game command registration validates its inputs', () => {
  assert.throws(() => registerGameCommand('  ', () => {}), /name is required/);
  assert.throws(() => registerGameCommand('race.stop', null), /handler must be a function/);
});
