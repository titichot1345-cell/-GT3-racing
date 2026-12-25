/**
 * Explicit intent boundary between presentation and the simulation runtime.
 * No physics state is exposed or mutated directly by the UI.
 */
const handlers = new Map();

export function registerGameCommand(name, handler) {
  if (typeof name !== 'string' || !name.trim()) throw new TypeError('command name is required');
  if (typeof handler !== 'function') throw new TypeError('command handler must be a function');
  if (handlers.has(name)) throw new Error(`Command already registered: ${name}`);
  handlers.set(name, handler);
  return () => handlers.delete(name);
}

export function dispatchGameCommand(name, payload = undefined) {
  const handler = handlers.get(name);
  if (!handler) throw new Error(`Unknown game command: ${name}`);
  return handler(payload);
}
