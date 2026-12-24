import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhysics, STEP } from '../src/physics/engine.js';
import { PORSCHE, AMG, FORMULA } from '../src/physics/vehicles.js';
import { createRace } from '../src/race/race.js';
import { driveRival, rivalLimits, rivalPace, separateRivals } from '../src/race/ai.js';
import { practiceCourse } from '../src/race/course.js';
import { albertCourse, createAlbertTrack } from '../src/race/albert.js';

test('race tuning reduces peak sideways velocity while retaining steering and the friction circle', () => {
  for (const spec of [PORSCHE, AMG, FORMULA]) {
    for (const kmh of [100,160,220]) {
      const run = raceHandling => {
        const p = createPhysics(spec, null, {raceHandling}), s = p.state;
        for (let i=0; i<60/STEP && s.speed*3.6<kmh; i++) p.advance(STEP,{throttle:1});
        assert.ok(s.speed*3.6>=kmh);
        let peak=0,heading=0;
        for(let i=0;i<3/STEP;i++){
          p.advance(STEP,{steer:i<.8/STEP?.85:0,throttle:i<.8/STEP?.6:0});
          peak=Math.max(peak,Math.abs(s.lateralSpeed)); heading=Math.max(heading,Math.abs(s.heading));
          assert.ok(s.wheels.every(w=>Math.hypot(w.fx,w.fy)<=w.gripLimit+1e-7));
        }
        return {peak,heading,speed:s.speed};
      };
      const base=run(false), race=run(true);
      assert.ok(race.peak<base.peak*.90 && race.peak>base.peak*.5);
      assert.ok(race.heading>base.heading*.8 && Math.abs(race.speed-base.speed)<.5);
    }
  }
  const race = createRace(practiceCourse(),1,[{title:'Porsche-2024'}]);
  assert.ok(race.physics.state.wheels[2].corneringStiffness > createPhysics(PORSCHE).state.wheels[2].corneringStiffness);
});

test('rival profiles stay within the planned pace and weather-dependent acceleration and braking limits',()=>{
  const track=practiceCourse();
  for(let i=1;i<=15;i++)assert.ok(rivalPace(i)>=.94 && rivalPace(i)<=.98);
  for (const wet of [1,.7]){
    const car={spec:PORSCHE,speedAt:()=>45,distance:0,offset:0,lane:0,speed:20,spin:0};
    for(let i=0;i<1200;i++){
      const before=car.speed, limits=rivalLimits(car.spec,before,wet);
      driveRival(track,car,[car],1,wet,STEP);
      assert.ok(car.speed<=before+limits.acceleration*STEP+1e-8);
      assert.ok(car.speed>=before-limits.braking*STEP-1e-8);
      assert.ok(Math.abs(car.offset)<=track.at(car.distance).width-1.1);
    }
    assert.ok(car.speed<=45*.94*Math.sqrt(wet)+1e-8);
  }
});

test('a rival passes in a clear lane and brakes behind traffic when both sides are occupied',()=>{
  const track=practiceCourse();
  const car={spec:PORSCHE,speedAt:()=>50,distance:0,offset:0,lane:0,speed:24,spin:0};
  const ahead={distance:16,offset:0,lane:0,speed:15};
  driveRival(track,car,[car,ahead],1,1,STEP);
  assert.ok(Math.abs(car.lane)>=2.6);
  assert.ok(Math.abs(car.offset)<=2.6*STEP+1e-9);
  Object.assign(car,{distance:0,offset:0,lane:0,speed:24});
  const blockers=[-2.65,2.65].map(offset=>({distance:4,offset,lane:offset,speed:24}));
  driveRival(track,car,[car,ahead,...blockers],1,1,STEP);
  assert.ok(Math.abs(car.lane)<2.1 && car.speed<24 && car.speed>23);
  // Existing contact separation must not displace either car off the road.
  const a={distance:1,offset:4.79,speed:20},b={distance:2,offset:4.79,speed:10};
  separateRivals(track,[a,b]);
  assert.ok(Math.abs(a.offset)<=4.8 && Math.abs(b.offset)<=4.8);
  assert.ok(Math.abs(a.distance-b.distance)>=4.8-1e-8 || Math.abs(a.offset-b.offset)>=2.099);
});

test('equal-spec Porsche rivals remain competitive on Albert Park with no player contacts',()=>{
  const track=albertCourse(); createAlbertTrack(track);
  const race=createRace(track,4,Array(4).fill({title:'Porsche-2024'}),3);
  for(let i=0;i<185/STEP&&!race.cars.every(c=>c.timing.laps.length);i++)race.tick({throttle:1});
  const laps=race.cars.map(c=>c.timing.laps[0]?.time);
  assert.ok(laps.every(t=>t>150&&t<166),JSON.stringify(laps));
  assert.ok(Math.max(...laps)-Math.min(...laps)<8);
  assert.equal(race.session.contacts,0);
});
