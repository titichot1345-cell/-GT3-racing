const profiles = [['flat6', 'Flat-6'], ['hybrid', 'F1 V6']];

export function bankStatus(sound, counts) {
  return profiles.filter(([id]) => sound.hasBank(id)).map(([id, label]) =>
    label + (counts.has(id) ? ' • ' + counts.get(id) + ' คลิป' : ' • พร้อมใช้')
  ).join(' / ');
}

export async function importBanks(files, sound, counts) {
  const errors = [];
  let installed = false;
  for (const file of files) {
    if (file.size > 12500000) {
      errors.push(file.name + ' เกิน 12.5 MB');
      continue;
    }
    try {
      const raw = JSON.parse(await file.text());
      counts.set(raw.profile, sound.install(raw));
      installed = true;
    } catch {
      errors.push('โหลด ' + file.name + ' ไม่สำเร็จ');
    }
  }
  return { installed, message: [bankStatus(sound, counts), ...errors].filter(Boolean).join(' | ') };
}

// Embedded packs are optional. A bad pack must not prevent garage startup.
export function installEmbedded(source, sound, counts) {
  const errors = [];
  for (const [key, profile, label] of [
    ['GT3_ONBOARD', 'flat6', 'Flat-6'], ['GT3_FORMULA', 'hybrid', 'F1 V6']
  ]) {
    const raw = source[key];
    if (raw == null) continue;
    try {
      if (raw.profile !== profile) throw new Error('Unexpected recording profile');
      counts.set(profile, sound.install(raw));
    } catch {
      errors.push('โหลด ' + label + ' ไม่สำเร็จ');
    } finally {
      if (Object.getOwnPropertyDescriptor(source, key)?.configurable) delete source[key];
    }
  }
  return [bankStatus(sound, counts), ...errors].filter(Boolean).join(' | ');
}
