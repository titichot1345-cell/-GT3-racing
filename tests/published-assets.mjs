import { chromium } from 'playwright';
import { createLocalServer } from '../scripts/serve.mjs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const server=createLocalServer();server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({headless:true,executablePath:process.env.GT3_CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/race.html?render=2d');
 await page.locator('#garage').waitFor({state:'visible',timeout:60000});
 const manifest=await page.evaluate(async()=>await (await fetch('assets/manifest.json')).json());
 for(const car of manifest.cars){
  const result=await page.evaluate(async car=>{
    const {localPack}=await import('./src/race/assets.js');
    const parts=await Promise.all((car.parts??[car.path]).map(async p=>(await fetch(p)).arrayBuffer()));
    const pack=await localPack([new File(parts,car.path.split('/').pop())],'club');
    const m=pack.fleet.at(-1);return {name:m.title,vehicles:pack.fleet.length,wheels:Object.keys(m.wheelVisuals)};
  },car);
  assert.equal(result.name,car.name);assert.equal(result.vehicles,13);assert.equal(result.wheels.length,4);
  console.log('PASS',result);
 }
 const track=await page.evaluate(async path=>{
  const {localPack}=await import('./src/race/assets.js');
  const pack=await localPack([new File([await (await fetch(path)).arrayBuffer()],'spa.glb')]);
  const n=pack.course.points.length,valid=pack.course.points.filter(([x,y,z])=>['road','kerb'].includes(pack.surface(x,z))).length;
  return {length:pack.course.length,samples:n,onRoad:valid,wall:typeof pack.course.resolveWall==='function'};
 },manifest.track);
 assert.ok(track.onRoad/track.samples>.98);assert.ok(track.wall);console.log('PASS',track);
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
