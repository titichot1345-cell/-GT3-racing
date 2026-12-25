import * as THREE from 'three';

// Original illustrated cutouts: no volumetric scenery. Each card is one
// upright quad, anchored in world metres and turned about Y towards the camera.
function illustration(kind) {
  if (typeof document === 'undefined') {
    const t = new THREE.DataTexture(new Uint8Array([54,142,80,255]),1,1);
    t.needsUpdate=true; return t;
  }
  const c=document.createElement('canvas'); c.width=512;c.height=512;
  const g=c.getContext('2d');
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  const ellipse=(x,y,rx,ry,color)=>{
    g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
  };
  if(kind==='tree'){
    rect(230,275,52,237,'#79533b');rect(237,300,15,212,'#a8794e');
    for(const [x,y,rx,ry] of [[116,215,104,115],[391,214,109,117],[256,120,150,116],[257,261,182,113]])
      ellipse(x,y,rx,ry,'#174f3a');
    for(const [x,y,rx,ry] of [[116,194,91,93],[389,200,94,98],[250,112,138,100],[262,245,160,99]])
      ellipse(x,y,rx,ry,'#328454');
    ellipse(204,92,100,63,'#64b34e');ellipse(106,173,60,55,'#72bd53');
    ellipse(309,183,84,64,'#4eaa4e');ellipse(355,132,47,51,'#5ba94f');
    // Painted branch/leaf clusters on the cutout, not new 3D geometry.
    ellipse(157,208,39,26,'#4c9d48');ellipse(238,147,55,27,'#7fc05a');
    ellipse(345,244,48,29,'#267649');ellipse(218,299,60,29,'#2b7548');
    rect(250,392,6,120,'#b58b5f');
  } else if(kind==='garage'){
    rect(8,65,496,447,'#daddd6');rect(0,40,512,44,'#41596e');
    rect(16,87,480,45,'#345676');rect(37,145,438,78,'#4c8db1');
    for(let x=40;x<480;x+=82)rect(x,145,8,78,'#244759');
    rect(35,242,442,270,'#536c80');
    for(let y=249;y<512;y+=23)rect(35,y,442,4,'#354b60');
    rect(8,230,17,282,'#b8c7ca');rect(487,230,17,282,'#b8c7ca');
  } else if(kind==='stand'){
    rect(16,110,480,402,'#9baead');rect(0,32,512,60,'#f3ecdb');
    for(let y=120;y<475;y+=53){rect(27,y,458,42,'#3d78ae');
      for(let x=27;x<485;x+=26)rect(x,y,3,42,'#9abde0');}
    for(const x of [8,250,492])rect(x,85,12,427,'#ced6d2');
    rect(0,469,512,43,'#556a79');
    for(let x=21;x<485;x+=37)rect(x,478,23,3,'#d4e0dc');
  } else {
    rect(12,18,488,494,'#8299aa');rect(12,18,488,18,'#62798a');
    for(let y=57;y<490;y+=47)for(let x=29;x<480;x+=65)
      rect(x,y,42,27,'#bdd2d9');
  }
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
export function addSceneryCards(track,cards) {
  const materials=new Map(), batches=new Map();
  for(const c of cards){
    const key=c.kind+':'+Math.floor(c.x/180)+':'+Math.floor(c.z/180);
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(c);
  }
  for(const batch of batches.values()){
    const {kind}=batch[0];
    if(!materials.has(kind)){
      const material=new THREE.MeshBasicMaterial({name:'scenery-2d-'+kind,map:illustration(kind),
        alphaTest:.4,side:THREE.DoubleSide,fog:true});
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', `
          vec3 center=instanceMatrix[3].xyz;
          vec2 delta=cameraPosition.xz-center.xz;
          vec2 right=normalize(vec2(delta.y,-delta.x)+vec2(.00001,0.));
          vec3 vertex=center+vec3(right.x,0.,right.y)*transformed.x*instanceMatrix[0].x;
          vertex.y+=transformed.y*instanceMatrix[1].y;
          vec4 mvPosition=modelViewMatrix*vec4(vertex,1.);
          gl_Position=projectionMatrix*mvPosition;
        `);
      };
      materials.set(kind,material);
    }
    const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),materials.get(kind),batch.length);
    mesh.name='scenery-2d-'+kind; mesh.userData.scenery2D=true;
    const matrix=new THREE.Matrix4();
    let maxWidth=0;
    batch.forEach(({x,y,z,w,h},i)=>{
      matrix.makeScale(w,h,1);matrix.setPosition(x,y+h/2,z);
      mesh.setMatrixAt(i,matrix);maxWidth=Math.max(maxWidth,w);
      if(kind==='tree'){
        const shade=.78+.22*(Math.sin(x*.13+z*.17)*.5+.5);
        mesh.setColorAt(i,new THREE.Color(shade,shade,.94*shade));
      }
    });
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=maxWidth/2;
    track.add(mesh);
  }
}
export function addClubScenery(track,course){
  const cards=[];
  for(let d=16;d<course.length;d+=32)for(const sign of [-1,1]){
    const p=course.at(d,sign*(course.wallOffset+12+(d%37)));
    cards.push({kind:'tree',x:p.x,y:-.02,z:p.z,w:6,h:7});
  }
  addSceneryCards(track,cards);
}
