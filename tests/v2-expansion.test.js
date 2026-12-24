import test from 'node:test';
import assert from 'node:assert/strict';
import { raceCarDesigns, createRaceCar } from '../src/renderer/race-car.js';
import { vehicleFor, isFormula } from '../src/physics/vehicles.js';
import { createMappedTrack, createAlbertTrack } from '../src/race/albert.js';
import { prepareGrid } from '../src/race/grid.js';
import { createRace } from '../src/race/race.js';
import { practiceCourse } from '../src/race/course.js';
import { STEP } from '../src/physics/engine.js';
import { rivalPace } from '../src/race/ai.js';
import { qualifyGrid, createChampionship, scoreRound, nextRound, championshipStandings } from '../src/race/events.js';

test('12 selectable original designs, independent body and wheels, correct SI axle locations and bounded roster',()=>{
  assert.equal(raceCarDesigns.length,12);
  assert.equal(new Set(raceCarDesigns.map(c=>c.title)).size,12);
  assert.equal(raceCarDesigns.filter(c=>c.formula).length,3);
  const fleet=raceCarDesigns.map(createRaceCar);
  const g=prepareGrid(fleet,c=>({...c}));
  for(let i=0;i<fleet.length;i++){
    const d=raceCarDesigns[i],m=fleet[i],spec=vehicleFor(m.title);
    assert.ok(m.body.children.length && Object.keys(m.wheelVisuals).length===4);
    assert.equal(m.wheelVisuals.FL.pivot.position.z,-spec.wheelbase*spec.rearLoadFraction);
    assert.equal(m.wheelVisuals.RR.pivot.position.y,spec.wheelRadius);
    assert.ok(d.formula===isFormula(m.title));
    assert.ok(g.lineup(i).every(e=>isFormula(e.title)===d.formula));
    assert.equal(g.lineup(i).length,4);assert.equal(g.lineup(i,'mixed').length,4);
  }
  assert.equal(new Set(raceCarDesigns.slice(4).map(d=>vehicleFor(d.title).id)).size,8);
});

test('licensed mapped geometry length and continuous interior asphalt on both new tracks',()=>{
  for(const [id,length] of [['monza',5793],['silverstone',5891]]){
    const {course,surface,plan}=createMappedTrack(id);
    assert.ok(Math.abs(course.length-length)<1e-6);
    assert.equal(plan.lake.length,0);
    for(let d=0;d<length;d++){
      const center=course.at(d);
      for(const side of [-.85,0,.85]){
        const p=course.at(d,center.width*side);
        assert.equal(surface(p.x,p.z),'road',id+' '+d+' '+side);
      }
    }
  }
});

test('difficulty changes rival pace only; real solo qualifying laps rank into a valid starting grid',()=>{
  const course=practiceCourse(),fleet=Array.from({length:4},()=>({title:'Apex V8-R'}));
  assert.ok(rivalPace(1,'rookie')<rivalPace(1,'normal'));
  assert.ok(rivalPace(1,'normal')<rivalPace(1,'pro')&&rivalPace(3,'pro')<=1);
  const rookie=qualifyGrid(course,fleet,32,'rookie');
  const pro=qualifyGrid(course,fleet,32,'pro');
  assert.ok(pro.times.slice(1).every((t,i)=>Number.isFinite(t)&&t<rookie.times[i+1]));
  const order=pro.order;
  const r=createRace(course,4,fleet,1,null,{difficulty:'pro',gridOrder:order});
  assert.equal(r.session.position,pro.position);
  for(let i=0;i<4;i++)assert.equal(r.cars[order[i]].distance,-6-i*8);
  assert.equal(r.physics.car,vehicleFor(fleet[0].title));
  const invalid=createRace(course,4,fleet,1,null,{gridOrder:[0,0,1,2]});
  assert.equal(invalid.session.position,4);
});

test('championship advances through three circuits, scores completed entries once, and ranks ties',()=>{
  const s=createChampionship('monza',4);
  assert.deepEqual(s.tracks,['monza','silverstone','albert']);
  assert.ok(scoreRound(s,[0,1,2,3],[0,1,2]));
  assert.deepEqual(s.points,[25,18,15,0]);
  assert.equal(scoreRound(s,[0,1,2,3]),false);
  assert.ok(nextRound(s));assert.ok(scoreRound(s,[1,0,3,2]));
  assert.ok(nextRound(s));assert.ok(scoreRound(s,[0,2,1,3]));
  assert.equal(nextRound(s),false);
  assert.equal(championshipStandings(s)[0],0);
  assert.equal(s.results.length,3);
});

test('all remaining AI complete their timed race independently after the player finish',()=>{
  const course=practiceCourse(),fleet=Array(4).fill({title:'Apex V8-R'});
  const r=createRace(course,4,fleet,1,null,{difficulty:'rookie',gridOrder:[0,1,2,3]});
  for(let i=0;i<100/STEP&&r.player.finish===null;i++)r.tick({throttle:1});
  assert.ok(r.player.finish!==null);
  const time=r.player.finish;
  r.completeRivals();
  assert.ok(r.cars.every(c=>Number.isFinite(c.finish)));
  assert.equal(r.player.finish,time);
  assert.equal(r.session.time,time);
});

test('three-round championship completes actual qualifying, grid races and point totals on mapped tracks',()=>{
  const fleet=['Apex V8-R','Vortex R600','Falcon GT-R','Nyx GT3'].map(title=>({title}));
  const series=createChampionship('albert',4),opts={weather:'dry',compound:'auto',fuel:'auto'};
  const drive=r=>{
    for(let i=0;i<400/STEP&&r.player.finish===null;i++)r.tick({throttle:1});
    assert.ok(r.player.finish!==null);
    return r;
  };
  do{
    const id=series.tracks[series.round];
    const {course}=id==='albert'?createAlbertTrack():createMappedTrack(id);
    const quali=drive(createRace(course,1,fleet,1,opts));
    const grid=qualifyGrid(course,fleet,quali.player.timing.best,'normal');
    const r=createRace(course,4,fleet,1,opts,{difficulty:'normal',gridOrder:grid.order});
    assert.equal(r.session.position,grid.position);
    drive(r).completeRivals();
    const order=r.standings().map(c=>r.cars.indexOf(c));
    assert.ok(r.cars.every(c=>Number.isFinite(c.finish)));
    assert.ok(scoreRound(series,order));
  }while(nextRound(series));
  assert.equal(series.results.length,3);
  assert.equal(series.points.reduce((a,b)=>a+b,0),3*(25+18+15+12));
  assert.deepEqual(series.points,[54,36,45,75]);
});
