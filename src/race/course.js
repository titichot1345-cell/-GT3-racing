// World units are metres. Each sample is [x, elevation, z, half-width, cross slope].
const wrap = (n, length) => ((n % length) + length) % length;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createCourse(points) {
  if (!Array.isArray(points) || points.length < 16 || points.length > 20000 ||
      !points.every(p => Array.isArray(p) && p.length === 5 && p.every(Number.isFinite) &&
        p[3] >= 3.5 && p[3] <= 25 && Math.abs(p[4]) < .5)) {
    throw new Error('Invalid circuit samples');
  }
  let length = 0;
  const segments = points.map(([x, y, z, width, bank], i) => {
    const [nx, ny, nz, nw, nb] = points[(i + 1) % points.length];
    const size = Math.hypot(nx - x, nz - z);
    if (size < 1 || size > 20) throw new Error('Invalid segment length');
    const start = length;
    length += size;
    return { x, y, z, width, bank, start, size, dx: (nx - x) / size, dz: (nz - z) / size,
      grade: (ny - y) / size, dw: (nw - width) / size, db: (nb - bank) / size };
  });
  const segment = i => segments[wrap(i, segments.length)];
  function locate(distance) {
    const s = wrap(distance, length);
    let lo = 0, hi = segments.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (segments[mid].start <= s) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  function at(distance, offset = 0) {
    const i = locate(distance), a = segment(i);
    const t = wrap(distance, length) - a.start;
    const adj = segment(i + (t < a.size / 2 ? -1 : 1));
    const weight = Math.abs(t / a.size - .5);
    const dx = a.dx + (adj.dx - a.dx) * weight, dz = a.dz + (adj.dz - a.dz) * weight;
    const heading = Math.atan2(dx, -dz), bank = a.bank + t * a.db;
    return { x: a.x + a.dx * t + Math.cos(heading) * offset, z: a.z + a.dz * t + Math.sin(heading) * offset,
      y: a.y + a.grade * t + bank * offset, width: a.width + t * a.dw, heading,
      pitch: Math.atan(a.grade + (adj.grade - a.grade) * weight), roll: Math.atan(bank) };
  }
  // Local projection keeps adjacent routes at a hairpin from awarding a shortcut.
  function project(x, z, previous) {
    const index = locate(previous);
    let best = Infinity, distance = previous;
    for (let i = index - 3; i <= index + 3; i++) {
      const a = segment(i);
      const t = clamp((x - a.x) * a.dx + (z - a.z) * a.dz, 0, a.size);
      const error = (x - a.x - t * a.dx) ** 2 + (z - a.z - t * a.dz) ** 2;
      if (error < best) {
        best = error;
        distance = previous + wrap(a.start + t - previous + length / 2, length) - length / 2;
      }
    }
    const p = at(distance);
    return { distance, offset: (x - p.x) * Math.cos(p.heading) + (z - p.z) * Math.sin(p.heading) };
  }
  // Backward braking pass around a closed loop, including the seam.
  const curvature = segments.map(({ start }) =>
    Math.abs(angle(at(start + 8).heading - at(start - 8).heading)) / 16);
  const plans = new WeakMap();
  function speedPlan(car) {
    if (car && plans.has(car)) return plans.get(car);
    const tuned = Boolean(car?.curve);
    // Reserve grip for steering corrections and simultaneous braking.
    // v² * curvature = margin * mu * (g + downforce / mass).
    const corner = tuned ? .62 * car.grip * car.gravity : 8.6;
    const aero = tuned ? .62 * car.grip * .5 * car.airDensity * car.liftArea / car.mass : 0;
    const ceiling = tuned ? car.shiftUpRPM * Math.PI * car.wheelRadius /
      (30 * car.finalDrive * car.ratios.at(-1)) : 69;
    const brake = tuned ? .64 * car.grip * car.gravity : 9;
    const speeds = curvature.map(k => Math.min(ceiling, Math.sqrt(corner / Math.max(.0001, k - aero))));
    for (let i = speeds.length * 2 - 1; i >= 0; i--) {
      const k = i % speeds.length;
      speeds[k] = Math.min(speeds[k], Math.sqrt(speeds[(k + 1) % speeds.length] ** 2 + 2 * brake * segments[k].size));
    }
    const lookup = d => speeds[locate(d)];
    if (car) plans.set(car, lookup);
    return lookup;
  }
  return { length, at, points, project, speedPlan, speedAt: speedPlan() };
}

export function practiceCourse() {
  return createCourse(Array.from({ length: 320 }, (_, i) => {
    const t = i * 2 * Math.PI / 320;
    return [-145 * Math.cos(t) + 32 * Math.cos(2 * t), 0, -228 * Math.sin(t), 6, 0];
  }));
}
