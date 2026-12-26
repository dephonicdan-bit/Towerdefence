// Tiny synthesised sound effects, so there are no audio files to load.
let ctx, on = true, last = {};
const NOTES = {   // [wave, from Hz, to Hz, seconds, volume, delay]
  shoot: [['triangle', 620, 240, 0.09, 0.05]], throw: [['sine', 180, 90, 0.2, 0.12]], thud: [['sine', 120, 40, 0.25, 0.25]],
  coin: [['sine', 900, 900, 0.06, 0.06], ['sine', 1350, 1350, 0.12, 0.06, 0.06]], hit: [['sawtooth', 160, 70, 0.14, 0.09]],
  build: [['triangle', 330, 330, 0.08, 0.13], ['triangle', 495, 495, 0.08, 0.13, 0.08], ['triangle', 660, 660, 0.16, 0.13, 0.16]],
  no: [['square', 150, 120, 0.12, 0.04]], tap: [['sine', 520, 600, 0.05, 0.06]],
  boss: [['sawtooth', 90, 60, 0.8, 0.13], ['sawtooth', 135, 90, 0.8, 0.09, 0.1]],
  win: [392, 494, 587, 784].map((f, i) => ['triangle', f, f, 0.3, 0.13, i * 0.13]), lose: [330, 294, 220].map((f, i) => ['triangle', f, f * 0.97, 0.35, 0.12, i * 0.2]),
};
export const unlock = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch { /* no sound available */ } };
export const setSound = v => { on = v; };
export function sound(name) {
  if (!ctx || !on || ctx.state !== 'running') return;
  const now = ctx.currentTime; if (now - (last[name] || 0) < 0.05) return; last[name] = now;
  for (const [type, f0, f1, len, vol, wait = 0] of NOTES[name]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = now + wait;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  }
}
