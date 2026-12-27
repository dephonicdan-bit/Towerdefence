// All music and sound is synthesised here, so there are no audio files to load.
let ctx, music, effects, noise, room, track = null, nextAt = 0, step = 0, boss = false, soundOn = true, musicOn = true;
const last = {};

/* ---------- set-up ---------- */
export function wire(c, out) {        // also used with an offline context to check levels
  ctx = c;
  const squash = c.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; squash.connect(out);
  music = c.createGain(); effects = c.createGain(); music.connect(squash); effects.connect(squash);
  const n = c.sampleRate; noise = c.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const tail = c.createBuffer(2, n * 1.6, n); for (let ch = 0; ch < 2; ch++) { const t = tail.getChannelData(ch); for (let i = 0; i < t.length; i++) t[i] = (Math.random() * 2 - 1) * (1 - i / t.length) ** 3; }
  room = c.createConvolver(); room.buffer = tail; const wet = c.createGain(); wet.gain.value = 0.3; room.connect(wet).connect(music);
  levels();
}
const levels = () => { if (!ctx) return; music.gain.setTargetAtTime(musicOn ? 0.85 : 0, ctx.currentTime, 0.15); effects.gain.setTargetAtTime(soundOn ? 1.9 : 0, ctx.currentTime, 0.02); };
export function unlock() {            // phones only allow sound after a tap
  try {
    if (!ctx) { const c = new (window.AudioContext || window.webkitAudioContext)(); wire(c, c.destination); setInterval(schedule, 60); }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume();
  } catch { /* no sound available */ }
}
export const rest = () => { if (ctx?.state === 'running') ctx.suspend(); };
export const setSound = v => { soundOn = v; levels(); };
export const setMusic = v => { musicOn = v; levels(); };

/* ---------- instruments ---------- */
function tone({ type = 'sine', f, to, t, len, vol, attack = 0.005, cut, out = effects, echo }) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let tip = o; if (cut) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(200, cut * 0.3), t + len); tip = o.connect(l); }
  tip.connect(g).connect(out); if (echo) g.connect(room);
  o.start(t); o.stop(t + len + 0.02);
}
function hiss({ t, len, vol, pass = 'bandpass', f = 2000, to, q = 1, out = effects }) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true;
  b.type = pass; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const pluck = (midi, t, vol, len = 0.9) => { tone({ type: 'triangle', f: hz(midi), t, len, vol, cut: 2600, out: music, echo: true }); tone({ type: 'sawtooth', f: hz(midi) * 1.003, t, len: len * 0.5, vol: vol * 0.22, cut: 1800, out: music }); };
const pipe = (midi, t, vol, len) => { tone({ type: 'sine', f: hz(midi), t, len, vol, attack: 0.05, out: music, echo: true }); tone({ type: 'triangle', f: hz(midi) * 2, t, len, vol: vol * 0.16, attack: 0.06, out: music, echo: true }); };
const bass = (midi, t, vol, len) => tone({ type: 'triangle', f: hz(midi), t, len, vol, cut: 700, attack: 0.01, out: music });
const kick = (t, vol) => tone({ f: 130, to: 42, t, len: 0.22, vol, out: music });
const tom = (t, vol, f = 110) => tone({ f, to: f * 0.6, t, len: 0.3, vol, out: music, echo: true });
const shaker = (t, vol) => hiss({ t, len: 0.05, vol, pass: 'highpass', f: 6000, out: music });
const clap = (t, vol) => hiss({ t, len: 0.13, vol, f: 1500, q: 0.8, out: music });

