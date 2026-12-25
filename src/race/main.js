import { createView, cameraModes } from './view.js?v=hybrid-r2';
import { createPlanView, planModes } from './plan-view.js?v=hybrid-r2';
import { capture } from './diagnostics.js?v=hybrid-r3';
import { installEmbedded, importBanks } from '../audio/import-banks.js';
import { showSpecs } from './specs.js';
import { COMPOUNDS } from '../physics/stint.js';
import { STEP } from '../physics/engine.js';
import { createRace } from './race.js?v=hybrid-r3';
import { lapCount } from './timing.js?v=hybrid-r3';
import { localPack, practicePack, cloneRaceModel } from './assets.js?v=hybrid-r4';
import { soundFrame, profile } from '../audio/telemetry.js?v=hybrid-r2';
import { onboardPreview, previewLength, formulaPreview, formulaPreviewLength } from '../audio/onboard.js';
import { createSound } from '../audio/output.js';
import { createMonitor } from './performance.js';
import { settings } from './settings.js?v=hybrid-r3';
import { controls } from './controls.js?v=hybrid-r3';
import { prepareGrid, gridMode, raceClass } from './grid.js';
import { difficultyLevel } from './ai.js';
import { eventMode, qualifyGrid, createChampionship, scoreRound, championshipStandings, nextRound } from './events.js?v=hybrid-r3';
import { mappedCircuits } from './mapped-data.js';

const el = id => document.getElementById(id);
const input = controls();
let embedded = window.GT3_MODELS, dirty = true;
function fmt(seconds) {
  const ticks = Math.round(seconds * 100);
  return Math.floor(ticks / 6000) + ':' + ((ticks % 6000) / 100).toFixed(2).padStart(5, '0');
}
const titles = { 'Porsche-2024': 'Porsche 992 GT3 R • 2024', 'AMG-GT3': 'Mercedes-AMG GT3',
  'Porsche-992': 'Porsche 992 GT3 R', 'Formula-2020': 'Mercedes F1 • 2020' };
let pack, models, race, view, paintMap, selected = 0, assist = true, cameraMode = 0, sourceFiles, currentCircuit = 'albert';
let cameraNoticeUntil=0, lastHud=0;
let compatibility2D = new URLSearchParams(location.search).get('render')==='2d';
let mode = 'loading', countdown = 0, last = 0, accumulator = 0;

const sound = createSound(text => { el('audioStatus').textContent = text; });
const hasRecording = () => sound.hasBank(profile(models[0].title));
const bankCounts = new Map();
const initialBankStatus = installEmbedded(window, sound, bankCounts);
const monitor = createMonitor(matchMedia('(pointer: coarse)').matches);
const options = settings(changed => {
  race?.physics.configure({abs:options.abs,tc:options.tc});
  if (view && changed) {
    view.configure(monitor.configure(options.quality), sceneLight());
    setupLabel();
    dirty = true;
  }
}, sound);
const sceneLight = () => ((mode === 'garage' || mode === 'loading' ? options.weather : race?.physics.state.stint?.weather) === 'wet' ? 'overcast' : options.light);
const compoundName = c => c === 'wet' ? 'ยางฝน' : 'สลิค';
function setupLabel() {
  el('stintSetup').textContent = (options.weather === 'wet' ? 'พื้นเปียก' : 'พื้นแห้ง') + ' · ' +
    compoundName(options.compound === 'auto' ? (options.weather === 'wet' ? 'wet' : 'slick') : options.compound) +
    ' · ' + ({auto:'น้ำมันตามระยะ',light:'12 L',full:'เต็มถัง'}[options.fuel]);
}
function lockSetup(locked) {
  el('stintOptions').disabled = locked;
  el('stintHelp').textContent = locked ? 'กลับไปเลือกรถเพื่อเปลี่ยนการตั้งค่าก่อนเริ่มแข่ง' : 'เลือกก่อนเริ่มแข่ง • ไม่บังคับเข้าพิต';
}
let preview, solo = false, chosenLaps = 1, chosenGrid = 'class', difficulty='normal', chosenEvent='sprint';
let activeEvent='sprint', qualifying=null, series=null;
try { difficulty=difficultyLevel(localStorage.getItem('gt3-difficulty')); } catch {}
el('difficulty').value=difficulty;
el('difficulty').onchange=()=>{
  difficulty=difficultyLevel(el('difficulty').value);
  try { localStorage.setItem('gt3-difficulty',difficulty); } catch {}
};
el('eventMode').onchange=()=>{chosenEvent=eventMode(el('eventMode').value);el('garageMode').textContent={sprint:'QUICK RACE',qualifying:'QUALIFYING',championship:'CHAMPIONSHIP'}[chosenEvent];};

