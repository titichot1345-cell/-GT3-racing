import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';

const server=createLocalServer().listen(0,'127.0.0.1');
let browser;
try {
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  const executablePath=process.env.GT3_CHROMIUM_PATH;
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-webgl']});
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()+': '+r.failure()?.errorText));
  await page.goto(url+'/index.html?test=2d');
  await page.locator('#compatibility').waitFor({state:'visible',timeout:60000});
  assert.match(await page.locator('#loadingText').innerText(),/WebGL 2/);
  assert.ok(await page.locator('#garage').isHidden());
  assert.ok(await page.locator('#plan').isHidden());
  await page.locator('#compatibility').tap();
  await page.locator('#garage').waitFor({state:'visible',timeout:60000});
  assert.match(page.url(),/render=2d/);
  assert.equal(await page.locator('#trackChoice').inputValue(),'albert');
  assert.equal(await page.evaluate(()=>document.createElement('canvas').getContext('webgl2')===null),true);
  for(const id of ['albert','club','monza','silverstone']){
    await page.locator('#trackChoice').selectOption(id);
    await page.locator('#garage').waitFor({state:'visible',timeout:60000});
    assert.equal(await page.locator('#plan').isVisible(),true);
    assert.equal(await page.locator('#world').isHidden(),true);
    assert.match(await page.locator('#counter').innerText(),/\/ 12/);
    assert.ok(await page.locator('#plan').evaluate(c=>c.getContext('2d')!==null&&c.width>1));
    await page.locator('#start').tap();
    await page.locator('#hud').waitFor({state:'visible'});
    await page.keyboard.down('w');
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>5,{}, {timeout:30000});
    await page.keyboard.up('w');
    await page.locator('#view').tap();
    assert.equal(await page.locator('#cameraMode').innerText(),'มุมกว้าง');
    await page.locator('#pause').tap();
    await page.locator('#exit').tap();
    console.log('PASS no-WebGL 2D race start, acceleration, camera, garage:',id);
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();await new Promise(r=>server.close(r));
}
