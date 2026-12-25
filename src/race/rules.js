// Game rules, independent of graphics and vehicle dynamics. Kerbs count as
// legal in this simcade ruleset; the current circuits are not survey-calibrated.
export function createTrackLimits(strict=false){
  return {strict,offTime:0,outside:false,violations:0,invalid:false};
}
export function updateTrackLimits(limits,wheels,active,dt){
  const off=wheels.length===4&&wheels.every(w=>w.surfaceKind==='grass'||w.surfaceKind==='gravel');
  if(!active||!off){limits.offTime=0;limits.outside=false;return;}
  limits.offTime+=dt;
  if(!limits.outside&&limits.offTime>=.30){
    limits.outside=true;limits.violations++;
    if(limits.strict)limits.invalid=true;
  }
}
export function resetLapLimits(limits){
  limits.invalid=false;limits.offTime=0;limits.outside=false;
}