try { chosenGrid = gridMode(localStorage.getItem('gt3-grid')); } catch { /* optional */ }
el('classGrid').value = chosenGrid;
el('classGrid').onchange = () => {
  chosenGrid = gridMode(el('classGrid').value);
  try { localStorage.setItem('gt3-grid', chosenGrid); } catch { /* optional */ }
  if (pack && mode === 'garage') selectCar(0);
};
try { chosenLaps = lapCount(Number(localStorage.getItem('gt3-laps'))); } catch { /* optional */ }
el('laps').value = chosenLaps;
el('laps').onchange = () => {
  chosenLaps = lapCount(Number(el('laps').value));
  try { localStorage.setItem('gt3-laps', chosenLaps); } catch { /* optional */ }
};
const lapStr = value => value === null ? '—' : fmt(value);

function resultTables() {
  const rows = el('classification'), history = el('lapHistory');
  rows.replaceChildren();
  history.replaceChildren();
  function row(container, columns, highlighted) {
    const tr = container.insertRow();
    tr.classList.toggle('highlighted', highlighted);
    columns.forEach(text => { tr.insertCell().textContent = text; });
  }
  race.standings().forEach((driver, place) => {
    const model = models[race.cars.indexOf(driver)];
    const label = (titles[model.title] ?? model.title) + ' #' + (race.cars.indexOf(driver)+1);
    row(rows, [(place + 1) + '. ' + label + (driver === race.player ? ' (คุณ)' : ''),
      driver.timing.laps.length + '/' + race.session.totalLaps,
      driver.finish === null ? 'ยังแข่งอยู่' : fmt(driver.finish)], driver === race.player);
  });
  const { best, laps } = race.player.timing;
  laps.forEach((lap, index) => row(history, [String(index + 1), ...lap.sectors.map(fmt),
    fmt(lap.time)+(lap.invalid?' • INVALID':'')], !lap.invalid&&lap.time === best));
}
function stopPreview() {
  if (!preview) return;
  clearInterval(preview);
  preview = null;
  sound.stop();
  el('listen').setAttribute('aria-pressed', 'false');
  el('listen').querySelector('span').textContent = 'ลองเสียง';
  el('listening').hidden = true;
}
el('listen').onclick = () => {
  if (preview) return stopPreview();
  const recorded = hasRecording();
  const formula = profile(models[0].title) === 'hybrid';
  const makePreview = formula ? formulaPreview : onboardPreview;
  const duration = formula ? formulaPreviewLength : previewLength;
  const demo = createRace(pack.course, 1, models);
  const label = { v8: 'V8', flat6: 'FLAT 6', hybrid: 'V6 TURBO' }[profile(models[0].title)];
  el('listen').setAttribute('aria-pressed', 'true');
  el('listen').querySelector('span').textContent = 'หยุดเสียง';
  el('listening').textContent = label;
  el('listening').hidden = false;
  sound.update(recorded ? makePreview(0, options.mix) : soundFrame(demo, pack, models, options.mix));
  sound.start(true);
  const origin = performance.now();
  preview = setInterval(() => {
    const t = (performance.now() - origin) / 1000;
    if (recorded) {
      if (t >= duration) return stopPreview();
      const frame = makePreview(t, options.mix);
      const { sourceRPM, pit, gear, load } = frame.voices[0];
      el('listening').textContent = (pit ? 'พิต' : 'G' + gear + (load >= 0.5 ? ' • เร่ง' : ' • ผ่อน')) +
        '   /   ' + sourceRPM + ' RPM';
      sound.update(frame);
      return;
    }
    if (t >= 9) return stopPreview();
    while (demo.session.time < t) {
      const s = demo.session.time;
      demo.tick({ steer: 0, throttle: Number(s > .77 && s < 7.1), brake: Number(s > 7.35) });
    }
    const state = demo.physics.state;
    el('listening').textContent = label + '   /   ' + Math.round(state.rpm) + ' RPM   /   G' + state.gear;
    sound.update(soundFrame(demo, pack, models, options.mix));
  }, 1000 / 60);
};

