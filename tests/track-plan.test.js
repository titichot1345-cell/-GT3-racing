import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { practicePack } from '../src/race/assets.js';
import { projectTrack } from '../src/race/track-plan.js';
import { practiceCourse } from '../src/race/course.js';
import { buildSurface } from '../src/race/detail.js';

test('all four selectable built-in courses expose 2D render data and metric contact geometry',()=>{
  for(const id of ['albert','monza','silverstone','club']){
    const p=practicePack(id);
    assert.ok(p.plan);
    assert.ok([...p.plan.ribbons,...(p.plan.triangles??[])].some(x=>x.name==='road'));
    assert.ok(p.course.length>900);
    for(let i=0;i<32;i++){
      const pt=p.course.at(i*p.course.length/32);
      assert.equal(p.surface(pt.x,pt.z),'road',id);
    }
  }
});
test('imported indexed and transformed geometry projects the exact contact triangles into the 2D plan',()=>{
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(8,4),new THREE.MeshBasicMaterial({name:'road'}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(100,0,50);
  const track=new THREE.Group();track.add(mesh);
  const p=projectTrack(track,practiceCourse());
  const road=p.triangles.find(x=>x.name==='road');
  assert.equal(road.vertices.length,12);
  assert.ok([...road.vertices].every(Number.isFinite));
  assert.equal(Math.min(...[...road.vertices].filter((_,i)=>i%2===0)),96);
  assert.equal(Math.max(...[...road.vertices].filter((_,i)=>i%2===0)),104);
  assert.equal(buildSurface(track)(100,50),'road');
  assert.throws(()=>projectTrack(new THREE.Group(),practiceCourse()),/ถนน/);
});
