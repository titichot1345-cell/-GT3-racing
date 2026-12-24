import test from 'node:test';
import assert from 'node:assert/strict';
import { importBanks, installEmbedded } from '../src/audio/import-banks.js';

const file = (profile, count) => ({ name: profile, size: 40, text: async () => JSON.stringify({ profile, count }) });
test('show both packs, keep the last valid count and skip oversized files', async () => {
  const banks = new Set(['flat6']);
  const sound = {
    hasBank: id => banks.has(id),
    install({ profile, count }) {
      if (!count) throw Error();
      banks.add(profile);
      return count;
    }
  };
  const counts = new Map();
  const first = await importBanks([file('hybrid', 9)], sound, counts);
  assert.match(first.message, /Flat-6 • พร้อมใช้.*F1 V6 • 9/);
  const batch = await importBanks([file('flat6', 7), file('hybrid', 12), file('hybrid', 0)], sound, counts);
  assert.equal(batch.installed, true);
  assert.match(batch.message, /Flat-6 • 7.*F1 V6 • 12.*ไม่สำเร็จ/);
  let read = false;
  const failed = await importBanks([{ name: 'large', size: 12500001, text() { read = true; } },
    { name: 'broken', size: 1, text: async () => '{' }], sound, counts);
  assert.equal(read, false);
  assert.equal(failed.installed, false);
  assert.match(failed.message, /Flat-6 • 7.*F1 V6 • 12.*large.*broken/);
});

test('embedded banks load independently even when one decoder fails', () => {
  for (const broken of ['flat6', 'hybrid']) {
    const source = { GT3_ONBOARD: { profile: 'flat6' }, GT3_FORMULA: { profile: 'hybrid' } };
    const counts = new Map();
    const status = installEmbedded(source, {
      install({ profile }) {
        if (profile === broken) throw Error('invalid clips');
        return 6;
      },
      hasBank: id => counts.has(id)
    }, counts);
    assert.deepEqual([...counts.keys()], [broken === 'flat6' ? 'hybrid' : 'flat6']);
    assert.match(status, /6 คลิป.*ไม่สำเร็จ/);
    assert.deepEqual(source, {});
  }
});
