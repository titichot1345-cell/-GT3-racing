import { designFor } from '../renderer/race-car.js';
// Project the exact contact ribbons into metre-space Canvas paths once.
// All scenery precedes the road mask, so no sprite can occlude asphalt.
export const planModes = ['ไล่ตาม 2D','มุมกว้าง','ระยะใกล้','ทิศเหนือ','มุมสนาม'];
const order = ['gravel','road-pit','road','marking','pit-mark','kerb','wall-cap'];
const hex = n => '#' + n.toString(16).padStart(6,'0');

function compile(plan) {
  const lake = new Path2D();
  for (const [x,z] of plan.lake) lake.lineTo(x,z);
  if(plan.lake.length)lake.closePath();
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
  for(const {name,vertices:v,color} of plan.triangles??[]){
    const layer=layers[order.indexOf(name)];
    if(!layer)continue;
    const fill=hex(color);
    for(let i=0;i<v.length;i+=6){
      const x=Math.floor(v[i]/64),z=Math.floor(v[i+1]/64),id=[x,z,fill].join('/');
      if(!layer.has(id))layer.set(id,{x:x*64+32,z:z*64+32,fill,path:new Path2D()});
      const p=layer.get(id);
      const x0=Math.min(v[i],v[i+2],v[i+4]),x1=Math.max(v[i],v[i+2],v[i+4]);
      const z0=Math.min(v[i+1],v[i+3],v[i+5]),z1=Math.max(v[i+1],v[i+3],v[i+5]);
      p.pad=Math.max(p.pad??0,Math.abs(x0-p.x),Math.abs(x1-p.x),Math.abs(z0-p.z),Math.abs(z1-p.z));
      p.path.moveTo(v[i],v[i+1]);p.path.lineTo(v[i+2],v[i+3]);p.path.lineTo(v[i+4],v[i+5]);p.path.closePath();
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

function vehicle(ctx,p,design,color,brake) {
  ctx.save(); ctx.translate(p.x,p.z); ctx.rotate(p.heading);
  const w=design.width/2,L=design.length/2, f=design.formula, c=design.cabin;
  const body=(points,fill,stroke='#152434',width=.045)=>{
    ctx.beginPath();points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();
    ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();
  };
  ctx.fillStyle='#12213266';ctx.beginPath();ctx.ellipse(.16,.20,w*1.12,L*1.05,0,0,Math.PI*2);ctx.fill();
  for(const x of [-w,w-.31])for(const z of [-L*.64,L*.59])rect(ctx,'#101722',x,z-.32,.31,.68);
  if(f){
    rect(ctx,'#182433',-w,-L+.1,w*2,.37+design.style*.17);
    body([[-.17,-L+.12],[.17,-L+.12],[w*.33,-.75],[w*.77,-.45],[w*.72,.6],[.3,L-.35],[-.3,L-.35],[-w*.72,.6],[-w*.77,-.45],[-w*.33,-.75]],color);
    body([[-.29,-.42],[.29,-.42],[.24,.44],[-.24,.44]],'#162635');
    disk(ctx,'#d9edf5',0,-.05,.16);
    rect(ctx,'#243442',-w*.95,L-.39,w*1.9,.29);
  }else{
    const taper=.74+design.nose*.17;
    body([[-w*taper,-L], [w*taper,-L],[w,-L+.42],[w*.95,-.18],[w,L-.48],[w*.80,L],[-w*.80,L],[-w,L-.48],[-w*.95,-.18],[-w,-L+.42]],color);
    body([[-w*.64,c-1],[w*.64,c-1],[w*.69,c+.95],[-w*.69,c+.95]],'#1f3546');
    body([[-w*.58,c-.58],[w*.58,c-.58],[w*.56,c+.43],[-w*.56,c+.43]],color);
    rect(ctx,'#91bdce',-w*.60,c-.91,w*1.2,.11);
    rect(ctx,'#17242b',-w*.11,-L+.42,w*.22,.35+design.style*.25);
    for(const x of [-w*.80,w*.48]){
      rect(ctx,'#f1fbdf',x,-L+.12,w*.30,.13+design.style*.08);
      rect(ctx,brake?'#ff383a':'#8f3238',x,L-.16,w*.30,.10);
    }
    rect(ctx,'#202b35',-w*.98,L-.39,w*1.96,.25+design.style*.12);
    rect(ctx,'#aeb9be',-w*.92,L-.42,w*1.84,.045);
  }
  ctx.restore();
}

export function createPlanView(canvas,pack) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('Canvas 2D unavailable');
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
    rect(ctx,pack.plan.background??'#83bd52',0,0,width,height);
    ctx.translate(width/2,height/2); ctx.scale(zoom,zoom); ctx.rotate(-camera.heading);
    ctx.translate(-camera.x,-camera.z);
    ctx.strokeStyle='#5b994b'; ctx.lineWidth=2; ctx.stroke(lake);
    ctx.fillStyle='#53b4d2'; ctx.fill(lake);
    const near=(p,pad)=>Math.abs(p.x-camera.x)<radius+pad && Math.abs(p.z-camera.z)<radius+pad;
    for(const o of pack.plan.objects) if(o.name!=='grid' && near(o,26)) object(ctx,o);
    let paths=0;
    ctx.lineJoin='round';
    for(const layer of layers) for(const p of layer.values()){
      if(!near(p,Math.max(65,p.pad??0)))continue;
      ctx.fillStyle=ctx.strokeStyle=p.fill;
      ctx.lineWidth=.85/zoom;
      ctx.fill(p.path); ctx.stroke(p.path); paths++;
    }
    for(const o of pack.plan.objects) if(o.name==='grid' && near(o,5)) object(ctx,o);
    if(near(start,10)){
      ctx.save();ctx.translate(start.x,start.z);ctx.rotate(start.heading);
      for(let i=-Math.floor(start.width*2);i<Math.floor(start.width*2);i++) for(let j=0;j<2;j++)
        rect(ctx,(i+j)%2?'#202735':'#fffbe2',i*.5,j*.5-.5,.51,.51);
      ctx.restore();
    }
    for(let i=race.cars.length-1;i>=0;i--){
      const car=race.cars[i],p=i?pack.course.at(car.distance,car.offset):s;
      if(near(p,4))vehicle(ctx,p,designFor(models[i].title),
        models[i].design ? '#'+models[i].design.color.toString(16).padStart(6,'0') : ['#dbff42','#ff6045','#64d9fc','#ffb132'][i%4],!i && s.longitudinalAccel<-2);
    }
    ctx.setTransform(1,0,0,1,0,0);
    if(light!=='day')rect(ctx,light==='sunset'?'#fa852122':'#22456729',0,0,width,height);
    return {width,height,paths};
  }
  return {draw,configure(config,time){scale=config.scale;light=time;},rescale(value){scale=value;},
    resetCamera(){camera=null;},dispose(){canvas.width=canvas.height=1;}};
}
