import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';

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
    await page.waitForTimeout(250);
    assert.equal(await page.locator('[data-wheel]').count(), 4);
    assert.ok(await page.locator('[data-wheel] [data-field="load"]').evaluateAll(cells =>
      cells.length === 4 && cells.every(c => Number(c.textContent) > 0)), 'all tyres show normal load');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('#controls button')].every(button => {
        const r = button.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
      })), 'controls must fit viewport');
    assert.ok(await page.evaluate(() => {
      const panel = document.querySelector('#tyre-panel').getBoundingClientRect();
      const others = [document.querySelector('main'), ...document.querySelectorAll('#controls button')];
      return panel.left >= 0 && panel.right <= innerWidth && panel.top >= 0 && panel.bottom <= innerHeight &&
        others.every(element => {
          const r = element.getBoundingClientRect();
          return r.right <= panel.left || r.left >= panel.right || r.bottom <= panel.top || r.top >= panel.bottom;
        });
    }), 'tyre telemetry must fit and not overlap HUD or controls');
    return { context, page, errors, external };
  }
  const desktop = await openLab({ viewport: { width: 960, height: 640 } });
  const d = desktop.page;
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
  const cdp = await mobile.context.newCDPSession(m);
  const center = async locator => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const gas = await center(m.getByRole('button', { name: 'GAS' }));
  const right = await center(m.getByRole('button', { name: 'Steer right' }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...gas, id: 1 }, { ...right, id: 2 }] });
  await m.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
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
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
