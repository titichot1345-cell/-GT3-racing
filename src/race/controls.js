const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:0));
export function gamepadCommand(pads){
  const pad=Array.from(pads??[]).find(p=>p?.connected&&p.mapping==='standard');
  if(!pad)return {throttle:0,brake:0,steer:0};
  const value=i=>clamp(pad.buttons?.[i]?.value,0,1);
  const axis=clamp(pad.axes?.[0],-1,1),deadzone=.13;
  const steer=Math.abs(axis)<=deadzone?0:Math.sign(axis)*(Math.abs(axis)-deadzone)/(1-deadzone);
  return {steer,throttle:value(7),brake:value(6)};
}
export function controls() {
  const held = new Map();
  const bindings = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const buttons = [...document.querySelectorAll('[data-drive]')];
  function update() {
    const values = new Set(held.values());
    buttons.forEach(b => b.classList.toggle('pressed', values.has(b.dataset.drive)));
  }
  function release(key) {
    held.delete(key);
    update();
  }
  function reset() {
    held.clear();
    update();
  }
  for (const b of buttons) {
    b.onpointerdown = e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      held.set(e.pointerId, b.dataset.drive);
      update();
    };
    b.onpointerup = b.onlostpointercapture = b.onpointercancel = e => release(e.pointerId);
    b.oncontextmenu = e => e.preventDefault();
  }
  addEventListener('keydown', e => {
    const action = bindings[e.code];
    if (document.querySelector('dialog[open]') || !action || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.repeat&&!held.has(e.code))return;
    e.preventDefault();
    held.set(e.code, action);
    update();
  });
  addEventListener('keyup', e => release(e.code));
  return {
    reset,
    read() {
      const values = new Set(held.values());
      let pads;try{pads=navigator.getGamepads?.();}catch{}
      const pad=gamepadCommand(pads);
      const brake = Math.max(Number(values.has('brake')),pad.brake);
      const digital=Number(values.has('right'))-Number(values.has('left'));
      return { brake, throttle: brake>0 ? 0 : Math.max(Number(values.has('gas')),pad.throttle),
        steer: values.has('right')||values.has('left') ? digital : pad.steer };
    }
  };
}
