// Audio packs contain only data, with signed 16-bit little-endian mono PCM.
// A loop spans an integer number of 720-degree four-stroke cycles.
export function decodeOnboard(raw) {
  const fail = () => { throw new Error('รูปแบบชุดเสียง .gt3audio ไม่ถูกต้อง'); };
  if (raw?.format !== 'onboard-1' || raw.profile !== 'flat6' ||
      !Number.isInteger(raw.rate) || raw.rate < 22050 || raw.rate > 48000 ||
      !Array.isArray(raw.clips) || raw.clips.length > 120) fail();
  const groups = {};
  let bytes = 0;
  for (const { kind, cycles, rpm, pcm } of raw.clips) {
    if (typeof kind !== 'string' || !/^(pit|drive[1-6]|coast[1-6]|up[2-6]|down[1-5])$/.test(kind) ||
        !Number.isInteger(cycles) || !Number.isInteger(rpm) || typeof pcm !== 'string') fail();
    const event = /^(up|down)/.test(kind);
    if (event ? cycles !== 0 || rpm !== 0 : cycles < 2 || rpm < 800 || rpm > 10000) fail();
    bytes += pcm.length;
    if (bytes > 12000000) fail();
    const src = atob(pcm);
    if (src.length % 2 !== 0 || src.length < 512 || src.length > raw.rate * 10) fail();
    const data = new Float32Array(src.length / 2);
    for (let j = 0; j < data.length; j++) {
      const value = src.charCodeAt(2 * j) | (src.charCodeAt(2 * j + 1) << 8);
      data[j] = (value << 16 >> 16) / 32768;
    }
    if (!event && Math.abs(cycles * raw.rate * 120 / data.length - rpm) > 60) fail();
    (groups[kind] ??= []).push({ rpm, cycles, data });
  }
  const required = ['pit'];
  for (let g = 1; g <= 6; g++) {
    required.push('drive' + g, 'coast' + g);
    if (g > 1) required.push('up' + g);
    if (g < 6) required.push('down' + g);
  }
  for (const name of required) {
    if (!groups[name]) fail();
    groups[name].sort((a, b) => a.rpm - b.rpm);
  }
  return { rate: raw.rate, profile: raw.profile, groups };
}

// Map the simulator's common shift point to the recorded pull. Do not
// change engine torque, wheel speed or automatic gear selection.
export function sourceRPM(rpm) {
  return Math.round(Math.max(1550, Math.min(9080, 1600 + (rpm - 1000) * 1.15)));
}

