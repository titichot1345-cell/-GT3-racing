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
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url+'/index.html');
  await page.locator('#garage').waitFor({state:'visible',timeout:60000});
  await page.locator('#trackChoice').selectOption('club');
  await page.locator('#garage').waitFor({state:'visible',timeout:60000});
  await page.locator('#laps').selectOption('10');
  assert.equal(await page.locator('#laps').inputValue(),'10');
  await page.locator('#laps').selectOption('1');
  // Emulate a standard mapped gamepad through browser API input, not a physical device.
  await page.evaluate(()=>{
    const buttons=Array.from({length:8},()=>({value:0}));
    const pad={connected:true,mapping:'standard',axes:[0],buttons};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    window.testPad=pad;
  });
  await page.locator('#eventMode').selectOption('qualifying');
  await page.locator('#start').tap();
  await page.locator('#hud').waitFor({state:'visible'});
  await page.evaluate(()=>{window.testPad.buttons[7].value=.85;});
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>12,{},{timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#lapLine').textContent.includes('S1'),{},{timeout:60000});
  await page.evaluate(()=>{window.testPad.buttons[7].value=0;});
  await page.locator('#recover').tap();
  await page.locator('#lapValidity').waitFor({state:'visible'});
  assert.equal(await page.locator('#lapValidity').innerText(),'INVALID LAP');
  await page.locator('#pause').tap();
  await page.locator('#retry').tap();
  await page.waitForFunction(()=>document.querySelector('#lapValidity').hidden);
  await page.locator('#pause').tap();
  await page.locator('#exit').tap();
  assert.deepEqual(errors,[]);
  console.log('PASS 10-lap selection, browser-emulated analog gamepad acceleration, invalid qualifying lap and retry reset');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
