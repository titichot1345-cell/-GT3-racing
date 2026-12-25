import { createTrackLimits,updateTrackLimits,resetLapLimits } from './rules.js?v=hybrid-r3';
import { steeringMode,steeringCommand,steeringTau } from './steering.js?v=hybrid-r3';
import { tunedSpec } from './car-setup.js?v=hybrid-r2';
import { averageGrip, COMPOUNDS } from '../physics/stint.js';
import { createPhysics, CAR, STEP } from '../physics/engine.js';
import { vehicleFor } from '../physics/vehicles.js';
import { angle, clamp } from './course.js';
import { roadContact } from './road-contact.js?v=hybrid-r3';
import { driveRival, separateRivals, difficultyLevel } from './ai.js?v=hybrid-r3';
import { lapCount, newTiming, recordCrossings, orderedCars, positionOf, trackGap } from './timing.js?v=hybrid-r3';

function assistedInput(course, player, state, input, cars) {
  const spec = player.spec;
  const speed = state.speed;
  const target = course.at(player.distance + 6 + speed * .45, player.lane);
  const dx = target.x - state.x, dz = target.z - state.z;
  const error = angle(Math.atan2(dx, -dz) - state.heading);
  const curvature = 2 * Math.sin(error) / Math.max(2, Math.hypot(dx, dz));
  const lock = Math.min(spec.maxSteer, Math.atan2(spec.wheelbase * spec.grip *
    (spec.gravity + state.downforce / state.mass), speed ** 2));
  const steer = Math.atan(spec.wheelbase * curvature) / lock;
  let targetSpeed = player.speedAt(player.distance + 5 + .12 * speed) * Math.sqrt(averageGrip(state.stint));
  for (const car of cars) {
    if (car === player) continue;
    const gap = trackGap(car.distance, player.distance, course.length);
    if (gap <= 0 || gap > 40) continue;
    if (gap < 4.8 && Math.abs(car.offset - player.offset) >= 2.06) continue;
    // Anticipate rivals crossing the requested line before they enter it.
    const travel = clamp(car.lane - car.offset, -2.6, 2.6);
    const clearance = offset => Math.abs(offset - car.offset - clamp(offset - car.offset,
      Math.min(0, travel), Math.max(0, travel)));
    if (Math.min(clearance(player.offset), clearance(player.lane)) > 2.65) continue;
    targetSpeed = Math.min(targetSpeed, Math.max(0, car.speed + (gap - 10.5) * .85));
  }
  const excess = speed - targetSpeed;
  return { steer: clamp(steer, -1, 1), throttle: input.throttle * clamp(.6 - excess, 0, 1),
    brake: Math.max(input.brake, clamp(.24 * excess, 0, .92)) };
}

