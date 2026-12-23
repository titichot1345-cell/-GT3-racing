const status = document.querySelector('#status');
try {
  const [{ createRenderer }, { createPhysics }, { createControls }] = await Promise.all([
    import('./src/renderer/webgl.js'), import('./src/physics/engine.js'), import('./src/input/controls.js')
  ]);
  const renderer = createRenderer(document.querySelector('#track'));
  const physics = createPhysics();
  const controls = createControls(document.querySelector('#controls'), () => physics.reset());
  const speed = document.querySelector('#speed');
  const gear = document.querySelector('#gear');
  const rpm = document.querySelector('#rpm');
  let previous = performance.now();
  function frame(now) {
    physics.advance(Math.max(0, (now - previous) / 1000), controls.read());
    previous = now;
    const state = physics.state;
    renderer.draw(state);
    speed.textContent = (state.speed * 3.6).toFixed(0);
    gear.textContent = state.gear;
    rpm.textContent = state.rpm.toFixed(0);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  status.textContent = 'Vehicle physics test • 120 Hz';
} catch (error) {
  status.textContent = 'Unable to start: ' + error.message;
}
