// All sound is synthesized with WebAudio: soft footsteps, a shard chime,
// a wisp sting, the gate opening, and a quiet plucked-lute loop underneath.
// Nothing is loaded from disk or network.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startMusic();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, { type = 'sine', dur = 0.2, vol = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function footstep() {
  tone(90 + Math.random() * 30, { type: 'triangle', dur: 0.07, vol: 0.05 });
}

export function bump() {
  tone(70, { type: 'sine', dur: 0.12, vol: 0.12, slideTo: 48 });
}

export function shardChime(n) {
  const base = [523.25, 659.25, 783.99][Math.min(n, 2)];
  tone(base, { dur: 0.5, vol: 0.22 });
  tone(base * 1.5, { dur: 0.6, vol: 0.14, delay: 0.07 });
  tone(base * 2, { dur: 0.8, vol: 0.08, delay: 0.14 });
}

export function gateOpens() {
  [392, 523.25, 659.25, 783.99].forEach((f, i) =>
    tone(f, { type: 'triangle', dur: 0.9, vol: 0.2, delay: i * 0.12 }));
}

export function wispSting() {
  tone(880, { type: 'sawtooth', dur: 0.35, vol: 0.1, slideTo: 220 });
  tone(1174.66, { type: 'sawtooth', dur: 0.3, vol: 0.06, slideTo: 293.66, delay: 0.05 });
}

export function chalkTick() {
  tone(1400, { type: 'square', dur: 0.04, vol: 0.03 });
}

export function finishFanfare() {
  [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
    tone(f, { type: 'triangle', dur: 0.7, vol: 0.2, delay: i * 0.13 }));
}

// A slow pentatonic pluck pattern; each note is a short triangle with a fast decay.
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
let step = 0;
function startMusic() {
  if (musicTimer) return;
  const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
  musicTimer = setInterval(() => {
    if (!ctx || muted || document.hidden) return;
    const idx = pattern[step % pattern.length];
    step++;
    tone(SCALE[idx], { type: 'triangle', dur: 1.1, vol: 0.055 });
    if (step % 8 === 0) tone(SCALE[0] / 2, { type: 'sine', dur: 2.2, vol: 0.07 });
  }, 460);
}
