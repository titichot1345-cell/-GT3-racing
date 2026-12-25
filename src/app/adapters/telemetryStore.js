/**
 * Presentation adapter for immutable, low-frequency race snapshots.
 * The simulation remains authoritative; this module never steps physics.
 */

let snapshot = Object.freeze({});
const listeners = new Set();

function assertSnapshotValue(value, seen = new WeakSet()) {
  if (value === null || ['string', 'number', 'boolean', 'undefined'].includes(typeof value)) {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new TypeError('snapshot numbers must be finite');
    }
    return;
  }

  if (typeof value !== 'object') {
    throw new TypeError('snapshot values must be plain data');
  }
  if (seen.has(value)) throw new TypeError('snapshot must not contain circular references');
  seen.add(value);

  const isArray = Array.isArray(value);
  const prototype = Object.getPrototypeOf(value);
  if (!isArray && prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('snapshot values must be plain objects or arrays');
  }

  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === 'symbol') {
      throw new TypeError('snapshot symbol properties are not supported');
    }

    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) {
      throw new TypeError('snapshot accessors are not supported');
    }
    if (isArray && key === 'length') continue;
    if (!descriptor.enumerable) {
      throw new TypeError('snapshot properties must be enumerable');
    }
    assertSnapshotValue(descriptor.value, seen);
  }

  seen.delete(value);
}

function freezeSnapshot(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) freezeSnapshot(child, seen);
  return Object.freeze(value);
}

export function getSnapshot() {
  return snapshot;
}

export function subscribe(listener) {
  if (typeof listener !== 'function') throw new TypeError('listener must be a function');
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Publish a complete UI snapshot at a deliberately low presentation rate. */
export function publishSnapshot(nextSnapshot) {
  if (!nextSnapshot || typeof nextSnapshot !== 'object' || Array.isArray(nextSnapshot)) {
    throw new TypeError('snapshot must be a plain object');
  }
  assertSnapshotValue(nextSnapshot);
  snapshot = freezeSnapshot(structuredClone(nextSnapshot));
  for (const listener of [...listeners]) listener();
  return snapshot;
}
