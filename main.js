const status = document.querySelector('#status');
try {
  const [{ createRenderer, VIEWS }, { createPhysics }, { createControls, createViewSelector }] = await Promise.all([
    import('./src/renderer/webgl.js'), import('./src/physics/engine.js'), import('./src/input/controls.js')
  ]);
  const renderer = createRenderer(document.querySelector('#track'));
  const physics = createPhysics();
  const controls = createControls(document.querySelector('#controls'), () => physics.reset());
  const selectedView = createViewSelector(document.querySelector('#camera'), VIEWS);
  const speed = document.querySelector('#speed');
  const gear = document.querySelector('#gear');
  const rpm = document.querySelector('#rpm');
  const rows = Object.fromEntries([...document.querySelectorAll('[data-wheel]')].map(row =>
    [row.dataset.wheel, Object.fromEntries([...row.querySelectorAll('[data-field]')]
      .map(cell => [cell.dataset.field, cell]))]));
  let lastTelemetry = -Infinity;
  let previous = performance.now();
  function frame(now) {
    physics.advance(Math.max(0, (now - previous) / 1000), controls.read());
    previous = now;
    const state = physics.state;
    renderer.draw(state, selectedView());
    speed.textContent = (state.speed * 3.6).toFixed(0);
    gear.textContent = state.gear;
    rpm.textContent = state.rpm.toFixed(0);
    if (now - lastTelemetry >= 100) {
      for (const wheel of state.wheels) {
        const cells = rows[wheel.id];
        cells.load.textContent = wheel.normalLoad.toFixed(0);
        cells.slip.textContent = (wheel.slipRatio * 100).toFixed(1);
        cells.angle.textContent = (wheel.slipAngle * 180 / Math.PI).toFixed(1);
        cells.grip.textContent = (wheel.utilization * 100).toFixed(0);
      }
      lastTelemetry = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  status.textContent = 'Four-wheel tyre physics • 120 Hz';
  status.classList.add('ready');
} catch (error) {
  status.textContent = 'Unable to start: ' + error.message;
}
