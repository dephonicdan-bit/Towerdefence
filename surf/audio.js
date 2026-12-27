// All sound is made here in code: wind, landing sounds and a looping tune. No sound files.
let ctx = null, music, effects, wind, windTone, noise, timer = 0, next = 0, beat = 0;
let level = { music: 0.6, effects: 0.8 };
const curve = v => v * v; // quiet end of a slider feels even

export function setVolume(m, e) {
  level = { music: m / 100, effects: e / 100 };
  if (!ctx) return;
  music.gain.setTargetAtTime(curve(level.music) * 0.5, ctx.currentTime, 0.05);
  effects.gain.setTargetAtTime(curve(level.effects), ctx.currentTime, 0.05);
}
// Phones only allow sound after a tap, so call this from one.
export function wake() {
  try {
    if (!ctx) build();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function sleep() { ctx?.suspend().catch(() => {}); }

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
  music = ctx.createGain(); effects = ctx.createGain(); music.gain.value = effects.gain.value = 0;
  music.connect(out); effects.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  windTone = ctx.createBiquadFilter(); windTone.type = 'bandpass'; windTone.Q.value = 0.7;
  wind = ctx.createGain(); wind.gain.value = 0;
  src.connect(windTone).connect(wind).connect(effects); src.start();
  setVolume(level.music * 100, level.effects * 100);
  next = ctx.currentTime + 0.1; clearInterval(timer); timer = setInterval(schedule, 90);
}
export function setWind(speed, sliding) { // speed 0..1
  if (!ctx) return;
  wind.gain.setTargetAtTime(speed * speed * (sliding ? 0.24 : 0.14), ctx.currentTime, 0.08);
  windTone.frequency.setTargetAtTime((sliding ? 500 : 250) + speed * 900, ctx.currentTime, 0.08);
}
function tone(bus, type, freq, at, length, gain, { to = freq, cutoff = 0, attack = 0.005 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); let last = o;
  o.type = type; o.frequency.setValueAtTime(freq, at); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, at + length);
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); last = f; }
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  last.connect(g).connect(bus); o.start(at); o.stop(at + length + 0.05);
}
function hiss(bus, at, length, gain, freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  s.connect(f).connect(g).connect(bus); s.start(at, Math.random()); s.stop(at + length + 0.02);
}
const SOUNDS = {
  tap: t => tone(effects, 'triangle', 620, t, 0.07, 0.16, { to: 480 }),
  perfect: t => [659, 988, 1319].forEach((f, i) => tone(effects, 'triangle', f, t + i * 0.055, 0.3, 0.22)),
  clean: t => tone(effects, 'triangle', 659, t, 0.22, 0.2),
  hard: t => { tone(effects, 'sine', 140, t, 0.25, 0.5, { to: 50 }); hiss(effects, t, 0.12, 0.2, 900); },
  fall: t => tone(effects, 'sawtooth', 320, t, 0.5, 0.14, { to: 80, cutoff: 900 }),
  finish: t => [523, 659, 784, 1047].forEach((f, i) => tone(effects, 'triangle', f, t + i * 0.1, 0.55, 0.24)),
  unlock: t => [784, 1175, 1568].forEach((f, i) => tone(effects, 'square', f, t + i * 0.07, 0.25, 0.08, { cutoff: 4000 })),
  no: t => tone(effects, 'square', 170, t, 0.16, 0.1, { cutoff: 700 }),
};
export function play(name) { if (ctx?.state === 'running') SOUNDS[name](ctx.currentTime); }

// Four bars, sixteen steps each: warm chords, a soft beat and a rolling pattern on top.
const hz = n => 440 * 2 ** ((n - 69) / 12), STEP = 60 / 104 / 4;
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]];
function schedule() {
  if (ctx.state !== 'running') return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // after a pause, pick up from now
  while (next < ctx.currentTime + 0.3) {
    const s = beat % 16, bar = Math.floor(beat / 16), c = CHORDS[bar % 4];
    if (level.music > 0) {
      if (s === 0) for (const n of c) for (const cents of [-0.06, 0.06]) tone(music, 'sawtooth', hz(n + cents), next, STEP * 17, 0.045, { cutoff: 850, attack: 0.25 });
      if ([0, 6, 10].includes(s)) tone(music, 'triangle', hz(c[0] - 24 + (c[0] < 50 ? 12 : 0)), next, STEP * 3.5, 0.42);
      if (s % 8 === 0 || s === 11) tone(music, 'sine', 130, next, 0.2, 0.6, { to: 42 });
      if (s === 4 || s === 12) hiss(music, next, 0.16, 0.16, 1800);
      if (s % 2 === 0) hiss(music, next, 0.04, s % 4 === 2 ? 0.09 : 0.04, 7500);
      if (bar % 8 >= 2 && s % 2 === 0) tone(music, 'triangle', hz(c[(s / 2 * 3 + bar) % 4] + 12 + (s % 6 === 0 ? 12 : 0)), next, 0.28, 0.1);
    }
    next += STEP; beat++;
  }
}
