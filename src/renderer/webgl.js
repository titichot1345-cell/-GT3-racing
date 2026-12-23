import * as THREE from 'three';
import { CAR, WHEEL_LAYOUT } from '../physics/engine.js';

export function createRenderer(canvas) {
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) throw new Error('WebGL 2 required');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x17202a);
  scene.fog = new THREE.Fog(0x17202a, 100, 240);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
  const grid = new THREE.GridHelper(400, 80, 0x596572, 0x35424d);
  scene.add(grid);
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(-6, 10, 4);
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0x444444, 2));
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xd02030 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17222e });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x171717 });
  function box(w, h, d, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    car.add(mesh);
  }
  box(1.9, 0.55, 4.5, 0, 0.59, 0, paint);
  box(1.35, 0.45, 1.8, 0, 1.06, 0.1, dark);
  box(2.0, 0.12, 0.48, 0, 1.12, 1.95, dark);
  const wheelVisuals = {};
  const rim = new THREE.MeshStandardMaterial({ color: 0x858f99 });
  for (const w of WHEEL_LAYOUT) {
    const pivot = new THREE.Group();
    pivot.position.set(w.lateral, CAR.wheelRadius, -w.longitudinal);
    const roll = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(CAR.wheelRadius, CAR.wheelRadius, 0.28, 16), rubber);
    wheel.rotation.z = Math.PI / 2;
    const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(.20, .20, .294, 12), rim);
    rimMesh.rotation.z = Math.PI / 2;
    roll.add(wheel, rimMesh);
    // A small rim mark makes independently rotating wheels visible.
    for (const side of [-1, 1]) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(.008, .14, .035), dark);
      mark.position.set(side * .15, .08, 0);
      roll.add(mark);
    }
    pivot.add(roll); car.add(pivot);
    wheelVisuals[w.id] = { pivot, roll };
  }
  scene.add(car);
  let width = 0, height = 0;
  return { draw(state) {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (w !== width || h !== height) {
      width = w; height = h; renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    car.position.set(state.x, 0, state.z);
    car.rotation.y = -state.heading;
    for (const wheel of state.wheels) {
      const visual = wheelVisuals[wheel.id];
      visual.pivot.rotation.y = -wheel.steerAngle;
      visual.roll.rotation.x = -wheel.angle;
    }
    grid.position.set(Math.floor(state.x / 5) * 5, 0, Math.floor(state.z / 5) * 5);
    camera.position.set(state.x - Math.sin(state.heading) * 8, 4.5, state.z + Math.cos(state.heading) * 8);
    camera.lookAt(state.x + Math.sin(state.heading) * 4, 0.9, state.z - Math.cos(state.heading) * 4);
    renderer.render(scene, camera);
  } };
}
