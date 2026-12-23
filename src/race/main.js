import { STEP, CAR } from '../physics/engine.js';
import { createRace } from './race.js';
import { localPack, practicePack } from './assets.js';
import { createView } from './view.js';
import { controls } from './controls.js';

const el = id => document.getElementById(id);
const input = controls();
let embedded = window.GT3_MODELS, dirty = true;
function fmt(seconds) {
  const ticks = Math.round(seconds * 100);
  return Math.floor(ticks / 6000) + ':' + ((ticks % 6000) / 100).toFixed(2).padStart(5, '0');
}
const titles = { 'Porsche-2024': 'Porsche 992 GT3 R • 2024', 'AMG-GT3': 'Mercedes-AMG GT3',
  'Porsche-992': 'Porsche 992 GT3 R', 'Formula-2020': 'Mercedes F1 • 2020' };
let pack, models, race, view, paintMap, selected = 0, assist = true, far = false;
let mode = 'loading', countdown = 0, last = 0, accumulator = 0;

function minimap(course) {
  const map = el('map'), ctx = map.getContext('2d');
  const xs = course.points.map(p => p[0]), zs = course.points.map(p => p[2]);
  const x = Math.min(...xs), z = Math.min(...zs);
  const scale = Math.min(262 / (Math.max(...xs) - x), 282 / (Math.max(...zs) - z));
  const point = (px, pz) => [19 + (px - x) * scale, 19 + (pz - z) * scale];
  const track = new Path2D();
  for (const [px, , pz] of course.points) track.lineTo(...point(px, pz));
  track.closePath();
  return () => {
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#081322c0';
    ctx.stroke(track);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'white';
    ctx.stroke(track);
    for (let i = race.cars.length - 1; i >= 0; i--) {
      const p = course.at(race.cars[i].distance);
      ctx.beginPath();
      ctx.arc(...point(p.x, p.z), i ? 8 : 12, 0, 2 * Math.PI);
      ctx.fillStyle = i ? '#ff6945' : '#dcff40';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#071324';
      ctx.stroke();
    }
  };
}

function selectCar(change) {
  dirty = true;
  selected = (selected + change + pack.fleet.length) % pack.fleet.length;
  models = pack.fleet.slice(selected).concat(pack.fleet.slice(0, selected));
  race = createRace(pack.course, models.length);
  race.session.assist = assist;
  el('counter').textContent = 'CAR  0' + (selected + 1) + ' / 0' + models.length;
  el('model').textContent = titles[models[0].title] ?? models[0].title;
  el('assist').setAttribute('aria-pressed', String(assist));
}
function garage() {
  mode = 'garage';
  input.reset();
  el('overlay').hidden = el('hud').hidden = el('loading').hidden = true;
  el('garage').hidden = false;
  selectCar(0);
}
async function load(files) {
  el('loading').hidden = false;
  try {
    const next = files ? await localPack(files) : practicePack();
    view?.dispose();
    pack = next;
    view = createView(el('world'), pack);
    paintMap = minimap(pack.course);
    selected = 0;
    el('name').textContent = pack.title === 'Spa-1992-Mobile' ? 'Spa-Francorchamps' : pack.title;
    el('details').textContent = (pack.title === 'Spa-1992-Mobile' ? '1992  •  ' : '') +
      (pack.course.length / 1000).toFixed(2) + ' กม.  /  ' + pack.fleet.length + ' คัน';
    el('prev').hidden = el('next').hidden = pack.fleet.length < 2;
    garage();
  } catch (error) {
    if (view) {
      el('loading').hidden = true;
      el('details').textContent = 'เปิดไฟล์ไม่ได้ • ' + error.message;
    } else {
      el('loading').textContent = 'เปิดเกมไม่ได้ กรุณาใช้เบราว์เซอร์ที่รองรับ WebGL 2 • ' + error.message;
    }
  }
}
function start() {
  selectCar(0);
  el('garage').hidden = el('overlay').hidden = true;
  el('hud').hidden = false;
  countdown = 3;
  accumulator = 0;
  last = performance.now();
  mode = 'driving';
}
function pause(finish = false) {
  if (mode !== 'driving') return;
  mode = finish ? 'finished' : 'paused';
  input.reset();
  el('overlay').hidden = false;
  el('resume').hidden = finish;
  el('result').textContent = finish ? 'อันดับ ' + race.session.position + ' / ' + models.length : 'หยุดชั่วคราว';
  el('summary').textContent = finish ? 'เวลารวม  ' + fmt(race.player.finish) :
    'ใช้ลูกศรหรือ WASD ขับรถ • C เปลี่ยนกล้อง • R คืนรถ • H เปิดหรือปิดตัวช่วย';
}
function resume() {
  if (mode !== 'paused') return;
  last = performance.now();
  mode = 'driving';
  el('overlay').hidden = true;
}
function hud() {
  const s = race.physics.state;
  el('speed').textContent = Math.round(s.speed * 3.6);
  el('gear').textContent = s.gear;
  el('rev').style.transform = 'scaleX(' + Math.min(1, s.rpm / CAR.redlineRPM) + ')';
  el('progress').value = Math.max(0, race.player.distance / pack.course.length);
  el('rank').textContent = 'P' + race.session.position + ' / ' + models.length;
  el('clock').textContent = fmt(race.session.time);
  el('notice').textContent = countdown > 0 ? Math.ceil(countdown) : race.session.time < .85 ? 'GO' :
    race.session.flash ? 'ชน' : s.longitudinalSpeed < -2 ? 'กดคืนรถ' : '';
  paintMap();
}
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(.16, elapsed);
  last = now;
  if (mode === 'garage' && dirty) {
    view.draw(race, models, true, far);
    dirty = false;
  }
  if (mode === 'driving') {
    if (countdown > 0) countdown -= elapsed;
    else {
      accumulator += dt;
      const command = input.read();
      while (accumulator >= STEP) {
        race.tick(command);
        accumulator -= STEP;
      }
    }
    view.draw(race, models, false, far);
    hud();
    if (race.player.finish !== null) pause(true);
  }
  requestAnimationFrame(frame);
}
el('files').onchange = async e => {
  const files = [...e.target.files];
  if (files.length) await load(files);
  e.target.value = '';
};
el('next').onclick = () => selectCar(1);
el('prev').onclick = () => selectCar(-1);
el('start').onclick = el('retry').onclick = start;
el('pause').onclick = () => pause();
el('resume').onclick = resume;
el('exit').onclick = garage;
el('view').onclick = () => { far = !far; };
el('recover').onclick = () => race.recover();
el('assist').onclick = () => {
  race.session.assist = assist = !assist;
  race.player.lane = race.player.offset;
  el('assist').setAttribute('aria-pressed', String(assist));
};
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Escape') return mode === 'paused' ? resume() : pause();
  if (mode !== 'driving') return;
  const button = { KeyC: 'view', KeyR: 'recover', KeyH: 'assist' }[e.code];
  if (button) el(button).click();
});
addEventListener('blur', () => { input.reset(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => { dirty = true; });
if (embedded) {
  el('import').hidden = true;
  const files = embedded.map(str => ({
    arrayBuffer() {
      const binary = atob(str);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    }
  }));
  load(files);
  embedded = null;
  delete window.GT3_MODELS;
} else load();
requestAnimationFrame(frame);
