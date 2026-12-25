import { angle, clamp } from './course.js';
import { trackGap } from './timing.js';

// Target a competitive but beatable pace within the existing braking plan.
// Bounded profiles also work with grids larger than three rivals.
const PACE = [.94, .96, .98];
export const difficulties=Object.freeze({rookie:.88,normal:1,pro:1.055});
export const difficultyLevel=value=>Object.hasOwn(difficulties,value)?value:'normal';
export function rivalPace(index,difficulty='normal') {
  return Math.min(1,PACE[(index - 1) % PACE.length]*difficulties[difficultyLevel(difficulty)]);
}

export function rivalLimits(spec, speed, weatherGrip) {
  const pressure = .5 * spec.airDensity * speed ** 2;
  const grip = weatherGrip * spec.grip * (spec.gravity + pressure * spec.liftArea / spec.mass);
  const power = spec.powerKW ? (1000 * spec.powerKW * spec.efficiency / Math.max(1, speed) -
    pressure * spec.dragArea) / spec.mass : 5.3 - speed * .055;
  return { acceleration: .89 * Math.max(0, Math.min(grip * spec.rearLoadFraction, power)),
    braking: Math.min(.82 * grip, spec.maxBrakeForce / spec.mass) };
}

// Follow a modest geometry-derived line (outside on approach, inside at
// the bend); no artificial weaving on straights or shortcuts across grass.
function racingOffset(course, distance, speed) {
  const here = course.at(distance);
  const near = angle(course.at(distance + 8).heading - course.at(distance - 8).heading);
  const look = 16 + speed * .5;
  const ahead = angle(course.at(distance + look + 8).heading - course.at(distance + look - 8).heading);
  return clamp(near * 5 - ahead * 3, -Math.min(1.6, here.width - 1.25), Math.min(1.6, here.width - 1.25));
}

