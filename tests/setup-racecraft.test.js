import test from 'node:test';
import assert from 'node:assert/strict';
import { tunedSpec,normalizeSetup } from '../src/race/car-setup.js';
import { PORSCHE, AMG, FORMULA } from '../src/physics/vehicles.js';
import { createPhysics, STEP } from '../src/physics/engine.js';
import { practiceCourse } from '../src/race/course.js';
import { createRace } from '../src/race/race.js';
import { driveRival,rivalLimits } from '../src/race/ai.js';
import { soundFrame } from '../src/audio/telemetry.js';
import { raceCarDesigns,createRaceCar } from '../src/renderer/race-car.js';
test('setup preserves default identity, rejects invalid options, and tunes only player',()=>{
  assert.deepEqual(normalizeSetup({aero:'invalid',brakeBias:999}),{aero:'balanced',brakeBias:0});
  for(const base of [PORSCHE,AMG,FORMULA]){
    assert.equal(tunedSpec(base,{}),base);
    assert.equal(tunedSpec(base,{aero:'lowDrag'}).liftArea,base.liftArea*.88);
    assert.equal(tunedSpec(base,{aero:'lowDrag'}).dragArea,base.dragArea*.94);
    assert.equal(tunedSpec(base,{aero:'highDownforce',brakeBias:3}).brakeFrontFraction,base.brakeFrontFraction+.03);
  }
  const r=createRace(practiceCourse(),4,Array(4).fill({title:'Porsche-2024'}),1,{carSetup:{aero:'highDownforce',brakeBias:3}});
  assert.equal(r.physics.car,r.player.spec);
  assert.equal(r.physics.car.liftArea,PORSCHE.liftArea*1.12);
  assert.equal(r.physics.car.brakeFrontFraction,PORSCHE.brakeFrontFraction+.03);
  assert.ok(r.cars.slice(1).every(c=>c.spec===PORSCHE));
  assert.equal(PORSCHE.brakeFrontFraction,.555);
});
test('actual solver uses the selected wing and brake distribution',()=>{
  const run=setup=>{
    const p=createPhysics(tunedSpec(PORSCHE,setup));
    p.state.vz=-40;
    for(const w of p.state.wheels)w.omega=40/PORSCHE.wheelRadius;
    p.advance(STEP,{brake:.7});
    const [fl,fr,rl,rr]=p.state.wheels;
    const bias=(fl.brakeTorqueRequested+fr.brakeTorqueRequested)/(fl.brakeTorqueRequested+fr.brakeTorqueRequested+rl.brakeTorqueRequested+rr.brakeTorqueRequested);
    return {bias,downforce:p.state.downforce,drag:p.state.drag};
  };
  const low=run({aero:'lowDrag',brakeBias:-3}),high=run({aero:'highDownforce',brakeBias:3});
  assert.ok(high.downforce>low.downforce*1.2&&high.drag>low.drag);
  assert.ok(Math.abs(low.bias-(.555-.03))<1e-10&&Math.abs(high.bias-(.555+.03))<1e-10);
});
test('Pro overtaking respects force limits, holds available pass side and brakes if blocked',()=>{
  const c=practiceCourse(),r={spec:PORSCHE,speedAt:()=>50,distance:0,offset:0,lane:0,speed:25,spin:0};
  const a={distance:16,offset:0,lane:0,speed:16};
  driveRival(c,r,[r,a],1,1,STEP,'pro');
  assert.equal(r.intent,'overtake');assert.ok(r.passSide);
  const side=r.passSide;
  driveRival(c,r,[r,a],1,1,STEP,'pro');assert.equal(r.passSide,side);
  const blockers=[-2.7,2.7].map(offset=>({distance:4,offset,lane:offset,speed:25}));
  const before=r.speed,l=rivalLimits(r.spec,before,1);
  driveRival(c,r,[r,a,...blockers],1,1,STEP,'pro');
  assert.equal(r.intent,'follow');assert.ok(r.brake>0&&r.speed>=before-l.braking*STEP-1e-9);
  assert.ok(r.throttle>=0&&r.throttle<=1);
});
test('rival sound existing layers follow the actual pedal state',()=>{
  const course=practiceCourse(),models=[{title:'Porsche-2024'},{title:'Porsche-2024'}],r=createRace(course,2,models);
  r.cars[1].throttle=1;r.cars[1].brake=0;
  const a=soundFrame(r,{course},models).voices[1].load;
  r.cars[1].throttle=0;r.cars[1].brake=1;
  const b=soundFrame(r,{course},models).voices[1].load;
  assert.ok(a>.9&&b<.1);
});
test('all cars retain independent rolling wheels with fewer static mesh draw submissions',()=>{
  for(const d of raceCarDesigns){
    const m=createRaceCar(d);let count=0;
    m.car.traverse(o=>{if(o.isMesh)count++;});
    assert.ok(count<=24,d.title+' '+count);
    assert.equal(Object.keys(m.wheelVisuals).length,4);
    assert.ok(Object.values(m.wheelVisuals).every(w=>w.roll.parent===w.pivot&&w.pivot.parent===m.car));
  }
});
