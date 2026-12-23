import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeOnboard, onboardPreview, previewLength, recordedVoice, sourceRPM } from '../src/audio/onboard.js';
import { createMixer } from '../src/audio/mixer.js';
import { defaults } from '../src/audio/telemetry.js';

function fixture(silent = false) {
  const clips = [];
  function add(kind, amplitude, event = false) {
    const pcm = Buffer.alloc(6400);
    for (let i = 0; i < pcm.length; i += 2) pcm.writeInt16LE(silent ? 0 : amplitude, i);
    clips.push({ kind, rpm: event ? 0 : 6000, cycles: event ? 0 : 5, pcm: pcm.toString('base64') });
  }
  add('pit', -18000);
  for (let g = 1; g <= 6; g++) {
    add('drive' + g, g * 2500);
    add('coast' + g, -g * 2500);
    if (g > 1) add('up' + g, -26000, true);
    if (g < 6) add('down' + g, 26000, true);
  }
  return { format: 'onboard-1', profile: 'flat6', rate: 32000, clips };
}

test('onboard PCM preserves signs, cycle count and complete shift coverage', () => {
  const raw = fixture(), pack = decodeOnboard(raw);
  assert.equal(pack.groups.pit[0].data[0], -18000 / 32768);
  assert.equal(pack.groups.drive6[0].data[0], 15000 / 32768);
  assert.equal(Object.keys(pack.groups).length, 23);
  for (const bad of [null, { ...raw, profile: 'hybrid' }, { ...raw, rate: 192000 },
    { ...raw, clips: raw.clips.slice(0, -1) }]) assert.throws(() => decodeOnboard(bad));
  for (const invalid of [{ kind: '__proto__' }, { kind: 'drive7' }, { cycles: 8 }, { pcm: 'AA==' }]) {
    assert.throws(() => decodeOnboard({ ...raw, clips: [{ ...raw.clips[0], ...invalid }, ...raw.clips.slice(1)] }));
  }
});

test('recorded voice follows gear, torque and pit crawl, including both shift directions', () => {
  const v = recordedVoice(decodeOnboard(fixture()), 48000, 0);
  function listen(gear, load, speed = 38, sourceRPM = 6000, n = 16000) {
    v.set({ gear, load, speed, sourceRPM, pan: 0, gain: 1, brightness: 1 });
    for (let i = 0; i < n; i++) v.step();
    return v.left;
  }
  assert.ok(listen(1, .18, 10, 4610) < -.3);
  const a = listen(1, 1);
  assert.ok(a > 0);
  assert.ok(listen(2, 1, 40, 6600, 1200) < -.5);
  assert.ok(listen(2, 1) > a * 1.9);
  assert.ok(listen(2, 0) < 0);
  assert.ok(listen(1, 0, 32, 6900, 1200) > .5);
  assert.ok(listen(1, 0) < 0);
});

test('silent onboard clips fully replace matching synthesis and WAV layers only', () => {
  const m = createMixer(48000), l = new Float32Array(4096), r = l.slice();
  const frame = onboardPreview(7, defaults);
  m.setSamples([{ name: 'flat6', rpm: frame.voices[0].rpm, data: l.slice().fill(.4) }]);
  m.setOnboard(decodeOnboard(fixture(true)), recordedVoice);
  m.set(frame);
  m.render(l, r);
  assert.ok(l.every(v => v === 0) && r.every(v => v === 0));
  for (const name of ['hybrid', 'v8']) {
    frame.voices[0].name = name;
    m.set(frame);
    m.render(l, r);
    assert.ok(l.some(v => Math.abs(v) > .005));
  }
});

test('preview visits the pit, all forward gears and every downshift without changing physics RPM', () => {
  assert.equal(sourceRPM(1000), 1600);
  assert.equal(sourceRPM(7300), 8845);
  assert.equal(sourceRPM(12000), 9080);
  assert.equal(onboardPreview(0, defaults).voices[0].pit, true);
  const seen = [];
  for (let t = 0; t <= previewLength; t += .125) {
    const { gear, pit } = onboardPreview(t, defaults).voices[0];
    if (!pit && gear !== seen.at(-1)) seen.push(gear);
  }
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
  assert.ok(onboardPreview(previewLength, defaults).voices[0].pit);
});
