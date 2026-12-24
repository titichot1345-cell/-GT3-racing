import { Vector3 } from 'three';
import { surfaceKind } from './detail.js?v=2d-r1';

// Project existing contact geometry: no invented road widths, coordinates or
// alterations to the collision solver. Imported assets retain their physics.
const colors={road:0x49546d,kerb:0xe44433,gravel:0xc2a77d,'wall-cap':0x34475d};
export function projectTrack(track,course) {
  const plan={ribbons:[],triangles:[],objects:[],lake:[],background:'#83bd52'};
  track.updateMatrixWorld(true);
  track.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh) return;
    const material=mesh.material, name=mesh.userData.surface||material.name;
    const kind=mesh.userData.planKind||surfaceKind(name);
    const wall=/grdrl|guardrail|barrier|twall|objwall|pitwall|fence|armco|bldnbbldnb/i.test(material.name);
    if(!colors[kind]&&!wall)return;
    const {position}=mesh.geometry.attributes, index=mesh.geometry.index;
    const v=i=>new Vector3().fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
    const grouped=new Map();
    const emit=(name,color,points)=>{
      const key=name+'/'+color;
      if(!grouped.has(key))grouped.set(key,{name,color,vertices:[]});
      grouped.get(key).vertices.push(...points.flatMap(p=>[p.x,p.z]));
    };
    for(let i=0;i<(index?.count??position.count);i+=3){
      const [a,b,c]=[v(i),v(i+1),v(i+2)];
      const area=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
      // Vertical wall faces become narrow 2D caps along their existing footprint.
      if(wall&&Math.abs(area)<1e-5){
        const edges=[[a,b],[a,c],[b,c]].map(([p,q])=>({p,q,len:Math.hypot(q.x-p.x,q.z-p.z)})).sort((x,y)=>y.len-x.len);
        const {p,q,len}=edges[0];
        if(len<.1||len>250)continue;
        const dx=-(q.z-p.z)/len*.18,dz=(q.x-p.x)/len*.18;
        const A={x:p.x+dx,z:p.z+dz},B={x:q.x+dx,z:q.z+dz},C={x:q.x-dx,z:q.z-dz},D={x:p.x-dx,z:p.z-dz};
        emit('wall-cap',colors['wall-cap'],[A,B,C,A,C,D]);
      } else if(Math.abs(area)>=1e-5){
        const layer=wall?'wall-cap':kind;
        const color=layer==='kerb'&&Math.floor(i/6)%2?0xffffff:colors[layer];
        emit(layer,color,[a,b,c]);
      }
    }
    for(const item of grouped.values())plan.triangles.push({...item,vertices:new Float32Array(item.vertices)});
  });
  if(!plan.triangles.some(x=>x.name==='road'))throw new Error('ไม่พบพื้นผิวถนนสำหรับแผนสนาม 2D');
  // Original illustrated roadside trees are drawn before road polygons.
  for(let d=18;d<course.length;d+=44)for(const side of [-1,1]){
    const p=course.at(d,side*(course.at(d).width+18));
    plan.objects.push({name:'leaf',x:p.x,z:p.z,w:3.2,h:3.2,heading:p.heading});
  }
  return plan;
}