/* ---------- songs ----------
   Tunes are written as scale steps, one character per half beat; '.' holds. Letters a, b, c are steps 10, 11, 12. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
const SONGS = {
  menu: { bpm: 92, bar: 6, root: 62, scale: MAJOR, chords: [0, 4, 5, 3, 0, 3, 4, 0], lead: pluck, len: 1.3, vol: 0.17,
    tune: ['7.4.2.', '8.6.4.', '9.7.5.', '7.5.3.', '4.2.4.', '5.7.5.', '6.4.1.', '0.....', '9.897.', '8.6.8.', '7.975.', '5.3.5.', '4.567.', '5..7.9', '8.7.6.', '7.....'] },
  meadow: { bpm: 126, bar: 8, root: 62, scale: DORIAN, chords: [0, 6, 0, 3], lead: pluck, len: 0.6, vol: 0.16, drums: ['x..x..x.', '..x...x.'],
    tune: ['0.2.4.2.', '6.5.4.1.', '0.2.4.7.', '7.5.3.5.', '7.7.6.4.', '6.6.5.3.', '4.4.2.0.', '1.3.4...', '7.9.b.9.', 'd.b.a.8.', '9.7.4.7.', 'a.9.7.5.', '7...4.2.', '6...3.1.', '0.2.4.2.', '3...0...'] },
  swamp: { bpm: 100, bar: 8, root: 57, scale: MINOR, chords: [0, 5, 0, 4], lead: pipe, len: 1.1, vol: 0.15, drums: ['x.....x.', '....x..x'], toms: true,
    tune: ['0..2.1..', '5..4.2..', '0..2.3.4', '4...6...', '7..6.4..', '5...7.5.', '4..3.2.0', '1...4...'] },
  canyon: { bpm: 138, bar: 8, root: 59, scale: MINOR, chords: [0, 0, 5, 6], lead: pluck, len: 0.5, vol: 0.16, drums: ['x..xx.x.', '..x...xx'], toms: true,
    tune: ['0.0.2.4.', '4.2.0...', '5.5.4.2.', '6.4.6...', '7.7.6.4.', '4.6.7...', '9.7.5.4.', '6.5.4.2.', '7.b.9.7.', '8.7.4...', '5.9.7.5.', '6.8.6.4.', '4.4.2.4.', '7.4.2.0.', '2.4.5.4.', '6...4...'] },
};
export function playStep(id, n, t, tense) {
  const s = SONGS[id], bar = Math.floor(n / s.bar), k = n % s.bar, half = 30 / (s.bpm * (tense ? 1.12 : 1)), chord = s.chords[bar % s.chords.length];
  const note = d => s.root + 12 * Math.floor(d / 7) + s.scale[((d % 7) + 7) % 7];
  const c = s.tune[bar % s.tune.length][k];
  if (c !== '.' && !(bar % (s.tune.length * 2) >= s.tune.length && k % 4 === 3)) s.lead(note(parseInt(c, 16)) + (tense ? 12 : 0), t, s.vol, s.len);
  if (k === 0) bass(note(chord) - 24, t, 0.3, half * s.bar * 0.7);
  if (id === 'menu') { pluck(note(chord + [0, 4, 7, 9, 7, 4][k]) - 12, t, 0.055, 1.1); if (k === 0 && bar % 2 === 0) for (const d of [0, 2, 4]) pipe(note(chord + d) - 12, t, 0.03, half * s.bar * 1.9); }
  else {
    if (k % 2 === 0) bass(note(chord + (k === 4 ? 4 : 0)) - 24, t, tense ? 0.24 : 0.15, half * 1.5);
    if (s.drums[0][k] === 'x') s.toms ? tom(t, 0.26, 95) : kick(t, 0.34); if (s.drums[1][k] === 'x') s.toms ? tom(t, 0.14, 160) : clap(t, 0.1);
    shaker(t, k % 2 ? 0.03 : 0.015);
    if (tense) { tom(t, k % 4 === 0 ? 0.34 : 0.12, 75); if (k === 0) tone({ type: 'sawtooth', f: hz(note(chord) - 24), t, len: half * 7, vol: 0.09, cut: 500, out: music }); }
  }
  return half;
}
function schedule() {
  if (!ctx || ctx.state !== 'running' || !track) return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.08;
  while (nextAt < ctx.currentTime + 0.25) {
    nextAt += playStep(track, step++, nextAt, boss);
    if (musicOn && Math.random() < 0.035) nature(track, nextAt);
  }
}
function nature(id, t) {               // birdsong in the menu and in the meadow, frogs in the swamp, wind in the canyon
  if (id === 'canyon') hiss({ t, len: 1.8, vol: 0.02, f: 500, to: 260, out: music });       // wind
  else if (id === 'swamp') for (let i = 0; i < 2 + Math.random() * 3; i++) tone({ type: 'square', f: 150, to: 95, t: t + i * 0.16, len: 0.1, vol: 0.025, cut: 700, out: music, echo: true });
  else { const f = 2300 + Math.random() * 900; for (let i = 0; i < 2 + Math.random() * 3; i++) tone({ f, to: f * (1.15 + Math.random() * 0.25), t: t + i * 0.13, len: 0.09, vol: 0.022, out: music, echo: true }); }
}
export function playMusic(id, tense = false) { if (id === track && tense === boss) return; if (id !== track) { step = 0; nextAt = 0; } track = id; boss = tense; }

/* ---------- effects ---------- */
const chime = (notes, t, gap, vol = 0.14, len = 0.4) => notes.forEach((m, i) => { tone({ type: 'triangle', f: hz(m), t: t + i * gap, len, vol }); tone({ f: hz(m + 12), t: t + i * gap, len: len * 0.7, vol: vol * 0.3 }); });
const FX = {
  shoot: t => { tone({ type: 'triangle', f: 520, to: 190, t, len: 0.08, vol: 0.07 }); hiss({ t, len: 0.1, vol: 0.05, f: 2600, to: 900 }); },
  throw: t => { tone({ f: 190, to: 80, t, len: 0.2, vol: 0.18 }); hiss({ t, len: 0.25, vol: 0.07, f: 700, to: 1800 }); },
  thud: t => { tone({ f: 120, to: 38, t, len: 0.28, vol: 0.34 }); hiss({ t, len: 0.18, vol: 0.12, pass: 'lowpass', f: 900 }); },
  zap: t => { hiss({ t, len: 0.18, vol: 0.13, f: 4200, to: 900, q: 0.7 }); tone({ type: 'sawtooth', f: 1300, to: 160, t, len: 0.14, vol: 0.06 }); },
  coin: t => { tone({ f: 988, t, len: 0.07, vol: 0.07 }); tone({ f: 1319, t: t + 0.06, len: 0.2, vol: 0.07 }); hiss({ t, len: 0.08, vol: 0.05, f: 500 }); },
  hit: t => { tone({ type: 'sawtooth', f: 170, to: 65, t, len: 0.16, vol: 0.12, cut: 1200 }); hiss({ t, len: 0.08, vol: 0.12, f: 800 }); },
  build: t => { hiss({ t, len: 0.07, vol: 0.16, f: 600 }); tone({ f: 210, to: 120, t, len: 0.1, vol: 0.2 }); chime([64, 71, 76], t + 0.08, 0.07, 0.1, 0.25); },
  puff: t => { hiss({ t, len: 0.09, vol: 0.12, f: 1500, to: 500, q: 1.5 }); tone({ f: 700, to: 340, t, len: 0.05, vol: 0.05 }); },
  volley: t => { for (let i = 0; i < 12; i++) hiss({ t: t + 0.2 + i * 0.09, len: 0.12, vol: 0.07, f: 3600, to: 900 }); tone({ type: 'triangle', f: 300, to: 700, t, len: 0.25, vol: 0.09 }); },
  freeze: t => { chime([91, 88, 95, 86], t, 0.05, 0.06, 0.5); hiss({ t, len: 0.5, vol: 0.09, pass: 'highpass', f: 4000 }); },
  bang: t => { tone({ f: 150, to: 28, t, len: 0.7, vol: 0.5 }); hiss({ t, len: 0.7, vol: 0.3, pass: 'lowpass', f: 2600, to: 150 }); hiss({ t, len: 0.06, vol: 0.2, f: 3000 }); },
  horn: t => { for (const f of [147, 220]) tone({ type: 'sawtooth', f, to: f * 1.12, t, len: 0.7, vol: 0.11, cut: 1100, attack: 0.09 }); },
  unlock: t => { chime([67, 71, 74, 79, 83, 86], t + 0.25, 0.08, 0.13, 0.7); hiss({ t: t + 0.25, len: 0.7, vol: 0.05, pass: 'highpass', f: 5000 }); },
  no: t => tone({ type: 'triangle', f: 170, to: 120, t, len: 0.14, vol: 0.12 }),
  tap: t => tone({ f: 480, to: 620, t, len: 0.05, vol: 0.07 }),
  boss: t => { tone({ type: 'sawtooth', f: 95, to: 52, t, len: 1.1, vol: 0.22, cut: 900, attack: 0.08 }); tone({ type: 'sawtooth', f: 142, to: 70, t: t + 0.1, len: 0.9, vol: 0.12, cut: 700, attack: 0.08 }); tone({ f: 60, to: 35, t, len: 0.6, vol: 0.35 }); },
  win: t => chime([62, 66, 69, 74, 78], t, 0.12, 0.15, 0.55), lose: t => chime([65, 62, 58, 53], t, 0.2, 0.13, 0.5),
};
export function sound(name) {
  if (!ctx || !soundOn || ctx.state !== 'running') return;
  const now = ctx.currentTime; if (now - (last[name] ?? -1) < 0.06) return; last[name] = now; FX[name](now + 0.005);
}
export const effectNames = Object.keys(FX), testEffect = (name, t) => FX[name](t);
