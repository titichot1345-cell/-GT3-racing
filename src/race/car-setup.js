// Bounded adjustments relative to each original car spec. Default values
// preserve the exact original spec and never change an opponent.
export const aeroPresets=Object.freeze({
  balanced:Object.freeze({lift:1,drag:1}),
  lowDrag:Object.freeze({lift:.88,drag:.94}),
  highDownforce:Object.freeze({lift:1.12,drag:1.07})
});
export function normalizeSetup(value={}) {
  return {
    aero:Object.hasOwn(aeroPresets,value?.aero)?value.aero:'balanced',
    brakeBias:[-3,0,3].includes(Number(value?.brakeBias))?Number(value.brakeBias):0
  };
}
const cache=new WeakMap();
export function tunedSpec(base,value) {
  const {aero,brakeBias}=normalizeSetup(value);
  if(aero==='balanced'&&!brakeBias)return base;
  if(!cache.has(base))cache.set(base,new Map());
  const map=cache.get(base),key=aero+':'+brakeBias;
  if(!map.has(key)){
    const p=aeroPresets[aero];
    map.set(key,Object.freeze({...base,liftArea:base.liftArea*p.lift,dragArea:base.dragArea*p.drag,
      brakeFrontFraction:Math.max(.45,Math.min(.68,base.brakeFrontFraction+brakeBias/100))}));
  }
  return map.get(key);
}
