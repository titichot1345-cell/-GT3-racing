import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';

async function checkLayout(page) {
  const result = await page.evaluate(() => {
    const elements = [...document.querySelectorAll('main, #tyre-panel, #controls button')];
    const rects = elements.map(e => e.getBoundingClientRect());
    const fits = rects.every(r => r.left >= 0 && r.right <= innerWidth &&
      r.top >= 0 && r.bottom <= innerHeight && r.width > 0 && r.height > 0);
    const separated = rects.every((a, i) => rects.slice(i + 1).every(b =>
      a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom));
    const speed = document.querySelector('#speed').getBoundingClientRect();
    return { fits: fits && document.documentElement.scrollWidth <= innerWidth,
      separated, speedWidth: speed.width };
  });
  assert.ok(result.fits, 'HUD, tyre panel and driving controls must fit the viewport');
  assert.ok(result.separated, 'HUD, tyre panel and driving controls must not overlap');
  return result.speedWidth;
}

// Compare actual pixels at a fixed chassis pose. Each near-side wheel must
// change the image independently, and an identical frame must stay identical.
async function checkWheelVisibility(page) {
  const result = await page.evaluate(async () => {
    const { createRenderer } = await import('/src/renderer/webgl.js');
    const { createPhysics } = await import('/src/physics/engine.js');
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;visibility:hidden';
    document.body.appendChild(canvas);
    try {
      const renderer = createRenderer(canvas);
      const { state } = createPhysics();
      const gl = canvas.getContext('webgl2');
      function read(view) {
        renderer.draw(state, view);
        const pixels = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed');
        return pixels;
      }
      function changed(a, b) {
        let n = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (a[i] !== b[i] || a[i+1] !== b[i+1] || a[i+2] !== b[i+2]) n++;
        }
        return n;
      }
      const counts = {};
      for (const [view, side] of [[undefined, 'R'], ['Left', 'L']]) {
        const baseline = read(view);
        if (changed(baseline, read(view)) !== 0) throw Error('Unstable image baseline');
        for (const wheel of state.wheels.filter(w => w.id.endsWith(side))) {
          wheel.angle = Math.PI / 2;
          counts[wheel.id] = changed(baseline, read(view));
          wheel.angle = 0;
        }
      }
      return counts;
    } finally { canvas.remove(); }
  });
  for (const id of ['FL', 'FR', 'RL', 'RR']) {
    assert.ok(result[id] > 5, id + ' wheel spin is hidden in its inspection view');
  }
  console.log('Changed pixels per wheel', result);
}

const server = createLocalServer().listen(0, '127.0.0.1');
let browser;
try {
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const args = ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'];
  const executablePath = process.env.GT3_CHROMIUM_PATH || undefined;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}), args });
  console.log('Chromium', browser.version());
  async function openLab(options) {
    const context = await browser.newContext(options);
    const errors = [], external = [];
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin !== url) { external.push(route.request().url()); return route.abort(); }
      return route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(request.url() + ': ' + request.failure()?.errorText));
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('120 Hz'), { }, { timeout: 20000 });
    assert.ok(await page.locator('canvas').evaluate(canvas => canvas.getContext('webgl2') !== null && canvas.width > 0));
    await page.waitForFunction(() => {
      const cells = [...document.querySelectorAll('[data-wheel] [data-field="load"]')];
      return cells.length === 4 && cells.every(c => Number(c.textContent) > 0);
    });
    assert.equal(await page.locator('[data-wheel]').count(), 4);
    await checkLayout(page);
    return { context, page, errors, external };
  }
  const desktop = await openLab({ viewport: { width: 960, height: 640 } });
  const d = desktop.page;
  assert.match(await d.locator('#camera').textContent(), /Right/);
  await d.keyboard.press('c');
  assert.match(await d.locator('#camera').textContent(), /Rear/);
  await d.keyboard.press('c');
  assert.match(await d.locator('#camera').textContent(), /Left/);
  await d.keyboard.down('w');
  await d.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
  await d.keyboard.down('d');
  await d.waitForFunction(() => [...document.querySelectorAll('[data-field="angle"]')].some(c => Math.abs(Number(c.textContent)) > .1));
  await d.keyboard.press('r');
  // Held keys should remain cleared even while the browser keeps emitting repeats.
  await d.waitForTimeout(350);
  assert.equal(Number(await d.locator('#speed').textContent()), 0);
  assert.ok(await d.locator('[data-field="slip"]').evaluateAll(cells => cells.every(c => Number(c.textContent) === 0)));
  await d.keyboard.up('d'); await d.keyboard.up('w');
  await d.keyboard.down('w');
  await d.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
  await d.keyboard.up('w');
  await d.keyboard.down('s');
  await d.waitForFunction(() => Number(document.querySelector('#speed').textContent) === 0);
  await d.keyboard.up('s');
  assert.deepEqual(desktop.errors, []);
  assert.deepEqual(desktop.external, []);
  await desktop.context.close();
  console.log('PASS desktop WebGL 2, keyboard acceleration, braking and reset; no external requests');

  const mobile = await openLab({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const m = mobile.page;
  await m.locator('#camera').tap();
  assert.match(await m.locator('#camera').textContent(), /Rear/);
  const cdp = await mobile.context.newCDPSession(m);
  const center = async locator => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const gas = await center(m.getByRole('button', { name: 'GAS' }));
  const right = await center(m.getByRole('button', { name: 'Steer right' }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...gas, id: 1 }, { ...right, id: 2 }] });
  await m.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
  await m.waitForFunction(() => [...document.querySelectorAll('[data-field="angle"]')].some(c => Math.abs(Number(c.textContent)) > .1));
  await checkLayout(m);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await m.getByRole('button', { name: 'RESET' }).tap();
  await m.waitForTimeout(200);
  assert.equal(Number(await m.locator('#speed').textContent()), 0);
  assert.deepEqual(mobile.errors, []);
  assert.deepEqual(mobile.external, []);
  await mobile.context.close();
  console.log('PASS mobile-emulated WebGL 2, simultaneous touch and reset; no external requests');
  const landscape = await openLab({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  assert.deepEqual(landscape.errors, []);
  assert.deepEqual(landscape.external, []);
  await landscape.context.close();
  console.log('PASS mobile-emulated landscape WebGL 2 and control layout; no external requests');

  const compact = await openLab({ viewport: { width: 480, height: 320 }, isMobile: true, hasTouch: true });
  const c = compact.page;
  const width = await checkLayout(c);
  await checkWheelVisibility(c);
  await c.keyboard.down('w');
  for (const kmh of [10, 100]) {
    await c.waitForFunction(limit => Number(document.querySelector('#speed').textContent) >= limit, kmh);
    assert.equal(await checkLayout(c), width, 'reserve three digits of speed even when stationary');
  }
  await c.keyboard.up('w');
  await c.keyboard.down('s');
  await c.waitForFunction(() => [...document.querySelectorAll('[data-field="slip"]')].some(el => Number(el.textContent) < -1));
  await checkLayout(c);
  await c.keyboard.up('s');
  assert.deepEqual(compact.errors, []);
  assert.deepEqual(compact.external, []);
  await compact.context.close();
  console.log('PASS compact 480x320, individual wheel visibility, moving HUD and braking; no external requests');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
