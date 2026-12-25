import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { vehicleFor, isFormula } from '../physics/vehicles.js';

// Original body designs. Length, width, bonnet, cockpit and wing proportions
// are in metres; these are not digitized OEM meshes or licensed liveries.
const entries=[
 ['GT3  /  01','V8 Front-engine',0xd93237,4.78,1.99,.63,-.08,1.21,1.17,.45],
 ['GT3  /  02','Flat-6 GT3',0x258ae9,4.57,1.95,.76,-.29,1.26,1.15,.32],
 ['GT3  /  03','Flat-6 GT3 Evo',0xf5bc22,4.63,2.01,.79,-.22,1.23,1.19,.39],
 ['GT3  /  04','Formula V6',0x169475,5.22,1.92,.5,0,.84,.81,.54],
 ['Apex V8-R','Apex V8-R',0xe34421,4.83,1.99,.56,.17,1.16,1.1,.50],
 ['Vortex R600','Vortex R600',0x7268e4,4.96,2.04,.51,.3,1.19,1.17,.62],
 ['Falcon GT-R','Falcon GT-R',0x2b88bd,4.74,1.98,.66,.11,1.25,1.13,.47],
 ['Orion RS','Orion RS',0x20bb9b,4.53,1.99,.79,-.33,1.13,1.22,.31],
 ['Nyx GT3','Nyx GT3',0x444b64,4.7,2.02,.73,-.20,1.09,1.09,.57],
 ['Tempest GT3','Tempest GT3',0xf2f5e8,4.90,2.05,.65,.05,1.18,1.24,.58],
 ['Formula Helix','Formula Helix',0xef7b20,5.35,1.96,.44,0,.88,.82,.64],
 ['Formula Zenith','Formula Zenith',0x3960df,5.4,1.98,.52,0,.82,.76,.40]
];
export const raceCarDesigns=Object.freeze(entries.map(([title,label,color,length,width,nose,cabin,roof,wing,style])=>
  Object.freeze({title,label,color,length,width,nose,cabin,roof,wing,style,formula:isFormula(title)})));
export const designFor=title=>raceCarDesigns.find(d=>d.title===title) ??
  (isFormula(title)?raceCarDesigns[3]:raceCarDesigns[/Porsche/i.test(title)?1:0]);

function material(name,color,roughness=.35,metalness=.12){
  return new THREE.MeshStandardMaterial({name,color,roughness,metalness,side:THREE.DoubleSide});
}
function mesh(parent,g,m,x=0,y=0,z=0){
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
}
function box(parent,m,x,y,z,w,h,l){return mesh(parent,new THREE.BoxGeometry(w,h,l),m,x,y,z);}
function bodyShell(parent,sections,m){
  // Four interpolated sections between each design station and a rounded
  // cross-section. This is a sculpted mesh, not stacked rectangular blocks.
  const rings=[],pos=[],idx=[];
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let i=0;i<sections.length-1;i++){
    const A=sections[i],B=sections[i+1],P=sections[Math.max(0,i-1)],Q=sections[Math.min(sections.length-1,i+2)];
    for(let j=0;j<4;j++){
      const t=j/4,u=t*t*(3-2*t);
      const z=mix(A[0],B[0],t);
      const dims=[1,2,3,4].map(k=>{
        const a=A[k]??1,b=B[k]??1,p=P[k]??1,q=Q[k]??1;
        // Bounded Hermite interpolation avoids overshooting a wheel arch.
        return Math.max(Math.min(a,b),Math.min(Math.max(a,b),mix(a,b,u)+
          (t*(1-t)**2*(b-p)-(1-t)*t*t*(q-a))*.32));
      });
      rings.push([z,...dims]);
    }
  }
  rings.push(sections.at(-1));
  const n=14;
  for(const [z,w,b,h,t=1] of rings){
    const rise=Math.max(.012,h-b);
    const shape=[[-.64,0],[-.88,.07],[-1,.27],[-.99,.58],[-.88,.83],[-.65*t,.975],[0,1],
      [.65*t,.975],[.88,.83],[.99,.58],[1,.27],[.88,.07],[.64,0],[0,0]];
    for(const [x,y] of shape)pos.push(x*w,b+y*rise,z);
  }
  for(let s=0;s<rings.length-1;s++)for(let i=0;i<n;i++){
    const a=s*n+i,b=s*n+(i+1)%n;idx.push(a,a+n,b,b,a+n,b+n);
  }
  for(let i=1;i<n-1;i++){idx.push(0,i,i+1);const a=(rings.length-1)*n;idx.push(a,a+i+1,a+i);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return mesh(parent,g,m);
}
function quad(parent,m,vertices){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return mesh(parent,g,m);
}

