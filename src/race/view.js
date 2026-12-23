import * as THREE from 'three';
import { carLevels, textureManager } from './detail.js';

function addStripe(scene, course) {
  const p = course.at(0);
  const blocks = new THREE.InstancedMesh(new THREE.PlaneGeometry(p.width / 12, .46),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 48);
  for (let i = 0; i < 48; i++) {
    const row = Math.floor(i / 24);
    blocks.setMatrixAt(i, new THREE.Matrix4().makeRotationX(-Math.PI / 2)
      .setPosition((i % 24 - 11.5) * p.width / 12, .04, (row - .5) * .46));
    blocks.setColorAt(i, new THREE.Color((i + row) % 2 ? 0xffffff : 0x171717));
  }
  blocks.position.set(p.x, p.y, p.z);
  blocks.rotation.set(p.pitch, -p.heading, p.roll, 'YXZ');
  scene.add(blocks);
}

function shadowMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 24, 64, 64, 64);
  gradient.addColorStop(0, '#04070bd9');
  gradient.addColorStop(1, '#04070b00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createView(canvas, pack) {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
  const screen = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5);
  screen.position.z = 1;
  let quality, scale, targetBuffer;
  const camera = new THREE.PerspectiveCamera(57, 1, .18, 1400);
  const scene = new THREE.Scene();
  const sky = document.createElement('canvas');
  sky.width = 2;
  sky.height = 256;
  const ctx = sky.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#679dce');
  gradient.addColorStop(.55, '#e2ecf4');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(sky);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.FogExp2(0xe2ecf4, .00255);
  scene.add(pack.track, new THREE.HemisphereLight(0xfffaff, 0xc7ced9, 2.1));
  const sun = new THREE.DirectionalLight(0xffefdb, 2.5);
  sun.position.set(-10, 17, 6);
  scene.add(sun);
  addStripe(scene, pack.course);
  const shadow = shadowMap();
  for (const model of pack.fleet) {
    const { car } = model;
    model.levels = carLevels(car);
    scene.add(car, ...model.levels);
    if (car.userData.kind === 'vehicle') {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 6.85),
        new THREE.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = .04;
      model.pad = pad;
      scene.add(pad);
    }
  }
  const textures = textureManager(scene);
  function resize() {
    camera.far = scale < .75 ? 410 : quality.horizon;
    scene.fog.density = 2.28 / camera.far;
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < .8 ? 70 : 56;
    camera.updateProjectionMatrix();
    const ratio = scale * Math.min(devicePixelRatio, mobile ? 1.65 : 1.85,
      Math.sqrt((mobile ? 1500000 : 2150000) / (innerWidth * innerHeight)));
    renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
    targetBuffer?.dispose();
    targetBuffer = null;
    if (quality.samples && scale >= .75) {
      targetBuffer = new THREE.WebGLRenderTarget(canvas.width, canvas.height, {
        samples: Math.min(quality.samples, renderer.capabilities.maxSamples),
        colorSpace: THREE.SRGBColorSpace
      });
      quad.material.map = targetBuffer.texture;
    }
  }
  function configure(config) {
    quality = config;

    textures(config.texture);
    scale = config.scale;
    resize();
  }
  addEventListener('resize', resize);
  const target = new THREE.Vector3();
  function draw(race, models, garage, far) {
    const state = race.physics.state;
    const leader = race.player;
    // Also hide leftover meshes if a solo run follows a full starting grid.
    for (let i = race.cars.length; i < models.length; i++) {
      const { car, levels, pad } = models[i];
      car.visible = false;
      for (const mesh of levels) mesh.visible = false;
      if (pad) pad.visible = false;
    }
    race.cars.forEach((driver, i) => {
      const { car, body, wheelVisuals, levels, pad } = models[i];
      const distance = Math.abs(driver.distance - leader.distance);
      const visible = !i || (!garage && distance < 245);
      const d = distance / (scale < .75 ? .67 : quality.lod);
      const tier = d < (scale < .75 ? 7 : 12) ? -1 : d < 30 ? 0 : d < 80 ? 1 : d < 150 ? 2 : 3;
      car.visible = visible && tier < 0;
      levels.forEach((mesh, k) => { mesh.visible = visible && tier === k; });
      if (pad) pad.visible = visible && d < 92;
      if (!visible) return;
      const p = pack.course.at(driver.distance, driver.offset);
      car.position.set(i ? p.x : state.x, p.y + .025, i ? p.z : state.z);
      car.rotation.set(p.pitch, -(i ? p.heading : state.heading), p.roll, 'YXZ');
      if (pad?.visible) {
        pad.position.copy(car.position);
        pad.position.y += .042;
        pad.quaternion.copy(car.quaternion);
        pad.rotateX(-Math.PI / 2);
      }
      if (tier >= 0) {
        levels[tier].position.copy(car.position);
        levels[tier].quaternion.copy(car.quaternion);
        return;
      }
      if (!i) body.rotation.set(state.suspension.pitch, 0, state.suspension.roll);
      for (const wheel of state.wheels) {
        const { pivot, roll } = wheelVisuals[wheel.id];
        pivot.rotation.y = i ? 0 : -wheel.steerAngle;
        roll.rotation.x = i ? -driver.spin : -wheel.angle;
      }
    });
    const car = models[0].car;
    const portrait = camera.aspect < .8;
    if (garage) {
      const zoom = portrait ? Math.max(.96, .63 / camera.aspect) : Math.max(.78, .69 / camera.aspect);
      camera.position.set(4.3, 1.9, -5.8).multiplyScalar(zoom);
      target.set(0, portrait ? .52 : .6, 0);
    } else {
      camera.position.set(0, far ? 4 : 2.35, far ? 9.6 : 6.9);
      target.set(0, far ? .1 : .66, -4);
    }
    camera.position.applyQuaternion(car.quaternion).add(car.position);
    target.applyQuaternion(car.quaternion).add(car.position);
    camera.lookAt(target);
    renderer.info.reset();
    renderer.setRenderTarget(targetBuffer);
    renderer.render(scene, camera);
    if (targetBuffer) {
      renderer.setRenderTarget(null);
      renderer.render(quad, screen);
    }
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      textures: renderer.info.memory.textures, width: canvas.width, height: canvas.height };
  }
  function dispose() {
    removeEventListener('resize', resize);
    scene.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    scene.background.dispose();
    targetBuffer?.dispose();
    quad.geometry.dispose();
    quad.material.dispose();
    renderer.dispose();
  }
  return { draw, dispose, configure, rescale(value) { scale = value; resize(); } };
}