export function driveRival(course, car, cars, index, weatherGrip, step, difficulty='normal') {
  const speed = car.speed;
  const pro=difficultyLevel(difficulty)==='pro';
  car.intent='race';
  const { acceleration, braking } = rivalLimits(car.spec, speed, weatherGrip);
  const edge = Math.min(course.at(car.distance).width, course.at(car.distance + speed * .4).width) - 1.2;
  let lane = racingOffset(course, car.distance, speed);
  const preview = 5 + .12 * speed;
  let target = Math.min(car.speedAt(car.distance), car.speedAt(car.distance + preview)) *
    rivalPace(index,difficulty) * Math.sqrt(weatherGrip);
  if(pro&&weatherGrip<.99){
    const pace=rivalPace(index,difficulty)*Math.sqrt(weatherGrip);
    // Earlier braking on wet approaches instead of dry-limit speed clipping.
    for(const distance of [12,30,55]){
      const corner=car.speedAt(car.distance+preview+distance)*pace;
      target=Math.min(target,Math.sqrt(corner**2+2*.75*braking*distance));
    }
  }
  let ahead, aheadGap = 18 + speed * (pro ? .75 : .55);
  // Find a slower or blocking car on our current/intended path; don't move
  // into another driver's lane unless there is room both ahead and behind.
  for (const other of cars) {
    if (other === car) continue;
    const gap = trackGap(other.distance, car.distance, course.length);
    if (gap > 0 && gap < aheadGap &&
        Math.min(Math.abs(other.offset - car.offset), Math.abs(other.offset - lane)) < 2.55) {
      ahead = other;
      aheadGap = gap;
    }
  }
  const clear = offset => cars.every(other => {
    if (other === car) return true;
    const gap = trackGap(other.distance, car.distance, course.length);
    const rear=pro?8+Math.max(0,other.speed-speed)*.75:8;
    return gap < -rear || gap > 14 + speed * .38 ||
      Math.min(Math.abs(other.offset - offset), Math.abs(other.lane - offset)) >= 2.35;
  });
  if (ahead) {
    const options = [ahead.offset - 2.65, ahead.offset + 2.65]
      .filter(offset => Math.abs(offset) <= edge && clear(offset))
      .sort((a,b) => Math.abs(a-car.lane) - Math.abs(b-car.lane));
    if (options.length && (ahead.speed < target + .5 || aheadGap < 12)){
      // Pro drivers commit to an open side while passing rather than switching
      // sides on every physics tick; abandon the line if it is blocked.
      if(pro&&car.passSide){
        const sameSide=options.find(offset=>Math.sign(offset-ahead.offset)===car.passSide);
        lane=sameSide??options[0];
      }else lane=options[0];
      car.intent='overtake';
      if(pro)car.passSide=Math.sign(lane-ahead.offset);
    }else{
      car.intent='follow';
      car.passSide=0;
    }
  }else if(pro){
    // Hold the side until ahead with room to return; never weave defensively.
    const alongside=cars.some(other=>other!==car&&Math.abs(trackGap(other.distance,car.distance,course.length))<10&&
      Math.abs(other.offset-car.offset)>=2.06);
    if(alongside&&car.passSide&&clear(car.lane)){
      lane=car.lane;car.intent='alongside';
    }else car.passSide=0;
  }
  // Maintain room while alongside another vehicle instead of cutting back
  // across it towards the optimal line.
  for (const other of cars) {
    if (other === car || Math.abs(trackGap(other.distance, car.distance, course.length)) >= 9) continue;
    const delta = car.offset - other.offset;
    if (Math.abs(delta) >= 2.06) {
      const side = Math.sign(delta);
      if (side * (lane - other.offset) < 2.45) lane = other.offset + side * 2.45;
    }
  }
  car.lane = clamp(lane, -edge, edge);
  car.offset += clamp(car.lane - car.offset, -step * 2.6, step * 2.6);
  car.offset = clamp(car.offset, -edge, edge);
  // Following is a speed target, not an instantaneous speed clamp. Brake
  // early as needed, including when a pass is not yet laterally clear.
  for (const other of cars) {
    if (other === car) continue;
    const gap = trackGap(other.distance, car.distance, course.length);
    if (gap > 0 && gap < 18 + speed * (pro ? .75 : .55) && Math.abs(other.offset - car.offset) < 2.35) {
      target = Math.min(target, Math.max(0, other.speed + (gap - 7.5) * .66));
      if(pro&&speed>other.speed){
        // Kinematic stopping-distance envelope; reserve a reaction gap.
        const closing=speed-other.speed;
        const room=Math.max(0,gap-7.5-closing*.30);
        target=Math.min(target,Math.sqrt(other.speed**2+2*braking*room));
        if(car.intent!=='overtake')car.intent='follow';
      }
    }
  }
  car.speed = Math.max(0, speed + clamp(target - speed, -braking * step, acceleration * step));
  const change=(car.speed-speed)/step;
  car.throttle=acceleration>0?clamp(change/acceleration,0,1):0;
  car.brake=braking>0?clamp(-change/braking,0,1):0;
  if(car.brake>.25&&car.intent==='race')car.intent='brake';
  car.distance += car.speed * step;
  car.spin += car.speed * step / car.spec.wheelRadius;
}

// Preserve contact separation for rare AI/AI overlaps (e.g. a crowded
// launch). The ordinary driving controller never teleports to pass.
export function separateRivals(course, rivals) {
  for (let i = 0; i < rivals.length; i++) for (let j = i + 1; j < rivals.length; j++) {
    const a = rivals[i], b = rivals[j];
    const gap = trackGap(b.distance, a.distance, course.length);
    const delta = b.offset - a.offset;
    if (Math.abs(gap) >= 4.8 || Math.abs(delta) >= 2.1) continue;
    const edgeA = course.at(a.distance).width - 1.2;
    const edgeB = course.at(b.distance).width - 1.2;
    const side = delta >= 0 ? 1 : -1;
    const correction = (2.1 - Math.abs(delta)) / 2;
    a.offset = clamp(a.offset - side * correction, -edgeA, edgeA);
    b.offset = clamp(b.offset + side * correction, -edgeB, edgeB);
    if (Math.abs(b.offset - a.offset) < 2.099) {
      // At the edge, give the remaining overlap back as lost progress.
      const trailing = gap >= 0 ? a : b, leading = gap >= 0 ? b : a;
      trailing.distance -= 4.8 - Math.abs(gap);
      trailing.speed = Math.min(trailing.speed, leading.speed);
    }
  }
}
