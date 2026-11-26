// Audio: one job — WebAudio bleeps, no files. Engine hum follows throttle,
// a chime marks each ring, a lower chime marks the fuel cache, a thud marks
// the landing. Silent until the first user gesture, as browsers require.
export function createAudio() {
  let ctx = null;
  let osc = null;
  let gain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain = ctx.createGain();
      gain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, vol, type = 'sine') {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    engine(throttle, flying) {
      if (!ctx || muted) return;
      if (!gain) return;
      const target = flying ? 0.035 + throttle * 0.05 : 0;
      gain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      osc.frequency.setTargetAtTime(48 + throttle * 55, ctx.currentTime, 0.1);
    },
    ring() { blip(880, 0.18, 0.16); setTimeout(() => blip(1318, 0.25, 0.14), 70); },
    cache() { blip(523, 0.2, 0.16); setTimeout(() => blip(784, 0.28, 0.14), 80); },
    damage() { blip(110, 0.3, 0.2, 'square'); },
    land() { blip(180, 0.22, 0.2, 'triangle'); setTimeout(() => blip(90, 0.4, 0.18, 'triangle'), 90); },
    toggleMute() { muted = !muted; if (gain) gain.gain.value = 0; return muted; },
  };
}
