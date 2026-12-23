import * as THREE from 'three';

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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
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
  for (const { car } of pack.fleet) {
    scene.add(car);
    if (car.userData.kind === 'vehicle') {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 6.85),
        new THREE.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = .04;
      car.add(pad);
    }
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < .8 ? 70 : 56;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.4 : 1.6, Math.sqrt((mobile ? 980000 : 1850000) / (innerWidth * innerHeight))));
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  addEventListener('resize', resize);
  const target = new THREE.Vector3();
  function draw(race, models, garage, far) {
    const state = race.physics.state;
    const leader = race.player;
    race.cars.forEach((driver, i) => {
      const { car, body, wheelVisuals } = models[i];
      car.visible = !i || (!garage && Math.abs(driver.distance - leader.distance) < 245);
      if (!car.visible) return;
      const p = pack.course.at(driver.distance, driver.offset);
      car.position.set(i ? p.x : state.x, p.y + .025, i ? p.z : state.z);
      car.rotation.set(p.pitch, -(i ? p.heading : state.heading), p.roll, 'YXZ');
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
    renderer.render(scene, camera);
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
    renderer.dispose();
  }
  return { draw, dispose };
}
