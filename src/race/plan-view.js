// Project the exact contact ribbons into metre-space Canvas paths once.
// All scenery precedes the road mask, so no sprite can occlude asphalt.
export const planModes = ['ไล่ตาม 2D','มุมกว้าง','ระยะใกล้','ทิศเหนือ','มุมสนาม'];
const order = ['gravel','road-pit','road','marking','pit-mark','kerb','wall-cap'];
const hex = n => '#' + n.toString(16).padStart(6,'0');

function compile(plan) {
  const lake = new Path2D();
  for (const [x,z] of plan.lake) lake.lineTo(x,z);
  lake.closePath();
  const layers = order.map(() => new Map());
  for (const {name,vertices:v,color,alt} of plan.ribbons) {
    const layer = layers[order.indexOf(name)];
    if (!layer) continue;
    for(let i=0;i<v.length;i+=18) {
      const fill = hex(alt && (i/18)%2 ? alt : color);
      const x=Math.floor(v[i]/64), z=Math.floor(v[i+2]/64);
      const id = [x,z,fill].join('/');
      if (!layer.has(id)) layer.set(id,{x:x*64+32,z:z*64+32,fill,path:new Path2D()});
      const {path}=layer.get(id);
      path.moveTo(v[i],v[i+2]);
      for(const j of [3,6,15]) path.lineTo(v[i+j],v[i+j+2]);
      path.closePath();
    }
  }
  return {lake,layers};
}

function rect(ctx,color,x,z,w,h) {
  ctx.fillStyle=color;
  ctx.fillRect(x,z,w,h);
}
function disk(ctx,color,x,z,r) {
  ctx.fillStyle=color;
  ctx.beginPath(); ctx.arc(x,z,r,0,Math.PI*2); ctx.fill();
}
function object(ctx,o) {
  ctx.save();
  ctx.translate(o.x,o.z); ctx.rotate(o.heading);
  const {w,h}=o;
  if(o.name==='leaf'){
    disk(ctx,'#376b42',.8,1,w);
    disk(ctx,'#174f40',0,0,w);
    disk(ctx,'#348951',0,-.2,w*.91);
    disk(ctx,'#71ba52',-w*.22,-w*.35,w*.54);
    disk(ctx,'#91cf57',w*.3,-w*.2,w*.27);
  } else if(o.name==='grid') rect(ctx,'#fff9d9',-w/2,-h/2,w,h);
  else {
    rect(ctx,'#38594d',-w/2+1,-h/2+1,w,h);
    rect(ctx,'#26384c',-w/2,-h/2,w,h);
    rect(ctx,'#e6ecde',-w/2+.3,-h/2+.3,w-.6,h-.6);
    for(let i=1;i<w-1;i+=1.6)
      rect(ctx,o.name==='stand-roof'?'#3079aa':'#99b2bb',i-w/2,1-h/2,1,h-2);
  }
  ctx.restore();
}

function vehicle(ctx,p,formula,color,brake) {
  ctx.save(); ctx.translate(p.x,p.z); ctx.rotate(p.heading);
  rect(ctx,'#15233288',-.78,-2,2,4.7);
  for(const x of [-1,.59]) for(const z of [-1.85,1]) rect(ctx,'#131c26',x,z,.41,.86);
  if(formula){
    rect(ctx,'#192534',-.98,-2.55,1.96,.44);
    rect(ctx,color,-.18,-2.43,.36,4.5);
    rect(ctx,color,-.7,-.65,1.4,1.85);
    disk(ctx,'#182333',0,-.12,.42); disk(ctx,'#ffbe33',0,-.1,.24);
  } else {
    rect(ctx,'#152434',-.94,-2.32,1.88,4.64);
    rect(ctx,color,-.88,-2.24,1.76,4.48);
    rect(ctx,'#18364b',-.79,-1.26,1.58,2.67);
    rect(ctx,'#548598',-.72,-1.2,1.44,.28);
    rect(ctx,color,-.65,-.47,1.3,1.27);
    rect(ctx,'#fff7dc',-.12,-2.21,.24,.89);
  }
  for(const x of [-.85,.48]){
    rect(ctx,'#ffffd7',x,-2.2,.37,.16);
    rect(ctx,brake?'#ff2631':'#782731',x,1.8,.37,.22);
  }
  rect(ctx,'#152332',-.97,2.05,1.94,.23);
  ctx.restore();
}