// Independent of browser globals. Included verbatim in the audio worklet.
export function recordedVoice(pack, rate, index) {
  const smooth = 1 - Math.exp(-1 / (.021 * rate));
  const follow = 1 - Math.exp(-1 / (.016 * rate));
  const slots = [];
  let phase = index * 7.13, rpm = 0, targetRPM, gear, target, pan = 0, gain = 0, filtered = 0;
  let event, cursor = 0, attack = 0, step = 1;
  function add(clip, weight) {
    if (weight <= 0) return;
    let slot = slots.find(s => s.clip === clip);
    if (!slot) {
      slot = { clip, weight: 0, target: 0 };
      slots.push(slot);
    }
    slot.target += weight;
  }
  function blend(group, weight) {
    if (weight <= 0) return;
    const list = pack.groups[group];
    const high = list.findIndex(c => c.rpm >= targetRPM);
    if (high <= 0) return add(list[high === 0 ? 0 : list.length - 1], weight);
    const a = list[high - 1], b = list[high];
    const u = (targetRPM - a.rpm) / (b.rpm - a.rpm);
    add(a, weight * Math.sqrt(1 - u));
    add(b, weight * Math.sqrt(u));
  }
  const voice = {
    left: 0, right: 0,
    set(next) {
      target = next;
      targetRPM = next.sourceRPM;
      if (!rpm) rpm = targetRPM;
      if (gear && Math.abs(next.gear - gear) === 1 && !next.pit && next.speed > 4) {
        const up = next.gear > gear;
        event = pack.groups[(up ? 'up' : 'down') + next.gear][0].data;
        cursor = 0;
        step = pack.rate / rate * Math.min(1.04, Math.max(.74, (up ? rpm : targetRPM) / (up ? 8840 : 8050)));
        attack = 0;
      }
      gear = next.gear;
      for (let k = slots.length - 1; k >= 0; k--) {
        if (slots[k].weight < .0001 && !slots[k].target) slots.splice(k, 1);
        else slots[k].target = 0;
      }
      // Low-speed, light-throttle first gear can hold the pit recording
      // longer. There is no separate pit-lane position in the simulator.
      const crawl = gear === 1 && next.pit === undefined ?
        Math.max(0, Math.min(1, (15 - next.speed) / 4, (.65 - next.load) / .32)) : 0;
      const edge = 4550 + 1050 * crawl;
      const pit = next.pit ? 1 : Math.max(0, Math.min(1, (edge - targetRPM) / 1150));
      const power = Math.min(1, Math.max(0, next.load * 1.28));
      blend('pit', Math.sqrt(pit));
      blend('drive' + gear, Math.sqrt((1 - pit) * power));
      blend('coast' + gear, Math.sqrt((1 - pit) * (1 - power)));
    },
    step() {
      gain += (target.gain - gain) * smooth;
      pan += (target.pan - pan) * smooth;
      rpm += (targetRPM - rpm) * follow;
      phase += rpm / (120 * rate);
      let sample = 0;
      for (let k = 0; k < slots.length; k++) {
        const s = slots[k];
        s.weight += (s.target - s.weight) * smooth;
        if (s.weight < .0001) continue;
        const data = s.clip.data;
        const t = phase / s.clip.cycles;
        const x = (t - Math.floor(t)) * data.length;
        const j = Math.floor(x), next = j + 1 === data.length ? 0 : j + 1;
        sample += (data[j] + (data[next] - data[j]) * (x - j)) * s.weight;
      }
      const rev = Math.min(1, rpm / 8800);
      sample *= (.40 + .65 * rev + .59 * target.load) * (target.cut ? .54 : 1);
      if (event) {
        const i = Math.floor(cursor);
        const y = event[i] + (event[i + 1] - event[i]) * (cursor - i);
        attack = Math.min(1, attack + 1 / (.013 * rate));
        const w = attack * Math.min(1, (event.length - 1 - cursor) / (.046 * pack.rate));
        sample = sample * (1 - .93 * w) + y * w * 1.36;
        cursor += step;
        if (cursor >= event.length - 1) event = null;
      }
      const tone = Math.min(1, target.brightness * 1.18);
      filtered += (sample - filtered) * tone;
      voice.left = filtered * gain * (1 - pan);
      voice.right = filtered * gain * (1 + pan);
    }
  };
  return voice;
}

// A compact listening tour, not a lap replay. Every segment is rendered by
// the race sampler. Each row gives end time, gear, start/end RPM and load.
const sweep = [
  [1, 1, 1650, 1800, .02], [3.5, 1, 1800, 4750, .42], [5, 1, 4750, 4790, .21],
  [8, 1, 4790, 8780, 1], [10, 2, 6910, 8970, 1], [12.3, 3, 7370, 8980, 1],
  [15.2, 4, 7590, 8960, 1], [19, 5, 7760, 8860, 1], [23.8, 6, 7790, 8250, .97],
  [24.6, 6, 8250, 6840, 0], [25.6, 5, 7830, 6810, 0], [26.6, 4, 7960, 6700, 0],
  [27.8, 3, 8090, 6690, 0], [29.2, 2, 8320, 6140, 0], [31.5, 1, 7870, 3900, 0],
  [33.5, 1, 3900, 1700, 0]
];
export const previewLength = sweep.at(-1)[0];
export function onboardPreview(seconds, mix) {
  const t = Math.max(0, Math.min(previewLength, seconds));
  const i = sweep.findIndex(([end]) => end >= t);
  const [end, gear, from, to, load] = sweep[i];
  const start = i === 0 ? 0 : sweep[i - 1][0];
  const rpm = Math.round(from + (to - from) * (t - start) / (end - start));
  const pit = t <= 5 || t >= 31.5;
  const speed = pit ? Math.max(0, (rpm - 1700) / 200) : rpm * [.0032, .0041, .005, .006, .007, .008][gear - 1];
  return { ...mix, voices: [{ name: 'flat6', sourceRPM: rpm, rpm, pit, speed, gear,
    load, cut: false, gain: 1, pan: 0, brightness: .89 }], effects: 0,
    slip: 0, kerb: 0, gravel: 0, grass: 0, echo: 0, contacts: 0, impact: 0 };
}
