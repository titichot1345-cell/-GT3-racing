/**
 * Small presentation adapter for immutable, low-frequency race snapshots.
 * The simulation remains authoritative; this module never steps physics.
 */
let snapshot = Object.freeze({});
const listeners = new Set();

function freezeSnapshot(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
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
  snapshot = freezeSnapshot(structuredClone(nextSnapshot));
  for (const listener of [...listeners]) listener();
  return snapshot;
}
