import test from 'node:test';
import assert from 'node:assert/strict';
import { practicePack } from '../src/race/assets.js';
for(const id of ['albert','monza','silverstone','club'])test(id+' retains 3D road and cars with selective 2D scenery and 3D structures',()=>{
  const {track,fleet,course,surface}=practicePack(id);
  const cards=[];let solidRoad=0,structures=0;
  track.traverse(o=>{
    if(o.userData.scenery2D)cards.push(o);
    if(o.isMesh&&!o.userData.scenery2D){
      const name=o.material.name||'';
      assert.doesNotMatch(name,/^(leaf|trunk|skyline)/);
      if(/^(garage|stand)/.test(name))structures++;
      if(o.userData.surface==='road'||/road/i.test(name))solidRoad++;
    }
  });
  assert.ok(cards.length>0);
  for(const mesh of cards){
    assert.equal(mesh.geometry.attributes.position.count,4);
    assert.equal(mesh.geometry.index.count,6);
    assert.ok(mesh.material.map);
    assert.equal(mesh.isInstancedMesh,true);
  }
  assert.ok(solidRoad>0);
  if(id!=='club')assert.ok(structures>0);
  assert.equal(fleet.length,12);
  assert.ok(fleet.every(m=>m.car.isObject3D));
  const p=course.at(0);assert.equal(surface(p.x,p.z),'road');
});
