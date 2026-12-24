// Build before running. Keep this separate from the concurrent Node suite.
import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';
import { once } from 'node:events';

const server=createLocalServer().listen(0,'127.0.0.1');
let browser;
try {
  await once(server,'listening');
  const args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'];
  if(process.argv.includes('--cpu-canvas'))args.push('--disable-accelerated-2d-canvas');
  browser=await chromium.launch({executablePath:process.env.GT3_CHROMIUM_PATH || undefined,args});
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/race.html');
  await page.selectOption('#trackChoice','albert');
  await page.waitForFunction(()=>document.getElementById('name').textContent.includes('Albert'));
  await page.click('#options');
  await page.check('#stats');
  await page.selectOption('#quality','medium');
  await page.click('#done');
  await page.click('#start');
  await page.keyboard.down('w');
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>12);
  const samples=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const out=[],el=document.querySelector('#metrics');
    const timer=setTimeout(()=>reject(Error('Telemetry timeout')),60000);
    const observer=new MutationObserver(()=>{
      out.push(el.textContent);
      if(out.length===10){
        observer.disconnect();
        clearTimeout(timer);
        resolve(out);
      }
    });
    observer.observe(el,{childList:true});
  }));
  console.log(JSON.stringify({chromium:browser.version(),args,samples},null,2));
} finally {
  await browser?.close();
  server.close();
}
