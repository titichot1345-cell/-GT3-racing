import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { prepareGrid, gridMode, raceClass } from '../src/race/grid.js';
import { cloneRaceModel } from '../src/race/assets.js';
import { createRace } from '../src/race/race.js';
import { practiceCourse } from '../src/race/course.js';
import { FORMULA, vehicleFor } from '../src/physics/vehicles.js';

const titles = ['GT3  /  01','GT3  /  02','GT3  /  03','GT3  /  04'];
const roster = titles.map(title => ({title}));
const grid = prepareGrid(roster, source => ({...source}));

test('same-class lineups have four independent entries without modifying selectable roster',()=>{
  for(let i=0;i<roster.length;i++){
    const lineup=grid.lineup(i);
    assert.equal(lineup.length,4);
    assert.equal(lineup[0],roster[i]);
    assert.equal(new Set(lineup).size,4);
    assert.ok(lineup.every(car=>raceClass(car.title)===raceClass(roster[i].title)));
    const race=createRace(practiceCourse(),4,lineup);
    assert.ok(race.cars.every(car=>(car.spec===FORMULA)===(i===3)));
    assert.equal(race.player.spec,vehicleFor(roster[i].title));
  }
  assert.equal(roster.length,4);
  assert.equal(grid.renderFleet.length,8);
  assert.equal(new Set(grid.renderFleet).size,8);
});

test('mixed mode preserves original entries and ordering; one-model import gets three reserves only in class mode',()=>{
  assert.deepEqual(grid.lineup(2,'mixed'),[roster[2],roster[3],roster[0],roster[1]]);
  const imported=[{title:'Formula-2020'}];
  const g=prepareGrid(imported,source=>({...source}));
  assert.equal(g.lineup(0,'mixed').length,1);
  assert.equal(g.lineup(0,'class').length,4);
  assert.equal(gridMode('bad'),'class');
});

test('race model copies share static geometry yet have independent wheel/body transforms and repaintable materials',()=>{
  const car=new THREE.Group(),body=new THREE.Group(),pivot=new THREE.Group(),roll=new THREE.Group();
  const geometry=new THREE.BoxGeometry(1,1,1);
  const material=new THREE.MeshStandardMaterial({name:'paint',color:0xdb2335});
  const mesh=new THREE.Mesh(geometry,material);
  car.add(body,pivot); body.add(mesh); pivot.add(roll);
  const source={car,body,wheelVisuals:{FL:{pivot,roll}},title:'Formula-2020'};
  const copy=cloneRaceModel(source,2);
  assert.notEqual(copy.car,car);
  assert.notEqual(copy.body,body);
  assert.notEqual(copy.wheelVisuals.FL.roll,roll);
  copy.wheelVisuals.FL.pivot.position.x=2;
  assert.equal(pivot.position.x,0);
  assert.equal(copy.body.children[0].geometry,geometry);
  assert.notEqual(copy.body.children[0].material,material);
  assert.equal(material.color.getHex(),0xdb2335);
  car.userData.kind='vehicle';
  const imported=cloneRaceModel(source,3);
  assert.equal(imported.body.children[0].material,material);
  assert.equal(imported.lodSource,source);

});
