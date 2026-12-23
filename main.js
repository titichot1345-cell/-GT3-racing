const status = document.querySelector('#status');
try {
  const [{ createRenderer, VIEWS }, { createPhysics }, { createControls, createViewSelector, bindBumpButtons }] = await Promise.all([
    import('./src/renderer/webgl.js'), import('./src/physics/engine.js'), import('./src/input/controls.js')
  ]);
  const renderer = createRenderer(document.querySelector('#track'));
  const physics = createPhysics();
  const controls = createControls(document.querySelector('#controls'), () => physics.reset());
  const selectedView = createViewSelector(document.querySelector('#camera'), VIEWS);
  bindBumpButtons(document.querySelector('#tyre-panel'), physics.bump);
  const pitch = document.querySelector('#pitch');
  const roll = document.querySelector('#roll');
  const degrees = radians => (Math.round(radians * 18000 / Math.PI) / 100).toFixed(2) + '°';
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
      pitch.textContent = degrees(state.suspension.pitch);
      roll.textContent = degrees(state.suspension.roll);
      for (const wheel of state.wheels) {
        const cells = rows[wheel.id];
        cells.load.textContent = wheel.normalLoad.toFixed(0);
        const mm = Math.round(wheel.compression * 1000);
        cells.travel.textContent = mm > 0 ? '+' + mm : mm;
        cells.travel.style.setProperty('--travel', Math.min(Math.abs(mm), 50) + '%');
        cells.travel.classList.toggle('rebound', mm < 0);
        cells.travel.parentElement.classList.toggle('cycling', wheel.padTime > 0);
        cells.slip.textContent = (wheel.slipRatio * 100).toFixed(1);
        cells.angle.textContent = (wheel.slipAngle * 180 / Math.PI).toFixed(1);
        cells.grip.textContent = (wheel.utilization * 100).toFixed(0);
      }
      lastTelemetry = now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  status.textContent = 'Suspension lab · 120 Hz';
  status.classList.add('ready');
} catch (error) {
  status.textContent = 'Unable to start: ' + error.message;
}
