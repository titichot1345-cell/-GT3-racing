// Only capture while the player enables statistics. Keep at most 120 samples.
export function capture(race, sample, input, hz, heap) {
  const s=race.physics.state;
  return {
    time:race.session.time, fps:sample.fps, frameMs:sample.ms, hz, heap,
    speed:s.speed, rpm:s.rpm, gear:s.gear, input:{...input}, steer:s.steerAngle,
    yaw:s.yawRate, lateral:s.lateralAccel, longitudinal:s.longitudinalAccel,
    downforce:s.downforce, distance:race.player.distance, offset:race.player.offset,
    wheels:s.wheels.map(w=>({id:w.id,omega:w.omega,angle:w.slipAngle,slip:w.slipRatio,
      load:w.normalLoad,surface:w.surfaceKind})),
    rivals:race.cars.slice(1).map(c=>({speed:c.speed,distance:c.distance,lane:c.lane,offset:c.offset}))
  };
}
