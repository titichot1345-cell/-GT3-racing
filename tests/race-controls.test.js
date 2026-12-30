import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from '../src/race/controls.js';

const neutral = { throttle: 0, brake: 0, steer: 0 };

function fixture(t) {
  const events = new EventTarget();
  const pressed = new Set();
  const buttons = ['gas', 'brake', 'left', 'right'].map(drive => ({
    dataset: { drive }, setPointerCapture() {},
    classList: { toggle: (_, on) => on ? pressed.add(drive) : pressed.delete(drive) }
  }));
  let driving = false, dialog = false;
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.document = { querySelectorAll: () => buttons, querySelector: () => dialog };
  t.after(() => { delete globalThis.document; delete globalThis.addEventListener; });
  const input = controls(() => driving);
  return {
    input, pressed, buttons,
    drive(value) { driving = value; },
    dialog(value) { dialog = value; },
    key(code, repeat = false, handled = false) {
      const event = Object.assign(new Event('keydown', { cancelable: true }), { code, repeat });
      if (handled) event.preventDefault();
      events.dispatchEvent(event);
      return event.defaultPrevented;
    }
  };
}

test('garage and pause keys do not drive the car or steal arrow navigation', t => {
  const f = fixture(t);
  assert.equal(f.key('ArrowUp'), false);
  f.drive(true);
  assert.deepEqual(f.input.read(), neutral);
  assert.equal(f.key('KeyW'), true);
  assert.equal(f.input.read().throttle, 1);
  f.drive(false);
  f.input.reset();
  f.key('KeyW', true);
  f.key('KeyA');
  f.drive(true);
  f.key('KeyW', true);
  assert.deepEqual(f.input.read(), neutral);
  assert.equal(f.pressed.size, 0);
  f.key('KeyW');
  assert.equal(f.input.read().throttle, 1);
});

test('dialog and paused touches stay inert, independent race touches still work', t => {
  const f = fixture(t);
  const [gas, brake, left] = f.buttons;
  const touch = pointerId => ({ pointerId, preventDefault() {} });
  gas.onpointerdown(touch(4));
  f.drive(true);
  f.dialog(true);
  left.onpointerdown(touch(5));
  f.key('KeyW');
  f.dialog(false);
  assert.deepEqual(f.input.read(), neutral);
  gas.onpointerdown(touch(1));
  brake.onpointerdown(touch(2));
  left.onpointerdown(touch(3));
  assert.deepEqual(f.input.read(), { throttle: 0, brake: 1, steer: -1 });
  brake.onpointercancel(touch(2));
  assert.deepEqual(f.input.read(), { throttle: 1, brake: 0, steer: -1 });
  f.input.reset();
  assert.equal(f.pressed.size, 0);
});

test('keys consumed by another listener cannot re-arm race steering or brakes', t => {
  const f = fixture(t);
  f.drive(true);
  f.key('ArrowRight', false, true);
  f.key('KeyS', false, true);
  assert.deepEqual(f.input.read(), neutral);
  assert.equal(f.pressed.size, 0);
});
