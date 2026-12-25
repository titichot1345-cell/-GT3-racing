// Optional input shaping, not extra tyre grip or forced vehicle rotation.
// Standard is exactly the previous race behaviour.
export const steeringMode=value=>['standard','smooth','direct'].includes(value)?value:'standard';
export function steeringCommand(raw,speed,mode){
  const v=Math.max(-1,Math.min(1,Number.isFinite(raw)?raw:0));
  const high=Math.max(0,Math.min(1,(speed-12)/35));
  if(mode==='smooth')return v*(1-.17*high)*(.82+.18*Math.abs(v));
  if(mode==='direct')return Math.sign(v)*Math.pow(Math.abs(v),.82);
  return v;
}
export const steeringTau=mode=>mode==='smooth'?.095:mode==='direct'?.055:.075;
