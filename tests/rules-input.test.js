import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrackLimits,updateTrackLimits,resetLapLimits } from '../src/race/rules.js';
import { createRace } from '../src/race/race.js';
import { practicePack } from '../src/race/assets.js';
import { practiceCourse } from '../src/race/course.js';
import { STEP } from '../src/physics/engine.js';
import { lapCount,orderedCars,positionOf } from '../src/race/timing.js';
import { steeringMode,steeringCommand } from '../src/race/steering.js';
import { gamepadCommand } from '../src/race/controls.js';
import { roadContact } from '../src/race/road-contact.js';
import { driveRival,rivalLimits } from '../src/race/ai.js';
import { PORSCHE } from '../src/physics/vehicles.js';
test('track-limit rules require all four wheels off for 0.3 seconds, count once and invalidate strict laps only',()=>{
  const outside=Array(4).fill({surfaceKind:'grass'}),legal=[outside[0],outside[1],outside[2],{surfaceKind:'kerb'}];
  for(const strict of [false,true]){
    const l=createTrackLimits(strict);
    for(let i=0;i<50;i++)updateTrackLimits(l,legal,true,STEP);
    assert.equal(l.violations,0);
    for(let i=0;i<35;i++)updateTrackLimits(l,outside,true,STEP);
    assert.equal(l.violations,0);
    for(let i=0;i<70;i++)updateTrackLimits(l,outside,true,STEP);
    assert.equal(l.violations,1);assert.equal(l.invalid,strict);
    updateTrackLimits(l,legal,true,STEP);assert.equal(l.outside,false);
    resetLapLimits(l);assert.equal(l.invalid,false);assert.equal(l.violations,1);
  }
});
test('valid qualifying lap counts; recovery during flying lap invalidates it without awarding a best time',()=>{
  for(const invalidate of [false,true]){
    const {course}=practicePack('club');
    const r=createRace(course,1,[{title:'Porsche-2024'}],1,null,{strictLimits:true});
    let recovered=false;
    for(let i=0;i<100/STEP&&r.player.finish===null;i++){
      r.tick({throttle:1});
      if(invalidate&&!recovered&&r.player.timing.lapStart!==null&&r.player.distance>10){
        r.recover();recovered=true;assert.ok(r.player.trackLimits.invalid);
      }
    }
    assert.ok(r.player.finish!==null);
    assert.equal(Boolean(r.player.timing.laps[0].invalid),invalidate);
    assert.equal(r.player.timing.best===null,invalidate);
  }
});
test('10-lap option and no-allocation ranking match previous stable result order',()=>{
  assert.equal(lapCount(10),10);assert.equal(lapCount(11),1);
  const cars=[{distance:100,finish:null},{distance:100,finish:null},{distance:300,finish:33},{distance:200,finish:null}];
  for(const c of cars)assert.equal(positionOf(cars,c),orderedCars(cars).indexOf(c)+1);
});
test('optional steering response preserves standard and lowers high-speed input without increasing grip',()=>{
  assert.equal(steeringMode('bad'),'standard');
  assert.equal(steeringCommand(.5,60,'standard'),.5);
  assert.ok(steeringCommand(.9,60,'smooth')<.8);
  assert.equal(steeringCommand(-1,0,'smooth'),-1);
  assert.ok(steeringCommand(.4,25,'direct')>.4);
  // Symmetric, bounded response.
  for(const speed of [0,20,60])assert.equal(steeringCommand(-.7,speed,'smooth'),-steeringCommand(.7,speed,'smooth'));
});
test('standard gamepad uses analog triggers and deadzone; disconnected and nonstandard pads neutral',()=>{
  const pad={connected:true,mapping:'standard',axes:[.07],buttons:Array.from({length:8},()=>({value:0}))};
  pad.buttons[7].value=.7;pad.buttons[6].value=.2;
  assert.deepEqual(gamepadCommand([null,pad]),{steer:0,throttle:.7,brake:.2});
  pad.axes[0]=-.565;
  assert.ok(Math.abs(gamepadCommand([pad]).steer+.5)<1e-9);
  pad.connected=false;
  assert.deepEqual(gamepadCommand([pad]),{steer:0,throttle:0,brake:0});
});
test('combined geometry contact equals independent surface and height lookups across all four circuits',()=>{
  for(const id of ['albert','club','monza','silverstone']){
    const {course}=practicePack(id);
    assert.equal(typeof course.ground.contact,'function');
    for(let d=0;d<course.length;d+=35)for(const offset of [-12,-6,0,6,12]){
      const p=course.at(d,offset),hit=course.ground.contact(p.x,p.z,p.y+.1);
      assert.equal(hit.kind,course.ground(p.x,p.z),id+' '+d);
      assert.ok(Math.abs(hit.height-course.ground(p.x,p.z,p.y+.1))<1e-8);
    }
  }
});
test('fallback classifies each wheel position at the edge, not the chassis center',()=>{
  const course=practiceCourse();
  const race=createRace(course,1);
  const p=course.at(100,5.8);Object.assign(race.physics.state,{x:p.x,z:p.z,heading:p.heading});
  const contact=roadContact(course,race.physics.state,{distance:100,offset:5.8});
  assert.equal(contact.wheels[0].kind,'road');
  assert.equal(contact.wheels[1].kind,'grass');
});
test('Pro wet prediction brakes for approaching bend and checks faster cars behind without extra acceleration',()=>{
  const course=practiceCourse();
  const car={spec:PORSCHE,speedAt:d=>d>25?12:55,distance:0,offset:0,lane:0,speed:35,spin:0};
  const lim=rivalLimits(PORSCHE,35,.7);
  driveRival(course,car,[car],1,.7,STEP,'pro');
  assert.ok(car.speed<35&&car.speed>=35-lim.braking*STEP-1e-8);
  const rival={spec:PORSCHE,speedAt:()=>50,distance:0,offset:0,lane:0,speed:25,spin:0};
  const ahead={distance:16,offset:0,lane:0,speed:15};
  const fastBehind={distance:-10,offset:-2.65,lane:-2.65,speed:35};
  driveRival(course,rival,[rival,ahead,fastBehind],1,1,STEP,'pro');
  assert.ok(rival.lane>2.6);
});

test('valid strict flying laps on all mapped circuits with GT3 and Formula',()=>{
  for(const id of ['albert','monza','silverstone']){
    const {course,fleet}=practicePack(id);
    for(const i of [0,3]){
      const r=createRace(course,1,[fleet[i]],1,{weather:'dry',fuel:'auto'},{strictLimits:true});
      for(let j=0;j<400/STEP&&r.player.finish===null;j++)r.tick({throttle:1});
      assert.ok(r.player.timing.best>0,id+' '+fleet[i].title);
      assert.equal(r.player.trackLimits.violations,0);
      assert.equal(r.session.contacts,0);
    }
  }
});
