import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCourse, practiceCourse } from './course.js';
import { buildSurface, splitTrack } from './detail.js';
import { createVehicle } from '../renderer/vehicle.js';

function practiceTrack(course) {
  const group = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshBasicMaterial({ color: 0x64985a }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -.02;
  group.add(grass);
  function strip(left, right, color, alternate) {
    const vertices = [], colors = [];
    for (let i = 0; i < course.points.length; i++) {
      const tint = new THREE.Color(alternate && i % 2 ? alternate : color);
      for (const k of [i, i + 1, i + 1, i, i + 1, i]) {
        const side = [left, left, right, left, right, right][(vertices.length / 3) % 6];
        const [x, , z] = course.points[k % course.points.length];
        const [px, , pz] = course.points[(k + course.points.length - 1) % course.points.length];
        const [nx, , nz] = course.points[(k + 1) % course.points.length];
        const a = Math.atan2(nx - px, pz - nz);
        vertices.push(x + Math.cos(a) * side, 0, z + Math.sin(a) * side);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  strip(-6, 6, 0x4b5056);
  strip(-6.75, -6, 0xffffff, 0xe44433);
  strip(6, 6.75, 0xffffff, 0xe44433);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, 1.3, .24),
    new THREE.MeshStandardMaterial({ color: 0xffffff }), 160);
  for (let i = 0; i < posts.count; i++) {
    const p = course.at(course.length * Math.floor(i / 2) / 80, i % 2 ? -8 : 8);
    posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, .65, p.z));
  }
  group.add(posts);
  return group;
}

export function practicePack() {
  const course = practiceCourse();
  const fleet = [0xe23423, 0x258ae9, 0xffc012, 0x169475].map((color, i) => {
    const { car, body, wheelVisuals } = createVehicle();
    car.traverse(o => {
      if (o.material?.color.getHex() === 0xdb2335) o.material.color.setHex(color);
    });
    return { car, body, wheelVisuals, title: 'GT3  /  0' + (i + 1) };
  });
  const track = practiceTrack(course);
  for (let i = 1; i <= 3; i++) track.children[i].userData.surface = i === 1 ? 'road' : 'kerb';
  const sample = buildSurface(track);
  return { title: 'Club Circuit', course, track, fleet, surface: (x, z) => sample(x, z) || 'grass' };
}

function importedVehicle(car) {
  const wheelVisuals = {};
  for (const name of ['FL', 'FR', 'RL', 'RR']) {
    const roll = car.getObjectByName(name);
    if (!roll) throw new Error('Missing wheel ' + name);
    const pivot = new THREE.Group();
    pivot.position.copy(roll.position);
    roll.position.set(0, 0, 0);
    pivot.add(roll);
    car.add(pivot);
    wheelVisuals[name] = { pivot, roll };
  }
  const body = car.getObjectByName('Body');
  if (!body) throw new Error('Missing vehicle body');
  const title = car.userData.name;
  return { car, body, wheelVisuals, title };
}

// The track stores four vertices per upright card. Reuse one quad for all
// cards in each batch and rotate its horizontal axis towards the camera.
export function prepareTrack(track) {
  const cards = [];
  track.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.map) m.map.anisotropy = 4;
    o.material = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, side: THREE.DoubleSide,
      alphaTest: m.alphaTest, transparent: m.transparent });
    if (o.userData.billboard) cards.push(o);
  });
  for (const o of cards) {
    const a = o.geometry.attributes.position;
    if (a.count % 4) throw new Error('Invalid tree geometry');
    const geo = new THREE.PlaneGeometry(1, 1);
    const batches = new Map();
    const mat = new THREE.Matrix4();
    for (let i = 0; i < a.count; i += 4) {
      mat.makeScale(a.getX(i + 1) - a.getX(i), a.getY(i + 2) - a.getY(i), 1);
      mat.setPosition((a.getX(i) + a.getX(i + 1)) / 2, (a.getY(i) + a.getY(i + 2)) / 2, a.getZ(i));
      const id = Math.floor(mat.elements[12] / 360) * 65536 + Math.floor(mat.elements[14] / 360);
      if (!batches.has(id)) batches.set(id, []);
      batches.get(id).push(mat.clone());
    }
    o.material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
        vec3 center = instanceMatrix[3].xyz;
        vec2 delta = cameraPosition.xz - center.xz;
        vec2 right = normalize(vec2(delta.y, -delta.x) + vec2(0.00001, 0.0));
        vec3 vertex = center + vec3(right.x,0.,right.y) * transformed.x * instanceMatrix[0].x;
        vertex.y += transformed.y * instanceMatrix[1].y;
        vec4 mvPosition = modelViewMatrix * vec4(vertex,1.);
        gl_Position = projectionMatrix * mvPosition;
      `);
    };
    for (const batch of batches.values()) {
      const planes = new THREE.InstancedMesh(geo, o.material, batch.length);
      batch.forEach((matrix, i) => planes.setMatrixAt(i, matrix));
      o.parent.add(planes);
    }
    o.removeFromParent();
    o.geometry.dispose();
  }
}

export async function localPack(files) {
  if (files.length < 2 || files.length > 5) throw new Error('เลือกไฟล์สนาม 1 ไฟล์และรถ 1–4 ไฟล์');
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:')) throw new Error('Only embedded textures are supported');
    return url;
  });
  const loader = new GLTFLoader(manager);
  const fleet = [];
  let track;
  for (const file of files) {
    const { scene } = await loader.parseAsync(await file.arrayBuffer(), '');
    if (scene.userData.kind === 'track' && !track) track = scene;
    else if (scene.userData.kind === 'vehicle') fleet.push(importedVehicle(scene));
    else throw new Error('รูปแบบไฟล์ไม่ตรงกับชุดสนามและรถ GT3');
  }
  if (!track || !fleet.length) throw new Error('เลือกทั้งสนามและรถ');
  const course = createCourse(track.userData.route);
  const surface = buildSurface(track);
  prepareTrack(track);
  splitTrack(track);
  return { course, track, fleet, surface, title: track.userData.name };
}
