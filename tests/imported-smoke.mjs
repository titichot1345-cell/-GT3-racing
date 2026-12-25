import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const server=createLocalServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({headless:true,executablePath:process.env.GT3_CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/race.html');
 await page.locator('#garage').waitFor({state:'visible',timeout:60000});
 await page.locator('#files').setInputFiles(['assets/Spa-Francorchamps-1992.glb','assets/Mercedes-F1-2020.glb']);
 await page.waitForFunction(()=>document.querySelector('#name').textContent.includes('1992'),{},{timeout:120000});
 console.log('imported track:',await page.locator('#details').textContent());
 assert.match(await page.locator('#details').textContent(),/13 คัน/);
 await page.locator('#prev').click();
 assert.match(await page.locator('#model').textContent(),/Mercedes/);
 await page.locator('#onboard').setInputFiles('assets/F1-recorded.gt3audio');
 await page.waitForFunction(()=>document.querySelector('#bankStatus').textContent.includes('19'));
 await page.locator('#start').click();
 await page.locator('#hud').waitFor({state:'visible'});
 await page.waitForTimeout(4000);
 assert.deepEqual(errors,[]);
 console.log('imported track + car + audio bank, driving HUD, no page error');
}finally{await browser.close();server.close()}
