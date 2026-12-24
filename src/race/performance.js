export const presets = {
  low: { scale: .6, texture: 512, horizon: 410, lod: .74, target: 30, samples: 0 },
  medium: { scale: .8, texture: 1024, horizon: 590, lod: 1, target: 45, samples: 2 },
  high: { scale: 1, texture: 2048, horizon: 900, lod: 1.28, target: 60, samples: 4 }
};

export function createMonitor(mobile) {
  let duration = 0, frames = 0, fast = 0, slow = 0, loadTime = 0;
  let preset, scale;
  function configure(name, load) {
    preset = presets[name] || presets[mobile ? 'medium' : 'high'];
    scale = preset.scale;
    duration = frames = fast = slow = 0;
    if (load !== undefined) loadTime = load;
    return { ...preset };
  }
  function sample(dt, auto) {
    if (dt <= 0) return null;
    duration += dt;
    frames++;
    if (duration < .75) return null;
    const fps = frames / duration, ms = duration * 1000 / frames;
    const previous = scale;
    if (auto) {
      slow = fps < preset.target * .83 ? slow + 1 : 0;
      fast = fps > preset.target * .97 ? fast + 1 : 0;
      if (slow >= 2 || fast >= 5) {
        scale = Math.min(mobile ? preset.scale : 1, Math.max(.55, scale + (slow ? -.1 : .05)));
        slow = fast = 0;
      }
    }
    duration = frames = 0;
    return { fps, ms, loadTime, scale, resize: Math.abs(previous - scale) > .001 };
  }
  return { configure, sample };
}