export function createPlanView(canvas,pack) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const {layers,lake}=compile(pack.plan);
  const start=pack.course.at(0);
  let scale=1, light, camera, last;
  function draw(race,models,garage,mode) {
    const ratio=scale*Math.min(devicePixelRatio,2);
    const width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    const height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
    const s=race.physics.state, now=performance.now();
    const k=camera?1-Math.exp(-Math.max(0,now-last)/85):1;
    last=now;
    const span=garage?65:[35,58,23,48,88][mode]+Math.min(s.speed*.29,25);
    const heading=mode>=3?0:s.heading;
    const ahead=garage?0:span*.16;
    const x=s.x+Math.sin(s.heading)*ahead,z=s.z-Math.cos(s.heading)*ahead;
    if(!camera || (mode===4 && Math.hypot(s.x-camera.x,s.z-camera.z)>30))
      camera={x,z,heading,span};
    if(mode!==4){
      camera.x+=(x-camera.x)*k; camera.z+=(z-camera.z)*k;
      camera.heading+=Math.atan2(Math.sin(heading-camera.heading),Math.cos(heading-camera.heading))*k;
      camera.span+=(span-camera.span)*k;
    }
    const zoom=Math.min(width,height)/camera.span;
    const radius=Math.hypot(width,height)/zoom/2;
    ctx.setTransform(1,0,0,1,0,0);
    rect(ctx,'#83bd52',0,0,width,height);
    ctx.translate(width/2,height/2); ctx.scale(zoom,zoom); ctx.rotate(-camera.heading);
    ctx.translate(-camera.x,-camera.z);
    ctx.strokeStyle='#5b994b'; ctx.lineWidth=2; ctx.stroke(lake);
    ctx.fillStyle='#53b4d2'; ctx.fill(lake);
    const near=(p,pad)=>Math.abs(p.x-camera.x)<radius+pad && Math.abs(p.z-camera.z)<radius+pad;
    for(const o of pack.plan.objects) if(o.name!=='grid' && near(o,26)) object(ctx,o);
    let paths=0;
    ctx.lineJoin='round';
    for(const layer of layers) for(const p of layer.values()){
      if(!near(p,65))continue;
      ctx.fillStyle=ctx.strokeStyle=p.fill;
      ctx.lineWidth=.85/zoom;
      ctx.fill(p.path); ctx.stroke(p.path); paths++;
    }
    for(const o of pack.plan.objects) if(o.name==='grid' && near(o,5)) object(ctx,o);
    if(near(start,10)){
      ctx.save();ctx.translate(start.x,start.z);ctx.rotate(start.heading);
      for(let i=-14;i<14;i++) for(let j=0;j<2;j++)
        rect(ctx,(i+j)%2?'#202735':'#fffbe2',i*.5,j*.5-.5,.51,.51);
      ctx.restore();
    }
    for(let i=race.cars.length-1;i>=0;i--){
      const car=race.cars[i],p=i?pack.course.at(car.distance,car.offset):s;
      if(near(p,4))vehicle(ctx,p,/formula|04/i.test(models[i].title),
        ['#dbff42','#ff6045','#64d9fc','#ffb132'][i%4],!i && s.longitudinalAccel<-2);
    }
    ctx.setTransform(1,0,0,1,0,0);
    if(light!=='day')rect(ctx,light==='sunset'?'#fa852122':'#22456729',0,0,width,height);
    return {width,height,paths};
  }
  return {draw,configure(config,time){scale=config.scale;light=time;},rescale(value){scale=value;},
    resetCamera(){camera=null;},dispose(){canvas.width=canvas.height=1;}};
}