export function createRace(course, count = 4, fleet = [], laps = 1, stintOptions = null, raceOptions = {}) {
  const totalLaps = lapCount(laps);
  const difficulty=difficultyLevel(raceOptions.difficulty);
  const order=Array.isArray(raceOptions.gridOrder)&&raceOptions.gridOrder.length===count&&new Set(raceOptions.gridOrder).size===count&&raceOptions.gridOrder.every(n=>Number.isInteger(n)&&n>=0&&n<count)?raceOptions.gridOrder:null;
  const specs = Array.from({ length: count }, (_, i) => vehicleFor(fleet[i]?.title));
  specs[0]=tunedSpec(specs[0],stintOptions?.carSetup);
  const physics = createPhysics(specs[0], stintOptions && {...stintOptions, distance: course.length * totalLaps}, { raceHandling: true }), state = physics.state;
  const cars = Array.from({ length: count }, (_, i) => ({
    spec: specs[i], speedAt: specs[i] === CAR ? course.speedAt : course.speedPlan(specs[i]),
    distance: -6 - (order ? order.indexOf(i) : count-i-1) * 8, offset: (order ? order.indexOf(i) : i) % 2 ? 1.5 : -1.5, lane: 0,
    speed: 0, finish: null, spin: 0, timing: newTiming()
  }));
  const player = cars[0], rivals = cars.slice(1);
  player.trackLimits=createTrackLimits(raceOptions.strictLimits===true);
  const steering=steeringMode(stintOptions?.steering);

  const session = { time: 0, position: order?order.indexOf(0)+1:count, difficulty, totalLaps, contacts: 0, flash: 0, assist: true };
  const command={throttle:0,brake:0,steer:0};
  function place() {
    Object.assign(command,{throttle:0,brake:0,steer:0});
    physics.reset(true);
    player.offset = clamp(player.offset, -1.5, 1.5);
    const p = course.at(player.distance, player.offset);
    Object.assign(state, { x: p.x, z: p.z, heading: p.heading });
    player.lane = player.offset;
    player.speed = 0;
  }
  place();

  function contact(relativeSpeed) {
    if (session.flash === 0) {
      session.contacts++;
      session.impact = clamp(.18 + relativeSpeed / 12, .18, 1);
    }
    session.flash = .25;
  }
  function updatePlayer(input) {
    input=input??{};
    // Smooth digital pedal and steering commands independently at 120 Hz.
    for(const key of ['throttle','brake','steer']){
      const tau=key==='throttle'?.095:key==='brake'?.055:steeringTau(steering);
      const raw=key==='steer'?steeringCommand(input[key]??0,state.speed,steering):input[key]??0;
      command[key]+=(clamp(raw,key==='steer'?-1:0,1)-command[key])*(1-Math.exp(-STEP/tau));
      if(Math.abs(command[key])<.012&&Math.abs(input[key]??0)<.012)command[key]=0;
    }
    input={...command,throttle:input.brake>0?0:command.throttle};
    if(course.ground)physics.setRoad(roadContact(course,state,player));
    const road = course.at(player.distance);
    const limit = course.resolveWall ? Infinity : (course.wallOffset ?? road.width) - 1.05;
    // Assist targets the main road by default. Manual steering can use the
    // runoff or an open pit entrance without an automatic pit stop.
    const steeringRange = course.resolveWall || course.wallOffset ? Math.max(road.width, Math.abs(player.offset)) + 2 : limit - .2;
    player.lane = clamp(player.lane + input.steer * STEP * 4.8, -steeringRange, steeringRange);
    physics.advance(STEP, session.assist ? assistedInput(course, player, state, input, cars) : input);
    const p = course.project(state.x, state.z, player.distance);
    player.distance = p.distance;
    player.offset = p.offset;
    player.speed = state.speed;
    for (const car of rivals) {
      const gap = trackGap(car.distance, player.distance, course.length);
      if (Math.abs(gap) >= 4.8 || Math.abs(car.offset - player.offset) >= 2.06) continue;
      const relativeSpeed = Math.abs(car.speed - state.speed);
      if (Math.abs(gap) > 3.4) {
        if (gap > 0) {
          player.distance += gap - 4.84;
          const factor = Math.min(1, car.speed * .94 / Math.max(.01, state.speed));
          state.vx *= factor;
          state.vz *= factor;
        } else {
          car.distance += -gap - 4.84;
          car.speed = Math.min(car.speed, state.speed * .93);
        }
      } else {
        const side = player.offset > car.offset ? 1 : -1;
        const push = clamp(car.offset + side * 2.12, -limit, limit);
        car.offset = push - side * 2.12;
        player.offset = push;
        player.lane = push;
      }
      contact(relativeSpeed);
    }
    if (Math.abs(player.offset) > limit) {
      const side = Math.sign(player.offset);
      player.offset = side * (limit - .15);
      player.lane = 0;
      const heading = course.at(player.distance).heading;
      const normalX = Math.cos(heading) * side, normalZ = Math.sin(heading) * side;
      const impact = Math.max(0, state.vx * normalX + state.vz * normalZ);
      state.vx = (state.vx - 1.2 * impact * normalX) * .86;
      state.vz = (state.vz - 1.2 * impact * normalZ) * .86;
      state.yawRate *= .4;
      state.heading = heading + .35 * angle(state.heading - heading);
      contact(impact);
    }
    if (player.offset !== p.offset || player.distance !== p.distance) {
      const corrected = course.at(player.distance, player.offset);
      state.x = corrected.x;
      state.z = corrected.z;
    }
    if (course.resolveWall) {
      const y = course.at(player.distance, player.offset).y;
      const impact = course.resolveWall(state, course.ground?.(state.x, state.z, y) ?? y);
      if (impact !== null) {
        Object.assign(player, course.project(state.x, state.z, player.distance));
        player.lane = 0;
        state.yawRate *= .4;
        contact(impact);
      }
    }
  }
  const previous = new Float64Array(count);
  function tick(input) {
    if (player.finish !== null) return;
    for (let i=0;i<count;i++) previous[i]=cars[i].distance;
    session.time += STEP;
    session.flash = Math.max(0, session.flash - STEP);
    const weatherGrip = state.stint?.weather === "wet" ? COMPOUNDS.wet.wet : 1;
    for (let i = 1; i < count; i++) {
      driveRival(course, cars[i], cars, i, weatherGrip, STEP, difficulty);
    }
    separateRivals(course, rivals);
    updatePlayer(input);
    // Contact resolution changes the velocity after the tyre solver.
    player.speed = state.speed = Math.hypot(state.vx, state.vz);
    const sn=Math.sin(state.heading), cs=Math.cos(state.heading);
    state.longitudinalSpeed=sn*state.vx-cs*state.vz;
    state.lateralSpeed=cs*state.vx+sn*state.vz;
    updateTrackLimits(player.trackLimits,state.wheels,player.timing.lapStart!==null,STEP);
    const oldLaps=player.timing.laps.length;
    for (let i = 0; i < cars.length; i++) {
      recordCrossings(cars[i], previous[i], session.time, course.length, totalLaps, STEP);
    }
    if(player.timing.laps.length!==oldLaps&&player.finish===null)resetLapLimits(player.trackLimits);
    if (player.finish !== null) session.time = player.finish;
    session.position = positionOf(cars,player);
  }
  function completeRivals() {
    // Championship classification continues remaining AI after the player's
    // finish without altering the already recorded player clock or position.
    if(player.finish===null)return;
    let time=session.time;
    const weatherGrip=state.stint?.weather==='wet'?COMPOUNDS.wet.wet:1;
    for(let step=0;step<600/STEP&&rivals.some(c=>c.finish===null);step++){
      time+=STEP;
      const active=rivals.filter(c=>c.finish===null);
      for(const car of active){
        const from=car.distance;
        driveRival(course,car,active,cars.indexOf(car),weatherGrip,STEP,difficulty);
        recordCrossings(car,from,time,course.length,totalLaps,STEP);
      }
      separateRivals(course,active);
    }
    session.position=orderedCars(cars).indexOf(player)+1;
  }
  function recover(){
    if(player.trackLimits.strict&&player.timing.lapStart!==null)player.trackLimits.invalid=true;
    place();
  }
  return { physics, session, player, cars, tick, recover, completeRivals, standings: () => orderedCars(cars) };
}
