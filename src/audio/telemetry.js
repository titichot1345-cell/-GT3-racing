import { sourceRPM } from './onboard.js';
import { CAR } from '../physics/engine.js';
import { clamp } from '../race/course.js';

const unit = value => clamp(value, 0, 1);
export const defaults = { volume: .78, engine: .92, rivals: .62, effects: .8 };
export function profile(title = '') {
  if (/Porsche| 0[23]$/i.test(title)) return 'flat6';
  return /Formula|F1|04/i.test(title) ? 'hybrid' : 'v8';
}
export function spatialVoice(name, speed, forward, side, closing) {
  const distance = Math.hypot(forward, side);
  const doppler = 343 / (343 - clamp(closing, -95, 95));
  const shaft = speed * CAR.finalDrive * 30 / (Math.PI * CAR.wheelRadius);
  let g = 0;
  while (g < CAR.ratios.length - 1 && shaft * CAR.ratios[g] > CAR.shiftUpRPM) g++;
  return {
    name, speed, gear: g + 1, load: .48 + .32 * unit(speed / 24),
    rpm: clamp(shaft * CAR.ratios[g] + 180, CAR.idleRPM, CAR.redlineRPM) * doppler,
    gain: .54 * unit((130 - distance) / 32) / (1 + (distance / 10) ** 1.32),
    pan: .84 * side / Math.max(2, distance), brightness: .65 / (1 + distance * .042) * (forward < 0 ? .78 : 1)
  };
}
export function soundFrame(race, pack, models, mix = defaults, far = false) {
  const s = race.physics.state, d = s.powertrain;
  const voices = [{ name: profile(models[0].title), speed: s.speed, rpm: s.rpm,
    gear: s.gear, load: unit(d.engineTorque / 480), cut: d.limiter,
    gain: far ? .76 : 1, pan: 0, brightness: far ? .38 : .82 }];
  const sn = Math.sin(s.heading), cs = Math.cos(s.heading);
  for (let i = 1; i < race.cars.length; i++) {
    const other = race.cars[i], p = pack.course.at(other.distance, other.offset);
    const x = p.x - s.x, z = p.z - s.z;
    const approaching = ((s.vx - Math.sin(p.heading) * other.speed) * x +
      (s.vz + Math.cos(p.heading) * other.speed) * z) / Math.max(1, Math.hypot(x, z));
    voices.push(spatialVoice(profile(models[i].title), other.speed,
      x * sn - z * cs, x * cs + z * sn, approaching));
  }
  for (const voice of voices) voice.sourceRPM = sourceRPM(voice.rpm);
  let slip = 0, kerb = 0, gravel = 0, grass = 0;
  const moving = unit(s.speed / 9);
  for (const w of s.wheels) {
    const spin = Math.max(0, Math.abs(w.slipRatio) - .092) * 3.4;
    const slide = Math.max(0, Math.abs(w.slipAngle) - .046) * 9;
    slip = Math.max(slip, unit(spin + slide) * unit(Math.max(s.speed, Math.abs(w.omega) * .33) / 8));
    const x = s.x + sn * w.longitudinal + cs * w.lateral;
    const z = s.z - cs * w.longitudinal + sn * w.lateral;
    // Include the outer shoulder of the tyre where it first crosses a kerb.
    const edge = Math.sign(w.lateral) * .155;
    const material = pack.surface?.(x + cs * edge, z + sn * edge);
    if (material === 'kerb') kerb = moving;
    if (material === 'gravel') gravel = moving;
    if (material === 'grass') grass = moving;
  }
  const location = race.player.distance;
  const straight = pack.title === 'Spa-1992-Mobile' && (location < 165 || location > pack.course.length - 240);
  return { ...mix, voices, slip, kerb, gravel, grass, echo: straight ? .34 : .102,
    contacts: race.session.contacts, impact: race.session.impact ?? 0 };
}