// Merge only rigid, untextured details; the body and each independent
// wheel pivot/roll remain animatable, and paint material identity survives.
function batchRigid(group){
  const byMaterial=new Map();
  for(const item of group.children){
    if(!item.isMesh||item.material.map)continue;
    if(!byMaterial.has(item.material))byMaterial.set(item.material,[]);
    byMaterial.get(item.material).push(item);
  }
  for(const [material,items] of byMaterial){
    if(items.length<2)continue;
    const geometries=items.map(item=>{
      item.updateMatrix();
      const geo=item.geometry.clone().applyMatrix4(item.matrix);
      for(const name of Object.keys(geo.attributes))if(name!=='position'&&name!=='normal')geo.deleteAttribute(name);
      if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
      return geo;
    });
    const merged=mergeGeometries(geometries);
    for(const g of geometries)g.dispose();
    if(!merged)continue;
    for(const item of items){group.remove(item);item.geometry.dispose();}
    merged.computeBoundingSphere();
    const combined=new THREE.Mesh(merged,material);
    combined.name='batched-'+material.name;
    group.add(combined);
  }
}

export function createRaceCar(design){
  const spec=vehicleFor(design.title),car=new THREE.Group(),body=new THREE.Group(),frame=new THREE.Group();
  body.position.y=spec.suspension.cgHeight;frame.position.y=-body.position.y;body.add(frame);car.add(body);
  const paint=material('paint',design.color,.24,.34),glass=material('glass',0x23394a,.14,.28);
  const carbon=material('carbon',0x171d24,.43,.1),black=material('rubber',0x14181d,.93,0);
  const rim=material('rim',0xc2ccd4,.29,.70),rotor=material('rotor',0x59636c,.5,.5);
  const head=new THREE.MeshBasicMaterial({color:0xe6faff}),tail=new THREE.MeshBasicMaterial({color:0xff3140});
  const accent=material('accent',0xf3f2e4,.33,.13);
  const metal=material('exhaust',0x9ba4ab,.29,.6);
  const lens=material('lamp-housing',0x351e24,.28,.15);
  const L=design.length,W=design.width/2,F=spec.wheelbase*spec.rearLoadFraction,R=spec.wheelbase-F,r=spec.wheelRadius;
  if(design.formula){
    bodyShell(frame,[[-L/2,.18,.17,.31],[-F-.19,.22,.16,.43],[-F+.39,.37,.16,.54],[-.58,.55,.15,.63],[.25,W*.7,.14,.55],[R-.28,.47,.16,.48],[L/2-.19,.25,.17,.36]],paint);
    box(frame,carbon,0,.205,-L/2+.16,W*1.94,.10,.40+design.style*.35);
    box(frame,paint,0,.39,-L/2+.19,W*1.76,.07,.26);
    box(frame,carbon,0,.19,.21,W*1.67,.09,2.08);
    bodyShell(frame,[[-.52,.31,.53,.62],[-.14,.36,.54,.76],[.25,.31,.52,.74],[.62,.19,.50,.64]],carbon);
    mesh(frame,new THREE.SphereGeometry(.16,20,12),accent,0,.78,.05);
    const halo=new THREE.TorusGeometry(.32,.035,8,32,Math.PI*1.58);mesh(frame,halo,carbon,0,.78,-.04).rotation.x=Math.PI/2;
    box(frame,carbon,0,.46,L/2-.32,.69,.05,.74);
    for(const side of [-1,1]){
      box(frame,carbon,side*.25,.59,L/2-.21,.055,.55,.28);
      box(frame,carbon,side*W*.9,design.wing+.08,L/2-.22,.055,.36,.52);
      for(const z of [-F,R])for(const b of [-.19,.19]){
        const a=new THREE.Vector3(side*.25,.32,z+b),end=new THREE.Vector3(side*W*.81,.32,z);
        const v=end.clone().sub(a);const arm=mesh(frame,new THREE.CylinderGeometry(.023,.023,v.length(),8),carbon);
        arm.position.copy(a.add(end).multiplyScalar(.5));arm.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
      }
    }
    box(frame,paint,0,design.wing,L/2-.23,W*1.88,.075,.42);
    box(frame,tail,0,.34,L/2-.15,.17,.10,.025);
    // Each Formula silhouette keeps its open wheels, adds a distinct
    // sidepod inlet and second front-wing element.
    for(const side of [-1,1]){
      box(frame,carbon,side*W*.57,.40,-.27,.15,.13,.39+design.style*.19);
      box(frame,paint,side*W*.64,.28,-L/2+.36,W*.55,.045,.19+design.style*.13).rotation.z=side*.06;
      box(frame,carbon,side*W*.88,.31,-L/2+.25,.045,.25,.42);
    }
    box(frame,accent,0,.67,-.23,.08,.025,.27);

  }else{
    const front=-L/2,rear=L/2,arch=r+.07, nose=design.nose, style=design.style;
    const frontWidth=W*(.55+nose*.37), hood=.60+style*.17, rearWidth=W*(.77+style*.16);
    bodyShell(frame,[[front,frontWidth,.19,.43+style*.12,.68],[front+.18,frontWidth*1.10,.16,hood-.07,.78],
      [-F-.38,W*.97,.19,hood+.025,.85],[-F,W,.48,hood+.13,.91],[-F+.37,W,.20,hood+.06,.91],[-.50,W*(.90+nose*.06),.16,.76,.93],
      [.42,W*.92,.16,.78,.93],[R-.36,W,.21,.79,.93],[R,W,.48,.83,.91],[R+.36,W,.21,.78+style*.03,.87],
      [rear-.21,rearWidth,.16,.63+style*.12,.85],[rear,rearWidth*.91,.20,.47+style*.10,.70]],paint);
    const c=design.cabin,roof=design.roof;
    bodyShell(frame,[[c-1.05, W*.70,.72,.76],[c-.50,W*.64,.73,roof-.12,.79],[c-.25,W*.62,.76,roof,.82],[c+.36,W*.63,.75,roof-.02,.83],[c+1.08+style*.1,W*.70,.76,.79]],glass);
    bodyShell(frame,[[c-.31,W*.48,roof-.035,roof+.008,.9],[c+.04,W*.51,roof-.025,roof+.012,.9],[c+.39,W*.49,roof-.04,roof-.004,.88]],paint);
    box(frame,carbon,0,.18,front+.12,W*1.99,.08,.36);
    box(frame,carbon,0,.38,front+.015,W*1.16,.20,.045);
    box(frame,carbon,0,.19,rear-.11,W*1.87,.12,.35);
    const lampL=.20+design.style*.28;
    for(const side of [-1,1]){
      quad(frame,head,[[side*frontWidth*.56,.43+style*.10,front+.025],
        [side*frontWidth*.94,.45+style*.10,front+.07],
        [side*W*.88,hood+.012,front+lampL+.13],
        [side*W*.61,hood+.015,front+lampL*.44+.09]]);
      quad(frame,carbon,[[side*W*.37,hood+.045,front+.62],
        [side*W*.54,hood+.045,front+.62+style*.13],
        [side*W*.56,hood+.063,front+1.10],
        [side*W*.39,hood+.064,front+1.13]]);
      // Distinct rear light signatures and recessed housings.
      const signature=Math.max(0,raceCarDesigns.indexOf(design))%3;
      const lampY=.46+style*.12, lampX=side*W*.63;
      box(frame,lens,lampX,lampY,rear+.008,W*.50,.108,.036);
      if(signature===0){
        box(frame,tail,lampX,lampY+.018,rear+.031,W*.43,.034,.017);
        box(frame,tail,lampX,lampY-.023,rear+.031,W*.33,.025,.017);
      }else if(signature===1){
        for(let k=0;k<3;k++)box(frame,tail,lampX+side*(k-1)*W*.115,lampY,rear+.031,W*.083,.067,.017);
      }else{
        box(frame,tail,lampX,lampY,rear+.031,W*.42,.049,.017).rotation.z=side*.12;
      }
      // Dark diffuser, exposed rim of exhaust and brake cooling inlets.
      for(let k=0;k<3;k++)box(frame,carbon,side*(.16+k*.22),.16,rear-.075,.035,.18,.28);
      const exhaust=mesh(frame,new THREE.TorusGeometry(.065,.013,6,16),metal,side*W*(.27+style*.35),.30,rear+.033);
      exhaust.rotation.z=side*.08;
      mesh(frame,new THREE.CircleGeometry(.055,16),black,exhaust.position.x,.30,rear+.025);
      for(let k=0;k<3;k++)box(frame,carbon,side*W*.78,.28+k*.035,front+.115,.17,.016,.18);

      box(frame,carbon,side*W*.9,.25,0,.11,.13,2.23);
      box(frame,carbon,side*W*.52,.48,front+.025,.31,.20,.05);
      box(frame,carbon,side*W*.57,design.wing-.18,rear-.35,.055,.37,.16);
      box(frame,carbon,side*W*.96,design.wing,rear-.32,.055,.22,.53);
      box(frame,paint,side*W*.86,.96,c-.43,.23,.13,.25);
      // Fender lip and exposed dark wheel opening around each axle.
      for(const z of [-F,R]){
        const g=new THREE.TorusGeometry(arch,.022,6,24,Math.PI);
        const lip=mesh(frame,g,carbon,side*W*.965,r,z);lip.rotation.y=Math.PI/2;
      }
      for(let i=0;i<4;i++)box(frame,carbon,side*(W*.33+i*.045),.748,front+.83,.037,.018,.43);
    }
    box(frame,paint,0,design.wing,rear-.31,W*(1.82+style*.20),.052,.30+style*.26).rotation.x=-.08;
    box(frame,carbon,0,design.wing-.04,rear-.31,W*1.85,.032,.35+style*.25);
    if(style>.55){
      for(const side of [-1,1])box(frame,accent,side*.24,hood+.09,front+.95,.06,.008,.35);
    }else if(nose>.72){
      box(frame,accent,0,hood+.075,front+.85,.14,.008,.34);
    }else{
      for(const side of [-1,1])box(frame,accent,side*.08,hood+.055,front+.80,.035,.008,.42);
    }
  }
  const wheelVisuals={};
  for(const [i,id] of ['FL','FR','RL','RR'].entries()){
    const front=i<2,side=i%2?1:-1,track=front?spec.frontTrack:spec.rearTrack,z=front?-F:R;
    const pivot=new THREE.Group(),roll=new THREE.Group(),w=design.formula?(front?.31:.39):.29;
    pivot.position.set(side*track/2,r,z);
    mesh(roll,new THREE.CylinderGeometry(r,r,w,28).rotateZ(Math.PI/2),black);
    mesh(roll,new THREE.CylinderGeometry(r*.65,r*.65,w+.02,24).rotateZ(Math.PI/2),rotor);
    const edge=side*(w/2+.012);
    mesh(roll,new THREE.TorusGeometry(r*.67,.018,6,28).rotateY(Math.PI/2),rim,edge,0,0);
    for(let j=0;j<5;j++)box(roll,rim,edge,0,0,.022,r*1.22,.034).rotation.x=j*Math.PI/5;
    batchRigid(roll);
    pivot.add(roll);car.add(pivot);wheelVisuals[id]={pivot,roll};
  }
  batchRigid(frame);
  return {car,body,wheelVisuals,title:design.title,design};
}
