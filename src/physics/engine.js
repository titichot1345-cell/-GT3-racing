import { CAR as FOUNDATION_CAR, STEP } from './phase1-reference.js';
import { TYRE, contactPatch, integrateWheel } from './tyre.js';
import { SUSPENSION, createCorner, createSuspension, advancePad, solveLoads, advanceBody } from './suspension.js';

// The approved Phase 1 SI parameters and 120 Hz public clock are retained.
// New geometry/inertia/tyre numbers are illustrative assumptions only.
export { STEP };
export const SUBSTEPS = 8;
export const CAR = Object.freeze({
  ...FOUNDATION_CAR,
  frontTrack: 1.62,
  rearTrack: 1.62,
  yawInertia: 2100,       // kg m^2
  aeroFrontFraction: .50,
  brakeFrontFraction: .60,
  shiftHoldSeconds: .25,
  stopSpeed: .045         // m/s; settling threshold, not actual tyre stiction
});
const DT = STEP / SUBSTEPS;
const LF = CAR.wheelbase * CAR.rearLoadFraction;
const LR = CAR.wheelbase - LF;
export const WHEEL_LAYOUT = Object.freeze([
  Object.freeze({ id: 'FL', longitudinal: LF, lateral: -CAR.frontTrack / 2, front: true, driven: false }),
  Object.freeze({ id: 'FR', longitudinal: LF, lateral: CAR.frontTrack / 2, front: true, driven: false }),
  Object.freeze({ id: 'RL', longitudinal: -LR, lateral: -CAR.rearTrack / 2, front: false, driven: true }),
  Object.freeze({ id: 'RR', longitudinal: -LR, lateral: CAR.rearTrack / 2, front: false, driven: true })
]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0));
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const normInput = input => {
  const u = input && typeof input === 'object' ? input : {};
  return { throttle: clamp(u.throttle, 0, 1), brake: clamp(u.brake, 0, 1), steer: clamp(u.steer, -1, 1) };
};
function staticAxleShare(wheel) {
  return wheel.front ? 1 - CAR.rearLoadFraction : CAR.rearLoadFraction;
}
function preload(wheel) {
  return CAR.mass * CAR.gravity * staticAxleShare(wheel) / 2;
}
function initialState() {
  return { x: 0, z: 0, vx: 0, vz: 0, heading: 0, yawRate: 0, speed: 0,
    longitudinalSpeed: 0, lateralSpeed: 0, gear: 1, rpm: CAR.idleRPM, steerAngle: 0,
    accel: 0, lateralAccel: 0, longitudinalAccel: 0, drag: 0, downforce: 0,
    brakeRequest: 0, brakeForce: 0, driveForce: 0, rollingResistance: 0,
    netForceX: 0, netForceZ: 0, tireForceForward: 0, tireForceRight: 0,
    yawMoment: 0, stopCorrection: false, distance: 0, steps: 0, nextShiftStep: 0,
    suspension: createSuspension(),
    wheels: WHEEL_LAYOUT.map(w => ({ ...w, ...createCorner(w.front, preload(w)),
      // Balance the front/rear linear yaw moments for equal small slip angles.
      corneringStiffness: TYRE.corneringStiffness * 2 * staticAxleShare(w),
      omega: 0, angle: 0, steerAngle: 0, slipRatio: 0, slipAngle: 0, fx: 0, fy: 0,
      gripLimit: CAR.grip * preload(w), utilization: 0, longitudinalSpeed: 0,
      lateralSpeed: 0, driveTorque: 0, brakeTorqueRequested: 0, brakeTorqueApplied: 0 })) };
}
function engineRPM(omega, gear) {
  return omega * 60 / (2 * Math.PI) * CAR.ratios[gear - 1] * CAR.finalDrive;
}
function drivenOmega(state) {
  return (Math.max(0, state.wheels[2].omega) + Math.max(0, state.wheels[3].omega)) / 2;
}
// Shift by forward road speed so wheelspin and brake lock cannot drive the
// schedule. Check actual wheel speed before engaging a lower gear, too.
function updateGear(state, brake) {
  if (state.steps < state.nextShiftStep) return;
  const { gear } = state;
  const roadOmega = Math.max(0, state.longitudinalSpeed) / CAR.wheelRadius;
  const shiftRPM = engineRPM(roadOmega, gear);
  if (!brake && gear < CAR.ratios.length && shiftRPM > CAR.shiftUpRPM) {
    state.gear++;
  } else if (gear > 1 && shiftRPM < CAR.shiftDownRPM &&
    engineRPM(Math.max(roadOmega, drivenOmega(state)), gear - 1) < CAR.shiftUpRPM - 300) {
    state.gear--;
  }
  if (gear !== state.gear) state.nextShiftStep = state.steps + Math.ceil(CAR.shiftHoldSeconds / STEP);
}
function torque(rpm) {
  const normalized = (rpm - 4900) / 3900;
  return Math.max(250, 525 - 180 * normalized ** 2);
}
function bodyVelocity(s) {
  const sin = Math.sin(s.heading), cos = Math.cos(s.heading);
  return { u: sin * s.vx - cos * s.vz, v: cos * s.vx + sin * s.vz, sin, cos };
}
// Planar rigid chassis with individual wheel slip, wheel spin and yaw moment.
// Spring and damper reactions set each tyre's friction budget every substep.
export function createPhysics() {
  const state = initialState();
  let accumulator = 0;
  function substep(input) {
    const { throttle, brake, steer } = input;
    const { u, v, sin, cos } = bodyVelocity(state);
    const speed = Math.hypot(state.vx, state.vz);
    const shaftRPM = engineRPM(drivenOmega(state), state.gear);
    const throttleEffective = brake > 0 ? 0 : throttle;
    state.rpm = clamp(Math.max(CAR.idleRPM + throttleEffective * 1400, shaftRPM),
      CAR.idleRPM, CAR.redlineRPM);
    const limitRPM = shaftRPM >= CAR.redlineRPM ? 0 : 1;
    const totalDriveTorque = throttleEffective * limitRPM * torque(state.rpm) *
      CAR.ratios[state.gear - 1] * CAR.finalDrive * CAR.efficiency;
    const pressure = .5 * CAR.airDensity * speed ** 2;
    state.downforce = CAR.liftArea * pressure;
    // Map digital steering travel to a nominal grip-limited turn radius.
    // Actual motion still comes only from the four contact forces and inertia.
    const lateralBudget = CAR.grip * (CAR.gravity + state.downforce / CAR.mass);
    const steeringLock = Math.min(CAR.maxSteer, Math.atan2(CAR.wheelbase * lateralBudget, speed ** 2));
    const steerTarget = steer * steeringLock;
    state.steerAngle += clamp(steerTarget - state.steerAngle, -CAR.steeringRate * DT, CAR.steeringRate * DT);
    state.drag = CAR.dragArea * pressure;
    state.rollingResistance = CAR.rollingCoefficient * CAR.mass * CAR.gravity * Math.min(1, speed / .5);
    state.brakeRequest = brake * CAR.maxBrakeForce;
    let sumForward = 0, sumRight = 0, yawMoment = 0;
    let driveForce = 0, brakeForce = 0;
    for (const w of state.wheels) {
      if (w.padTime > 0) advancePad(w, DT);
    }
    solveLoads(state.suspension, state.wheels, CAR.mass * CAR.gravity + state.downforce);
    for (const w of state.wheels) {
      w.steerAngle = w.front ? state.steerAngle : 0;
      const c = Math.cos(w.steerAngle), t = Math.sin(w.steerAngle);
      const pointU = u - state.yawRate * w.lateral;
      const pointV = v + state.yawRate * w.longitudinal;
      w.longitudinalSpeed = c * pointU + t * pointV;
      w.lateralSpeed = -t * pointU + c * pointV;
      Object.assign(w, contactPatch({ longitudinalSpeed: w.longitudinalSpeed, lateralSpeed: w.lateralSpeed,
        omega: w.omega, radius: CAR.wheelRadius, normalLoad: w.normalLoad, grip: CAR.grip,
        corneringStiffness: w.corneringStiffness }));
      w.driveTorque = w.driven ? totalDriveTorque / 2 : 0;
      w.brakeTorqueRequested = state.brakeRequest * CAR.wheelRadius *
        (w.front ? CAR.brakeFrontFraction : 1 - CAR.brakeFrontFraction) / 2;
      Object.assign(w, integrateWheel(w.omega, w.driveTorque, w.brakeTorqueRequested, w.fx, CAR.wheelRadius, DT));
      w.angle = wrap(w.angle + w.omega * DT);
      const forward = c * w.fx - t * w.fy;
      const right = t * w.fx + c * w.fy;
      sumForward += forward;
      sumRight += right;
      yawMoment += w.longitudinal * right - w.lateral * forward;
      if (w.driven && throttleEffective > 0) driveForce += Math.max(0, forward);
      if (brake > 0) brakeForce += Math.max(0, -w.fx * Math.sign(w.longitudinalSpeed));
    }
    state.tireForceForward = sumForward;
    state.tireForceRight = sumRight;
    state.yawMoment = yawMoment;
    state.driveForce = driveForce;
    state.brakeForce = brakeForce;
    // Rolling resistance acts at the road. Drag acts through the CG.
    const rolling = speed > 0 ? state.rollingResistance / speed : 0;
    advanceBody(state.suspension, state.wheels, sumForward - rolling * u, sumRight - rolling * v,
      state.downforce, CAR.aeroFrontFraction, DT);
    const resistance = state.drag + state.rollingResistance;
    const fx = sin * sumForward + cos * sumRight - (speed > 0 ? resistance * state.vx / speed : 0);
    const fz = -cos * sumForward + sin * sumRight - (speed > 0 ? resistance * state.vz / speed : 0);
    const beforeX = state.vx, beforeZ = state.vz;
    state.vx += fx / CAR.mass * DT;
    state.vz += fz / CAR.mass * DT;
    state.yawRate += yawMoment / CAR.yawInertia * DT;
    // Numerical settlement near standstill. No reverse gear, but the dynamic
    // chassis can slide backwards during a spin. Keep that signed velocity.
    if (throttleEffective === 0 && Math.hypot(state.vx, state.vz) < CAR.stopSpeed &&
      Math.abs(state.yawRate) < .04 && state.wheels.every(w => Math.abs(w.omega * CAR.wheelRadius) < .15)) {
      if (state.vx !== 0 || state.vz !== 0 || state.yawRate !== 0 || state.wheels.some(w => w.omega !== 0)) {
        state.stopCorrection = true;
      }
      state.vx = state.vz = state.yawRate = 0;
      for (const w of state.wheels) w.omega = 0;
    }
    state.heading = wrap(state.heading + state.yawRate * DT);
    const dx = (beforeX + state.vx) / 2 * DT;
    const dz = (beforeZ + state.vz) / 2 * DT;
    state.x += dx; state.z += dz; state.distance += Math.hypot(dx, dz);
    return { fx, fz };
  }
  function tick(input) {
    const oldSpeed = state.speed;
    updateGear(state, input.brake);
    let fx = 0, fz = 0;
    state.stopCorrection = false;
    for (let i = 0; i < SUBSTEPS; i++) {
      const force = substep(input);
      fx += force.fx; fz += force.fz;
    }
    state.netForceX = fx / SUBSTEPS;
    state.netForceZ = fz / SUBSTEPS;
    state.speed = Math.hypot(state.vx, state.vz);
    const { u, v, sin, cos } = bodyVelocity(state);
    state.longitudinalSpeed = u;
    state.lateralSpeed = v;
    state.accel = (state.speed - oldSpeed) / STEP;
    state.longitudinalAccel = (sin * state.netForceX - cos * state.netForceZ) / CAR.mass;
    state.lateralAccel = (cos * state.netForceX + sin * state.netForceZ) / CAR.mass;
    state.steps++;
  }
  return {
    state,
    bump(id) {
      const wheel = state.wheels.find(w => w.id === id);
      if (!wheel || wheel.padTime > 0) return false;
      wheel.padTime = SUSPENSION.padDuration;
      return true;
    },
    reset() { Object.assign(state, initialState()); accumulator = 0; },
    advance(seconds, input = {}) {
      const controls = normInput(input);
      accumulator += clamp(seconds, 0, .25);
      while (accumulator + 1e-10 >= STEP) {
        tick(controls);
        accumulator = Math.max(0, accumulator - STEP);
      }
    }
  };
}