function minimap(course) {
  const map = el('map'), ctx = map.getContext('2d');
  const xs = course.points.map(p => p[0]), zs = course.points.map(p => p[2]);
  const x = Math.min(...xs), z = Math.min(...zs);
  const scale = Math.min(262 / (Math.max(...xs) - x), 282 / (Math.max(...zs) - z));
  const point = (px, pz) => [19 + (px - x) * scale, 19 + (pz - z) * scale];
  // The garage and HUD share the active circuit projection.
  const w = (Math.max(...xs)-x)*scale, h = (Math.max(...zs)-z)*scale;
  el('routeDiagram').setAttribute('viewBox', '0 0 '+(w+38)+' '+(h+38));
  const line = 'M'+course.points.map(([px,,pz])=>point(px,pz).join(',')).join('L')+'Z';
  for(const id of ['routeBase','routeLine']) el(id).setAttribute('d',line);
  const [cx,cy] = point(xs[0],zs[0]);
  el('routeOrigin').setAttribute('cx',cx);
  el('routeOrigin').setAttribute('cy',cy);
  el('routeOrigin').setAttribute('r',8);
  const track = new Path2D();
  for (const [px, , pz] of course.points) track.lineTo(...point(px, pz));
  track.closePath();
  // Rasterize the route once per course. Only the car markers move.
  const route = document.createElement('canvas');
  route.width = map.width;
  route.height = map.height;
  const base = route.getContext('2d');
  base.lineJoin = 'round';
  base.lineWidth = 14;
  base.strokeStyle = '#081322c0';
  base.stroke(track);
  base.lineWidth = 6;
  base.strokeStyle = 'white';
  base.stroke(track);
  return () => {
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.drawImage(route, 0, 0);
    for (let i = race.cars.length - 1; i >= 0; i--) {
      const p = course.at(race.cars[i].distance, race.cars[i].offset);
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

function updateRecordingIndicator() {
  const count = 'CAR  ' + String(selected+1).padStart(2,'0') + ' / ' + String(pack.fleet.length).padStart(2,'0');
  el('counter').textContent = hasRecording() ? count + '   •   ONBOARD' : count;
}
function selectCar(change, single = false) {
  stopPreview();
  dirty = true;
  selected = (selected + change + pack.fleet.length) % pack.fleet.length;
  models = pack.grid.lineup(selected, chosenGrid);
  el('classGrid').querySelector('[value=class]').textContent = raceClass(models[0].title) + ' · คลาสเดียวกัน';
  el('classGrid').querySelector('[value=mixed]').textContent = 'รวมคลาส · ' + Math.min(pack.fleet.length,4) + ' คัน';
  race = createRace(pack.course, single ? 1 : models.length, models, single ? 1 : chosenLaps);
  race.session.assist = assist;
  setupLabel();
  race.physics.configure({abs:options.abs,tc:options.tc});
  updateRecordingIndicator();
  el('model').textContent = titles[models[0].title] ?? models[0].design?.label ?? models[0].title;
  el('assist').setAttribute('aria-pressed', String(assist));
  const car = race.physics.car;
  el('specs').hidden = !car.curve;
  if (car.curve) el('specs').textContent = car.engine + '  ·  ' + car.powerKW + ' kW  ·  ' +
    car.mass.toLocaleString('en-US') + ' kg  ·  ' + car.ratios.length + ' เกียร์';
}
function garage() {
  mode = 'garage';
  lockSetup(false);
  view.configure(monitor.configure(options.quality), sceneLight());
  input.reset();
  el('overlay').hidden = el('hud').hidden = el('loading').hidden = true;
  el('garage').hidden = false;
  selectCar(0);
}
async function load(files, circuit = files ? 'imported' : 'albert', keepSelection=null) {
  if(mode==='loading'&&pack) return;
  const priorMode=mode;
  mode='loading';
  el('garage').hidden=true;
  stopPreview();
  const began = performance.now();
  el('loading').hidden = false;
  el('loadingText').textContent='กำลังโหลดสนามและรถ…';
  el('compatibility').hidden=true;
  try {
    if(!compatibility2D&&!el('world').getContext('webgl2',{antialias:false,powerPreference:'high-performance'}))
      throw new Error('ต้องใช้ WebGL 2 สำหรับสนามและรถ 3D • โปรดเปิดการเร่งกราฟิกหรือใช้เบราว์เซอร์ที่รองรับ');
    const next = files ? await localPack(files,circuit) : practicePack(circuit);
    view?.dispose();
    view=null;
    pack = next;
    pack.grid = prepareGrid(pack.fleet, cloneRaceModel);
    pack.renderFleet = pack.grid.renderFleet;
    sourceFiles=files;
    currentCircuit=circuit==='imported'&&!next.importedAvailable?'albert':circuit;
    el('trackChoice').querySelector('[value="imported"]').hidden=!next.importedAvailable;
    el('trackChoice').value=currentCircuit;
    el('trackChoice').querySelector('[value="imported"]').textContent=next.importedAvailable&&currentCircuit==='imported'?next.title:'สนามจากไฟล์';
    el('world').hidden = compatibility2D;
    el('plan').hidden = !compatibility2D;
    cameraMode = 0;
    view = compatibility2D ? createPlanView(el('plan'),pack) : createView(el('world'),pack);
    view.configure(monitor.configure(options.quality, performance.now() - began), sceneLight());
    paintMap = minimap(pack.course);
    selected = keepSelection===null?0:Math.min(keepSelection,pack.fleet.length-1);
    el('name').textContent = pack.title === 'Spa-1992-Mobile' ? 'Spa-Francorchamps' : pack.title;
    el('details').textContent = (pack.title === 'Spa-1992-Mobile' ? '1992  •  ' : '') +
      (pack.course.length / 1000).toFixed(circuit==='albert'||Object.hasOwn(mappedCircuits,circuit)?3:2) + ' กม.  /  ' + (circuit==='albert'?'14 โค้ง  /  ':Object.hasOwn(mappedCircuits,circuit)?mappedCircuits[circuit].turns+' โค้ง  /  ':'') + pack.fleet.length + ' คัน';
    el('prev').hidden = el('next').hidden = pack.fleet.length < 2;
    garage();
    return true;
  } catch (error) {
    if (view) {
      mode=priorMode;
      el('garage').hidden=false;
      el('trackChoice').value=currentCircuit;
      el('loading').hidden = true;
      el('details').textContent = 'เปิดไฟล์ไม่ได้ • ' + error.message;
    } else {
      el('loadingText').textContent = 'เปิดเกมไม่ได้ • ' + error.message;
      el('compatibility').hidden=compatibility2D;
      console.warn(error);
    }
  }
}
el('compatibility').onclick=()=>{const url=new URL(location.href);url.searchParams.set('render','2d');location.href=url;};
const historySamples = [];
let ticks = 0, windowTime = 0;
el('exportStats').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(historySamples)], {type:'application/json'}));
  link.download = 'gt3-telemetry.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
