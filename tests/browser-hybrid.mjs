import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';
const server=createLocalServer().listen(0,'127.0.0.1');
let browser;
try{
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  const executablePath=process.env.GT3_CHROMIUM_PATH;
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),
    args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url+'/index.html');
  await page.locator('#garage').waitFor({state:'visible',timeout:60000});
  assert.equal(await page.locator('#trackChoice').inputValue(),'albert');
  for(const id of ['albert','club','monza','silverstone']){
    if(id!=='albert')await page.locator('#trackChoice').selectOption(id);
    await page.locator('#garage').waitFor({state:'visible',timeout:60000});
    assert.ok(await page.locator('#world').isVisible());
    assert.ok(await page.locator('#plan').isHidden());
    assert.ok(await page.locator('#world').evaluate(c=>!!c.getContext('webgl2')&&c.width>1));
    assert.match(await page.locator('#counter').innerText(),/\/ 12/);
    await page.locator('#quickSolo').tap();
    await page.locator('#hud').waitFor({state:'visible'});
    await page.keyboard.down('w');
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>10,{},{timeout:60000});
    await page.keyboard.up('w');
    if(process.env.GT3_SCREENSHOT_DIR)await page.screenshot({path:process.env.GT3_SCREENSHOT_DIR+'/'+id+'.png'});
    await page.locator('#view').tap();
    assert.equal(await page.locator('#cameraMode').innerText(),'ไล่ตามระยะไกล');
    await page.locator('#pause').tap();
    await page.locator('#exit').tap();
    assert.deepEqual(errors,[]);
    console.log('PASS hybrid 3D WebGL, acceleration, camera, no GPU console errors:',id);
  }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
