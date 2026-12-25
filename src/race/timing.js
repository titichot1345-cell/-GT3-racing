// Race clocks are advanced only by the fixed simulation step. The grid
// launch contributes to total race time but starts no flying lap.
export const lapOptions = Object.freeze([1, 3, 5, 10]);
export function lapCount(value) {
  return lapOptions.includes(value) ? value : 1;
}

export function newTiming() {
  return { nextGate: 0, lapStart: null, sectorStart: null, sectors: [], laps: [],
    best: null, last: null };
}

export function recordCrossings(car, from, endTime, length, total, step = 0) {
  const t = car.timing;
  if (car.finish !== null || car.distance <= from) return;
  while (t.nextGate <= total * 3) {
    const gate = (t.nextGate / 3) * length;
    if (from >= gate || car.distance < gate) break;
    const time = endTime - step * (car.distance - gate) / (car.distance - from);
    if (t.nextGate === 0) {
      t.lapStart = t.sectorStart = time;
    } else {
      t.sectors.push(time - t.sectorStart);
      t.sectorStart = time;
      if (t.nextGate % 3 === 0) {
        const lap = { time: time - t.lapStart, sectors: t.sectors };
        if(car.trackLimits?.invalid)lap.invalid=true;
        t.laps.push(lap);
        t.last = lap.time;
        if(!lap.invalid)t.best = t.best === null ? lap.time : Math.min(t.best, lap.time);
        t.lapStart = time;
        t.sectors = [];
        if (t.laps.length === total) {
          car.finish = time;
          car.finishDistance = car.distance;
        }
      }
    }
    t.nextGate++;
  }
}

export function compareCars(a,b) {
    if (a.finish !== null && b.finish !== null) return a.finish - b.finish ||
      (b.finishDistance ?? 0) - (a.finishDistance ?? 0);
    if (a.finish !== null) return -1;
    if (b.finish !== null) return 1;
    return b.distance - a.distance;
}
export function orderedCars(cars) { return [...cars].sort(compareCars); }
// Same stable tie order as the result table, without a copied/sorted array.
export function positionOf(cars,player){
  let rank=1;
  const index=cars.indexOf(player);
  for(let i=0;i<cars.length;i++)if(i!==index){
    const order=compareCars(cars[i],player);
    if(order<0||(order===0&&i<index))rank++;
  }
  return rank;
}

// Physical contact and following need loop-relative distances. Timing and
// classification always use the original unwrapped distances.
export function trackGap(distance, reference, length) {
  const delta = distance - reference;
  return delta - Math.round(delta / length) * length;
}
