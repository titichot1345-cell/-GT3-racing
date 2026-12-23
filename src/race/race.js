import { createPhysics, CAR, STEP } from '../physics/engine.js';
import { angle, clamp } from './course.js';

function assistedInput(course, player, state, input, cars) {
  const speed = state.speed;
  const target = course.at(player.distance + 6 + speed * .45, player.lane);
  const dx = target.x - state.x, dz = target.z - state.z;
  const error = angle(Math.atan2(dx, -dz) - state.heading);
  const curvature = 2 * Math.sin(error) / Math.max(2, Math.hypot(dx, dz));
  const lock = Math.min(CAR.maxSteer, Math.atan2(CAR.wheelbase * CAR.grip *
    (CAR.gravity + state.downforce / CAR.mass), speed ** 2));
  const steer = Math.atan(CAR.wheelbase * curvature) / lock;
  let targetSpeed = course.speedAt(player.distance + 5 + .12 * speed);
  for (const car of cars) {
    const gap = car.distance - player.distance;
    if (gap <= 0 || gap > 33 || Math.min(Math.abs(car.offset - player.offset), Math.abs(car.offset - player.lane)) > 2.4 || car.finish !== null) continue;
    targetSpeed = Math.min(targetSpeed, Math.max(0, car.speed + (gap - 8.5) * .85));
  }
  const excess = speed - targetSpeed;
  return { steer: clamp(steer, -1, 1), throttle: input.throttle * clamp(.6 - excess, 0, 1),
    brake: Math.max(input.brake, clamp(.24 * excess, 0, .92)) };
}

export function createRace(course, count = 4) {
  const physics = createPhysics(), state = physics.state;
  const cars = Array.from({ length: count }, (_, i) => ({
    distance: -6 - (count - i - 1) * 8, offset: i % 2 ? 1.5 : -1.5, lane: 0,
    speed: 0, finish: null, spin: 0
  }));
  const player = cars[0], rivals = cars.slice(1);
  const session = { time: 0, position: count, contacts: 0, flash: 0, assist: true };
  function place() {
    physics.reset();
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
    const limit = course.at(player.distance).width - 1.15;
    player.lane = clamp(player.lane + input.steer * STEP * 4.8, -limit + .25, limit - .25);
    physics.advance(STEP, session.assist ? assistedInput(course, player, state, input, cars) : input);
    const p = course.project(state.x, state.z, player.distance);
    player.distance = p.distance;
    player.offset = p.offset;
    player.speed = state.speed;
    for (const car of rivals) {
      const gap = car.distance - player.distance;
      if (Math.abs(gap) >= 4.8 || Math.abs(car.offset - player.offset) >= 2.06 || car.finish !== null) continue;
      const relativeSpeed = Math.abs(car.speed - state.speed);
      if (Math.abs(gap) > 3.4) {
        if (gap > 0) {
          player.distance = car.distance - 4.84;
          const factor = Math.min(1, car.speed * .94 / Math.max(.01, state.speed));
          state.vx *= factor;
          state.vz *= factor;
        } else {
          car.distance = player.distance - 4.84;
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
      player.lane = side * (limit - .6);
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
  }
  function tick(input) {
    if (player.finish !== null) return;
    session.time += STEP;
    session.flash = Math.max(0, session.flash - STEP);
    for (let i = 1; i < count; i++) {
      const car = cars[i];
      let ahead;
      for (const other of cars) {
        if (other.distance > car.distance && other.distance < (ahead?.distance ?? car.distance + 21) &&
            Math.abs(other.offset - car.offset) < 2.2) ahead = other;
      }
      if (ahead) car.lane = ahead.offset >= 0 ? -1.8 : 1.8;
      else if (Math.abs(car.distance - player.distance) > 24) car.lane = Math.sin(car.distance / 92 + i) * 1.45;
      car.offset += clamp(car.lane - car.offset, -STEP * 2.6, STEP * 2.6);
      for (const other of rivals) {
        if (other === car || Math.abs(other.distance - car.distance) >= 4.8) continue;
        if (Math.abs(other.offset - car.offset) < 2.1) {
          car.offset = other.offset + (car.offset >= other.offset ? 2.1 : -2.1);
        }
      }
      const target = course.speedAt(car.distance + 6) * (.78 + .045 * i);
      car.speed += clamp(target - car.speed, -12 * STEP, (5.3 - car.speed * .055) * STEP);
      if (ahead && ahead.distance - car.distance < 5.6) car.speed = Math.min(car.speed, ahead.speed);
      car.distance += car.speed * STEP;
      car.spin += car.speed * STEP / CAR.wheelRadius;
    }
    updatePlayer(input);
    for (const car of cars) {
      if (car.distance >= course.length && car.finish === null) car.finish = session.time;
    }
    session.position = 1;
    for (const car of rivals) {
      if (car.finish !== null || car.distance > player.distance) session.position++;
    }
  }
  return { physics, session, player, cars, tick, recover: place };
}
