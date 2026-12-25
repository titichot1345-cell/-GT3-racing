/**
 * Explicit intent boundary between presentation and the simulation runtime.
 * No physics state is exposed or mutated directly by the UI.
 */
const handlers = new Map();

export function registerGameCommand(name, handler) {
  if (typeof name !== 'string' || !name.trim()) throw new TypeError('command name is required');
  if (typeof handler !== 'function') throw new TypeError('command handler must be a function');

  const commandName = name.trim();
  if (handlers.has(commandName)) throw new Error(`Command already registered: ${commandName}`);
  handlers.set(commandName, handler);

  let registered = true;
  return () => {
    if (!registered) return;
    registered = false;
    if (handlers.get(commandName) === handler) handlers.delete(commandName);
  };
}

export function dispatchGameCommand(name, payload = undefined) {
  if (typeof name !== 'string' || !name.trim()) throw new TypeError('command name is required');
  const commandName = name.trim();
  const handler = handlers.get(commandName);
  if (!handler) throw new Error(`Unknown game command: ${commandName}`);
  return handler(payload);
}
