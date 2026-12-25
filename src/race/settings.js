import { steeringMode } from './steering.js?v=hybrid-r3';
import { normalizeSetup } from './car-setup.js?v=hybrid-r2';
import { defaults } from '../audio/telemetry.js';
import { lighting } from './lighting.js';
import { presets } from './performance.js';

export function settings(onChange, sound) {
  const el = id => document.getElementById(id);
  let saved;
  try { saved = JSON.parse(localStorage.getItem('gt3-6')); } catch { /* storage can be blocked */ }
  const mix = { ...defaults };
  const value = { mix, quality: Object.hasOwn(presets, saved?.quality) ? saved.quality : 'auto',
    light: Object.hasOwn(lighting, saved?.light) ? saved.light : 'day',
    weather: saved?.weather === "wet" ? "wet" : "dry",
    compound: ["auto","slick","wet"].includes(saved?.compound) ? saved.compound : "auto",
    fuel: ["auto","light","full"].includes(saved?.fuel) ? saved.fuel : "auto",
    steering:steeringMode(saved?.steering), carSetup:normalizeSetup(saved?.carSetup), stats: saved?.stats === true, abs: saved?.abs !== false, tc: saved?.tc !== false };
  function update(changed) {
    try { localStorage.setItem('gt3-6', JSON.stringify(value)); } catch { /* optional */ }
    el('metrics').hidden = !value.stats;
    onChange(changed);
  }
  for (const name of Object.keys(mix)) {
    const range = el(name);
    if (saved?.mix?.[name] >= 0 && saved.mix[name] <= 1) mix[name] = Number(saved.mix[name]);
    range.value = Math.round(100 * mix[name]);
    range.nextElementSibling.textContent = range.value;
    range.oninput = () => {
      range.nextElementSibling.textContent = range.value;
      mix[name] = range.valueAsNumber / 100;
      update(false);
    };
  }
  el('light').value = value.light;
  el('light').onchange = e => {
    value.light = e.target.value;
    update(true);
  };
  el('quality').value = value.quality;
  el('quality').onchange = e => {
    value.quality = e.target.value;
    update(true);
  };
  for(const [id,key] of [['raceABS','abs'],['raceTC','tc']]){
    el(id).checked=value[key];
    el(id).onchange=e=>{value[key]=e.target.checked;update(false);};
  }
  for (const [id,key] of [['weather','weather'],['compound','compound'],['fuelLoad','fuel']]) {
    el(id).value = value[key];
    el(id).onchange = e => { value[key] = e.target.value; update(true); };
  }
  for(const [id,key] of [['aeroSetup','aero'],['brakeBias','brakeBias']]){
    el(id).value=String(value.carSetup[key]);
    el(id).onchange=e=>{
      value.carSetup=normalizeSetup({...value.carSetup,[key]:e.target.value});
      update(false);
    };
  }
  el('resetCarSetup').onclick=()=>{
    value.carSetup=normalizeSetup();
    el('aeroSetup').value=value.carSetup.aero;
    el('brakeBias').value=String(value.carSetup.brakeBias);
    update(false);
  };
  el('steeringMode').value=value.steering;
  el('steeringMode').onchange=e=>{value.steering=steeringMode(e.target.value);update(false);};
  el('stats').checked = value.stats;
  el('metrics').hidden = !value.stats;
  el('stats').onchange = e => {
    value.stats = e.target.checked;
    update(false);
  };
  el('wav').onchange = async e => {
    const files = [...e.target.files];
    if (!files.length) return;
    try {
      const total = await sound.importSamples(files);
      el('sampleStatus').textContent = 'พร้อมใช้ ' + total + ' คลิป';
    } catch (error) {
      el('sampleStatus').textContent = error.message;
    }
    e.target.value = '';
  };
  el('stintSetup').onclick = el('options').onclick = el('tune').onclick = () => el('panel').showModal();
  return value;
}