function start(single, event=single?'solo':'sprint') {
  historySamples.length = ticks = windowTime = 0;
  el('exportStats').hidden = true;
  view.resetCamera();
  solo = single;
  activeEvent=event;
  el('retry').hidden=false;
  el('nextSession').hidden=true;
  el('champScores').hidden=true;
  el('exit').textContent=event==='championship'||event==='champQual'?'ออกจากแชมเปียนชิพ':'เลือกรถ';
  selectCar(0, single);
  race = createRace(pack.course, single ? 1 : models.length, models, single ? 1 : chosenLaps, options,
    {difficulty,strictLimits:event==='qualifying'||event==='champQual',gridOrder:event==='qualified'||event==='championship'?qualifying?.order:undefined});
  race.session.assist = assist;
  race.physics.configure({abs:options.abs,tc:options.tc});
  lockSetup(true);
  const category = chosenGrid === 'mixed' && !single ? 'MIXED' : raceClass(models[0].title).toUpperCase();
  el('sessionType').textContent = category + (event==='qualifying'?' / QUALIFYING':event==='championship'||event==='champQual'?' / ROUND '+(series.round+1)+' / '+series.tracks.length+(event==='champQual'?' / QUALIFYING':''):single ? ' / SOLO' : ' / ' + race.session.totalLaps + ' LAP');
  el('garage').hidden = el('overlay').hidden = true;
  el('hud').hidden = false;
  countdown = 3;
  input.reset();
  accumulator = 0;
  lastHud = 0;
  last = performance.now();
  mode = 'driving';
  view.configure(monitor.configure(options.quality), sceneLight());
  sound.update(soundFrame(race, pack, models, options.mix, cameraMode===1||cameraMode===4));
  sound.start(true);
}
function pause(finish = false) {
  if (mode !== 'driving') return;
  sound.stop();
  mode = finish ? 'finished' : 'paused';
  input.reset();
  el('overlay').hidden = false;
  el('resume').hidden = finish;
  el('raceResults').hidden = !finish;
  el('nextSession').hidden=true;
  el('champScores').hidden=true;
  if(finish && activeEvent==='championship')race.completeRivals();
  if (finish) resultTables();
  const result = solo ? 'จบรอบทดสอบ' : 'อันดับ ' + race.session.position + ' / ' + models.length;
  el('result').textContent = finish ? result : 'หยุดชั่วคราว';
  el('summary').textContent = finish ? 'เวลารวม  ' + fmt(race.player.finish) + '  •  รอบดีที่สุด  ' + lapStr(race.player.timing.best) :
    'ใช้ลูกศรหรือ WASD ขับรถ • C เปลี่ยนกล้อง • R คืนรถ • H เปิดหรือปิดตัวช่วย';
  if(finish && (activeEvent==='qualifying'||activeEvent==='champQual')){
    if(race.player.timing.best===null){
      qualifying=null;
      el('result').textContent='QUALIFYING • INVALID';
      el('summary').textContent='เวลารอบไม่ถูกต้อง • กดเริ่มใหม่เพื่อทำเวลา';
      return;
    }
    qualifying=qualifyGrid(pack.course,models,race.player.timing.best,difficulty,options.weather==='wet'?COMPOUNDS.wet.wet:1);
    el('result').textContent='QUALIFYING • P'+qualifying.position;
    const rows=el('classification');rows.replaceChildren();
    qualifying.order.forEach((entry,i)=>{
      const tr=rows.insertRow();tr.classList.toggle('highlighted',entry===0);
      for(const str of [(i+1)+'. '+(titles[models[entry].title]??models[entry].design?.label??models[entry].title)+' #'+(entry+1), '1',Number.isFinite(qualifying.times[entry])?fmt(qualifying.times[entry]):'DNF'])tr.insertCell().textContent=str;
    });
    el('nextSession').textContent='เริ่มแข่งจากกริด P'+qualifying.position;
    el('nextSession').hidden=false;
  }
  if(finish && activeEvent==='championship'){
    const order=race.standings().map(car=>race.cars.indexOf(car));
    scoreRound(series,order,order.filter(i=>race.cars[i].finish!==null));
    const rows=el('championshipScores');rows.replaceChildren();
    championshipStandings(series).forEach((entry,i)=>{
      const row=rows.insertRow();
      for(const str of [(i+1)+'. '+(titles[models[entry].title]??models[entry].design?.label??models[entry].title)+' #'+(entry+1),series.points[entry],series.wins[entry]])row.insertCell().textContent=str;
    });
    el('champScores').hidden=false;
    el('retry').hidden=true;
    el('nextSession').textContent='สนามถัดไป';
    el('nextSession').hidden=series.round+1>=series.tracks.length;
    if(el('nextSession').hidden)el('result').textContent='CHAMPIONSHIP • P'+(championshipStandings(series).indexOf(0)+1);
    el('summary').textContent+=' • คะแนนสะสม '+series.points[0];
  }
}
function resume() {
  if (mode !== 'paused') return;
  last = performance.now();
  mode = 'driving';
  sound.update(soundFrame(race, pack, models, options.mix, cameraMode===1||cameraMode===4));
  sound.start();
  el('overlay').hidden = true;
}
function hud() {
  const s = race.physics.state;
  el('speed').textContent = Math.round(s.speed * 3.6);
  el('gear').textContent = s.gear;
  el('rpm').textContent = Math.round(s.rpm / 10) * 10 + ' RPM';
  const kinds=new Set(s.wheels.map(w=>w.surfaceKind));
  const labels={road:'แอสฟัลต์',kerb:'เคิร์บ',grass:'หญ้า',gravel:'กรวด'};
  el('gripStatus').textContent=[...kinds].map(k=>labels[k]??k).join(' / ')+
    (s.aids.tcCut>.07?' • TC':'')+(s.aids.absCut>.07?' • ABS':'');
  el('speedo').classList.toggle('shift', s.rpm >= race.physics.car.shiftUpRPM * .965);
  el('rev').style.transform = 'scaleX(' + Math.min(1, s.rpm / race.physics.car.redlineRPM) + ')';
  const { timing } = race.player, { totalLaps, time } = race.session;
  el('progress').value = Math.max(0, Math.min(1, race.player.distance / (pack.course.length * totalLaps)));
  const lap = Math.min(totalLaps, timing.laps.length + 1);
  const current = race.player.finish !== null ? timing.last : timing.lapStart === null ? null : time - timing.lapStart;
  el('lapLine').textContent = 'รอบ ' + lap + ' / ' + totalLaps +
    (race.player.finish !== null ? '  •  จบการแข่งขัน' : timing.lapStart === null ? '  •  รอผ่านสตาร์ต' : '  •  S' + Math.min(3, 1 + timing.sectors.length));
  el('lapClock').textContent = lapStr(current);
  el('bestLap').textContent = lapStr(timing.best);
  el('lastLap').hidden = timing.last === null;
  el('lastLap').textContent = timing.last === null ? '' : 'รอบก่อน ' + fmt(timing.last);
  const split=timing.sectors.at(-1);
  el('sectorSplit').hidden=split===undefined;
  if(split!==undefined)el('sectorSplit').textContent='S'+timing.sectors.length+'  '+fmt(split);
  const limits=race.player.trackLimits;
  el('lapValidity').hidden=!limits.invalid&&!limits.outside;
  el('lapValidity').textContent=limits.invalid?'INVALID LAP':'TRACK LIMITS • '+limits.violations;

  el('rank').textContent = activeEvent==='qualifying'||activeEvent==='champQual'?'QUALI':solo ? 'SOLO' : 'P' + race.session.position + ' / ' + models.length;
  el('clock').textContent = fmt(race.session.time);
  el('cameraMode').hidden=performance.now()>cameraNoticeUntil;
  el('notice').textContent = countdown > 0 ? Math.ceil(countdown) : race.session.time < .85 ? 'GO' :
    race.session.flash ? 'ชน' : s.longitudinalSpeed < -2 ? 'กดคืนรถ' : '';
  const stint = s.stint;
  if (stint) {
    el('stintWeather').textContent = stint.weather === 'wet' ? 'พื้นเปียก' : 'พื้นแห้ง';
    el('fuel').textContent = stint.litres.toFixed(1) + ' L';
    el('fuel').classList.toggle('lowFuel', stint.litres < 3);
    el('fuelLevel').value = stint.litres / stint.capacity;
    el('compoundLabel').textContent = compoundName(stint.compound) + ' • ยางคงเหลือ';
    const optimum = COMPOUNDS[stint.compound].optimum;
    for (let i=0;i<4;i++) {
      const cell = el('tyre'+s.wheels[i].id), tyre = stint.tyres[i];
      cell.querySelector('b').textContent = Math.round(tyre.temperature) + '°';
      cell.querySelector('span').textContent = Math.round((1-tyre.wear)*100) + '%';
      cell.dataset.heat = tyre.temperature < optimum-18 ? 'cold' : tyre.temperature > optimum+18 ? 'hot' : 'good';
    }
    if (stint.empty && countdown <= 0) el('notice').textContent = 'น้ำมันหมด';
  }
  paintMap();
}
function frame(now) {
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(.16, elapsed);
  last = now;
  if (mode === 'garage' && dirty) {
    view.draw(race, models, true, cameraMode);
    dirty = false;
  }
  if (mode === 'driving') {
    windowTime += elapsed;
    if (countdown > 0) countdown -= elapsed;
    else {
      accumulator += dt;
      const command = input.read();
      while (accumulator >= STEP) {
        race.tick(command);
        ticks++;
        accumulator -= STEP;
      }
    }
    sound.update(soundFrame(race, pack, models, options.mix, cameraMode===1||cameraMode===4));
    const sample = monitor.sample(elapsed, options.quality === 'auto');
    if (sample?.resize) view.rescale(sample.scale);
    const info = view.draw(race, models, false, cameraMode);
    if (sample) {
      const hz = ticks / windowTime;
      ticks = windowTime = 0;
      if (options.stats) {
        const heap = performance.memory?.usedJSHeapSize;
        const row = capture(race, sample, input.read(), hz, heap);
        historySamples.push(row);
        if (historySamples.length > 120) historySamples.shift();
        el('exportStats').hidden = false;
        el('metrics').textContent = [
          Math.round(sample.fps) + ' FPS   ' + sample.ms.toFixed(1) + ' ms',
          Math.round(hz) + ' Hz  ' + row.yaw.toFixed(2) + ' rad/s',
          compatibility2D ? info.paths + ' PATHS' : info.calls + ' CALLS / ' + info.triangles + ' TRI',
          info.width + '×' + info.height + (compatibility2D?'  2D':'  3D'),
          'LOAD ' + (sample.loadTime / 1000).toFixed(2) + ' s' + (heap ? '  JS ' + Math.round(heap / 1048576) + ' MB' : '')
        ].join('\n');
      }
    }
    // 30 Hz is enough for instruments/minimap. Rendering and fixed-step
    // physics retain their independent cadence. Always paint the finish.
    if(now-lastHud>=1000/30||race.player.finish!==null){hud();lastHud=now;}
    if (race.player.finish !== null) pause(true);
  }
  requestAnimationFrame(frame);
}
el('bankStatus').textContent = initialBankStatus;
el('onboard').onchange = async e => {
  const picker = e.target;
  const files = [...picker.files];
  if (!files.length) return;
  stopPreview();
  picker.disabled = true;
  try {
    const result = await importBanks(files, sound, bankCounts);
    el('bankStatus').textContent = result.message;
    if (result.installed && mode === 'garage') updateRecordingIndicator();
  } finally {
    picker.value = '';
    picker.disabled = false;
  }
};
el('files').onchange = async e => {
  const files = [...e.target.files];
  if (files.length) await load(files,'imported');
  e.target.value = '';
};
el('trackChoice').onchange=()=>load(sourceFiles,el('trackChoice').value);
// Optional owner-supplied downloads: no heavy model download at startup.
// Import one selected model plus the optional circuit, preserving built-ins.
let publishedManifest;
async function fetchAsset(path, parts) {
  if(typeof path!=='string'||!/^assets\/[A-Za-z0-9_.-]+$/.test(path))throw new Error('Invalid asset path');
  const paths=parts??[path];
  if(!Array.isArray(paths)||!paths.length||paths.length>8||!paths.every(p=>/^assets\/(?:parts\/)?[A-Za-z0-9_.-]+$/.test(p)))throw new Error('Invalid asset parts');
  const buffers=await Promise.all(paths.map(async p=>{const response=await fetch(p);if(!response.ok)throw new Error('โหลดไฟล์ไม่สำเร็จ '+p.split('/').pop());return response.arrayBuffer();}));
  return new File(buffers,path.split('/').pop());
}
async function loadPublishedManifest(){
  try {
    const res=await fetch('assets/manifest.json');
    if(!res.ok)return;
    const manifest=await res.json();
    publishedManifest=manifest;
    for(const car of manifest.cars??[]){
      const option=document.createElement('option');option.value=car.path;option.textContent=car.name;el('publishedCar').append(option);
    }
    el('publishedAssets').hidden=false;
    el('publishedSpa').disabled=!manifest.track;
    if(manifest.audio){
      const result=await importBanks([await fetchAsset(manifest.audio)],sound,bankCounts);
      el('bankStatus').textContent=result.message;
      if(result.installed&&mode==='garage')updateRecordingIndicator();
    }
  }catch(error){console.warn('Optional asset pack:',error.message);}
}
el('loadPublished').onclick=async()=>{
  if(!publishedManifest||mode!=='garage')return;
  const button=el('loadPublished'),status=el('publishedStatus'),car=el('publishedCar').value;
  const track=el('publishedSpa').checked?publishedManifest.track:null;
  button.disabled=true;status.textContent='กำลังดาวน์โหลดไฟล์ 3D…';
  try{
    const files=await Promise.all([car,track].filter(Boolean).map(path=>fetchAsset(path,publishedManifest.cars?.find(c=>c.path===path)?.parts)));
    const target=track?'imported':currentCircuit==='imported'?'albert':currentCircuit;
    el('panel').close();
    const ok=await load(files.length?files:undefined,target,car?12:0);
    status.textContent=ok?'โหลดเรียบร้อย':'โหลดไม่สำเร็จ';
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
};

el('specs').onclick = () => showSpecs(race.physics.car, el('model').textContent);
el('next').onclick = () => selectCar(1);
el('prev').onclick = () => selectCar(-1);
el('start').onclick = async () => {
  if(mode!=='garage')return;
  qualifying=null;series=null;
  if(chosenEvent==='qualifying')return start(true,'qualifying');
  if(chosenEvent==='championship'){
    series=createChampionship(currentCircuit,models.length);
    const keep=selected;
    if(currentCircuit!==series.tracks[0] && !(await load(sourceFiles,series.tracks[0],keep))){series=null;return;}
    return start(true,'champQual');
  }
  start(false);
};
el('nextSession').onclick=async()=>{
  if(mode!=='finished')return;
  if(activeEvent==='qualifying'&&qualifying)return start(false,'qualified');
  if(activeEvent==='champQual'&&qualifying)return start(false,'championship');
  if(activeEvent==='championship'&&series&&nextRound(series)){
    const keep=selected;
    if(await load(sourceFiles,series.tracks[series.round],keep)){qualifying=null;start(true,'champQual');}
    else { series.round--;mode='finished';el('overlay').hidden=false;el('garage').hidden=true; }
  }
};
el('quickSolo').onclick = () => start(true);
el('retry').onclick = () => start(solo,activeEvent);
el('solo').onclick = () => {
  el('specSheet').close();
  start(true);
};
el('pause').onclick = () => pause();
el('resume').onclick = resume;
el('exit').onclick = ()=>{series=null;qualifying=null;garage();};
el('view').onclick = () => {
  const modes=compatibility2D?planModes:cameraModes.map(m=>m.label);
  cameraMode=(cameraMode+1)%modes.length;
  view.resetCamera();
  el('cameraMode').textContent=modes[cameraMode];
  el('cameraMode').hidden=false;
  cameraNoticeUntil=performance.now()+1800;
};
el('recover').onclick = () => { race.recover(); view.resetCamera(); };
el('assist').onclick = () => {
  race.session.assist = assist = !assist;
  race.player.lane = race.player.offset;
  el('assist').setAttribute('aria-pressed', String(assist));
};
addEventListener('keydown', e => {
  if (e.repeat || el('panel').open || el('specSheet').open) return;
  if (e.code === 'Escape') return mode === 'paused' ? resume() : pause();
  if (mode !== 'driving') return;
  const button = { KeyC: 'view', KeyR: 'recover', KeyH: 'assist' }[e.code];
  if (button) el(button).click();
});
addEventListener('blur', () => { stopPreview(); input.reset(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopPreview(); pause(); } });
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
  load(files,'albert');
  embedded = null;
  delete window.GT3_MODELS;
} else load();
loadPublishedManifest();
requestAnimationFrame(frame);
